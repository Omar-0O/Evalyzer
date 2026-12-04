import { Router } from 'express';
import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { LoginSchema, RegisterSchema } from '@evalyzer/shared';
import { parseJsonArray, prisma } from '../lib/prisma.js';
import {
  hashToken,
  issueRefreshToken,
  optionalAuth,
  requireAuth,
  signToken,
  verifyRefreshToken,
} from '../middleware/auth.js';
import { triggerWorkflowWebhook } from '../services/integrations.js';

export const ROLE_PERMISSIONS: Record<string, string[]> = {
  GUEST: ['kiosk:consult', 'catalog:read', 'orders:create', 'pharmacy:sync'],
  CONSUMER: [
    'kiosk:consult',
    'catalog:read',
    'orders:create',
    'orders:read_own',
    'routines:save_own',
    'wishlist:manage_own',
    'progress:manage_own',
    'pharmacy:sync',
  ],
  PHARMACIST: [
    'pharmacy:kiosks_create_own',
    'pharmacy:dashboard_own',
    'pharmacy:booth_qr_own',
    'pharmacy:inventory_own',
    'pharmacy:pos_sale_own',
    'pharmacy:promotions_own',
    'pharmacy:analytics_own',
  ],
  PHARMACY_ADMIN: [
    'pharmacy_admin:doctors_manage',
    'pharmacy_admin:kiosks_manage',
    'pharmacy:dashboard_own',
    'pharmacy:inventory_own',
    'pharmacy:promotions_own',
    'pharmacy:analytics_own',
  ],
  DATA_TEAM: [
    'analytics:kpis_anonymized',
    'analytics:heatmap',
    'analytics:trends',
    'analytics:voice_sentiment',
    'analytics:product_affinity',
    'analytics:export_reports',
  ],
  ADMIN: [
    'admin:overview',
    'admin:pharmacies_manage',
    'admin:pharmacy_admins_create',
    'admin:users_manage',
    'admin:roles_assign',
    'admin:catalog_manage',
    'admin:content_manage',
    'admin:ai_models_manage',
    'admin:regions_manage',
    'admin:audit_logs_read',
    'pharmacy:all',
    'analytics:all',
  ],
};

export const authRouter = Router();

function allowDemoAuthHints(): boolean {
  return process.env.NODE_ENV !== 'production' || process.env.ALLOW_DEMO_AUTH_CODES === 'true';
}

export function normalizePhoneDigits(raw: string): string {
  const digits = String(raw || '').replace(/\D/g, '');
  if (digits.startsWith('20') && digits.length === 12) {
    return '0' + digits.slice(2);
  }
  if (digits.startsWith('0020') && digits.length === 14) {
    return '0' + digits.slice(4);
  }
  return digits;
}

authRouter.post('/register', async (req, res) => {
  const parsed = RegisterSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid input' });
    return;
  }

  const { name, email, password, phone, gender, ageGroup, region } = parsed.data;
  const normalizedEmail = email.trim().toLowerCase();
  const normalizedPhone = phone ? normalizePhoneDigits(phone) : undefined;

  const existing = await prisma.user.findUnique({ where: { email: normalizedEmail } });
  if (existing) {
    res.status(409).json({ error: 'An account with this email already exists' });
    return;
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const user = await prisma.user.create({
    data: {
      name,
      email: normalizedEmail,
      passwordHash,
      phone: normalizedPhone || phone,
      gender: gender || 'female',
      ageGroup: ageGroup || '18-29',
      region: region || 'CAIRO',
      role: 'CONSUMER',
      lastLoginAt: new Date(),
    },
  });

  const token = signToken({
    userId: user.id,
    email: user.email,
    role: user.role,
    name: user.name,
    pharmacyId: user.pharmacyId,
  });
  const refreshToken = await issueRefreshToken(user.id);

  res.status(201).json({
    token,
    refreshToken,
    permissions: ROLE_PERMISSIONS[user.role] || [],
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      gender: user.gender,
      ageGroup: user.ageGroup,
      region: user.region,
      phone: user.phone,
    },
  });
});

authRouter.post('/login', async (req, res) => {
  const parsed = LoginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Valid email and password required' });
    return;
  }

  const normalizedEmail = parsed.data.email.trim().toLowerCase();
  const user = await prisma.user.findUnique({
    where: { email: normalizedEmail },
    include: { pharmacy: true },
  });

  if (!user) {
    res.status(401).json({ error: 'Invalid email or password' });
    return;
  }

  if (user.status !== 'ACTIVE') {
    res.status(403).json({ error: `Account is ${user.status.toLowerCase()}. Please contact administrator.` });
    return;
  }

  const ok = await bcrypt.compare(parsed.data.password, user.passwordHash);
  if (!ok) {
    res.status(401).json({ error: 'Invalid email or password' });
    return;
  }

  await prisma.user.update({
    where: { id: user.id },
    data: { lastLoginAt: new Date() },
  });

  const token = signToken({
    userId: user.id,
    email: user.email,
    role: user.role,
    name: user.name,
    pharmacyId: user.pharmacyId,
  });
  const refreshToken = await issueRefreshToken(user.id);

  res.json({
    token,
    refreshToken,
    permissions: ROLE_PERMISSIONS[user.role] || [],
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      gender: user.gender,
      ageGroup: user.ageGroup,
      region: user.region,
      phone: user.phone,
      pharmacyId: user.pharmacyId,
      pharmacyCode: user.pharmacy?.code,
      pharmacyName: user.pharmacy?.name,
      permissions: ROLE_PERMISSIONS[user.role] || [],
    },
  });
});

authRouter.get('/me', requireAuth, async (req, res) => {
  const user = await prisma.user.findUnique({
    where: { id: req.user!.userId },
    include: {
      pharmacy: true,
      allergies: { include: { ingredient: true } },
      goals: { include: { goal: true } },
      skinProfiles: { orderBy: { createdAt: 'desc' }, take: 1 },
    },
  });

  if (!user) {
    res.status(404).json({ error: 'User not found' });
    return;
  }

  const latest = user.skinProfiles[0] || null;

  res.json({
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    gender: user.gender,
    ageGroup: user.ageGroup,
    region: user.region,
    phone: user.phone,
    address: user.address,
    pharmacyId: user.pharmacyId,
    pharmacyCode: user.pharmacy?.code,
    pharmacyName: user.pharmacy?.name,
    permissions: ROLE_PERMISSIONS[user.role] || [],
    allergies: user.allergies.map((a) => a.ingredient),
    goals: user.goals.map((g) => g.goal),
    hasProfile: Boolean(latest),
    latestSkinProfile: latest
      ? {
          id: latest.id,
          skinType: latest.skinType,
          hairType: latest.hairType,
          isSensitive: latest.isSensitive,
          region: latest.region,
          skinConcerns: parseJsonArray<string>(latest.skinConcerns),
          hairConcerns: parseJsonArray<string>(latest.hairConcerns),
          goals: parseJsonArray<string>(latest.goals),
          avoidIngredientIds: parseJsonArray<string>(latest.avoidIngredientIds),
          createdAt: latest.createdAt,
        }
      : null,
  });
});

authRouter.put('/profile', requireAuth, async (req, res) => {
  const { name, phone, address, gender, ageGroup, region, allergyIngredientIds, goalCodes } = req.body;
  const normalizedPhone = phone !== undefined && phone ? normalizePhoneDigits(phone) : phone;

  const user = await prisma.user.update({
    where: { id: req.user!.userId },
    data: {
      ...(name ? { name } : {}),
      ...(normalizedPhone !== undefined ? { phone: normalizedPhone } : {}),
      ...(address !== undefined ? { address } : {}),
      ...(gender ? { gender } : {}),
      ...(ageGroup ? { ageGroup } : {}),
      ...(region ? { region } : {}),
    },
  });

  if (Array.isArray(allergyIngredientIds)) {
    await prisma.userAllergy.deleteMany({ where: { userId: user.id } });
    if (allergyIngredientIds.length > 0) {
      await prisma.userAllergy.createMany({
        data: allergyIngredientIds.map((ingredientId: string) => ({
          userId: user.id,
          ingredientId,
        })),
      });
    }
  }

  if (Array.isArray(goalCodes)) {
    await prisma.userGoal.deleteMany({ where: { userId: user.id } });
    const goals = await prisma.goal.findMany({ where: { code: { in: goalCodes } } });
    if (goals.length > 0) {
      await prisma.userGoal.createMany({
        data: goals.map((g) => ({ userId: user.id, goalId: g.id })),
      });
    }
  }

  res.json({ message: 'Profile updated', userId: user.id });
});

// Step 1 of OTP-Verified Mobile Phone Login
authRouter.post('/phone-otp/request', async (req, res) => {
  const { phone } = req.body || {};
  const normalized = normalizePhoneDigits(phone);

  if (!normalized || normalized.length < 10 || normalized.length > 15) {
    res.status(400).json({ error: 'يرجى إدخال رقم موبايل صحيح (مثال: 01012345678)' });
    return;
  }

  const code = String(crypto.randomInt(100000, 999999));
  const codeHash = hashToken(code);
  const expiresAt = new Date(Date.now() + 5 * 60 * 1000);

  await prisma.otpCode.updateMany({
    where: { phone: normalized, purpose: 'PHONE_LOGIN', consumedAt: null },
    data: { consumedAt: new Date() },
  });

  await prisma.otpCode.create({
    data: {
      phone: normalized,
      codeHash,
      purpose: 'PHONE_LOGIN',
      expiresAt,
    },
  });

  void triggerWorkflowWebhook('auth.otp_requested', {
    phone: normalized,
    purpose: 'PHONE_LOGIN',
    expiresAt: expiresAt.toISOString(),
  });

  const hasExternalSms = Boolean(process.env.SMS_WEBHOOK_URL);
  const showDevOtp = !hasExternalSms && allowDemoAuthHints();
  res.json({
    sent: true,
    phone: normalized,
    expiresInSeconds: 300,
    deliveryMode: hasExternalSms ? 'LIVE_SMS' : 'SIMULATION',
    ...(showDevOtp ? { devOtp: code } : {}),
  });
});

// Step 2: OTP-Verified Mobile Phone Login + Pharmacy Routine Sync
authRouter.post('/phone-login', async (req, res) => {
  const { phone, otp, name, gender, region = 'CAIRO', routineId, pharmacyId, boothToken } = req.body || {};
  const normalized = normalizePhoneDigits(phone);

  if (!normalized || normalized.length < 10 || normalized.length > 15) {
    res.status(400).json({ error: 'يرجى إدخال رقم موبايل صحيح (مثال: 01012345678)' });
    return;
  }

  if (!otp || String(otp).trim().length < 4) {
    res.status(400).json({ error: 'يرجى إدخال كود التحقق (OTP) المرسل إلى رقمك' });
    return;
  }

  const otpRecord = await prisma.otpCode.findFirst({
    where: {
      phone: normalized,
      purpose: 'PHONE_LOGIN',
      consumedAt: null,
      expiresAt: { gt: new Date() },
    },
    orderBy: { createdAt: 'desc' },
  });

  if (!otpRecord || otpRecord.attempts >= 5) {
    res.status(401).json({ error: 'كود التحقق منتهي الصلاحية أو تجاوز الحد المسموح. اطلب كوداً جديداً.' });
    return;
  }

  if (hashToken(String(otp).trim()) !== otpRecord.codeHash) {
    await prisma.otpCode.update({
      where: { id: otpRecord.id },
      data: { attempts: { increment: 1 } },
    });
    res.status(401).json({ error: 'كود التحقق غير صحيح' });
    return;
  }

  await prisma.otpCode.update({
    where: { id: otpRecord.id },
    data: { consumedAt: new Date() },
  });

  // Indexed lookup by phone instead of loading all consumers into memory
  const phoneCandidates = Array.from(new Set([normalized, String(phone).trim()]));
  let user = await prisma.user.findFirst({
    where: {
      role: 'CONSUMER',
      phone: { in: phoneCandidates },
    },
  });

  if (!user) {
    const passwordHash = await bcrypt.hash(crypto.randomBytes(12).toString('hex'), 10);
    user = await prisma.user.create({
      data: {
        name: name?.trim() || `عميل إيفا (${normalized.slice(-4)})`,
        email: `${normalized}@mobile.evalyzer.eg`,
        passwordHash,
        phone: normalized,
        gender: gender || 'female',
        region: region || 'CAIRO',
        role: 'CONSUMER',
        lastLoginAt: new Date(),
      },
    });
  } else {
    if (user.status !== 'ACTIVE') {
      res.status(403).json({ error: `Account is ${user.status.toLowerCase()}. Access denied.` });
      return;
    }
    user = await prisma.user.update({
      where: { id: user.id },
      data: {
        ...(name?.trim() ? { name: name.trim() } : {}),
        phone: normalized,
        lastLoginAt: new Date(),
      },
    });
  }

  let targetRoutineId = routineId || null;

  if (targetRoutineId) {
    const existingRoutine = await prisma.routine.findUnique({ where: { id: targetRoutineId } });
    if (existingRoutine && (!existingRoutine.userId || existingRoutine.userId === user.id)) {
      await prisma.routine.update({
        where: { id: existingRoutine.id },
        data: {
          userId: user.id,
          isSaved: true,
          ...(pharmacyId ? { pharmacyId } : {}),
        },
      });
    } else {
      targetRoutineId = null;
    }
  } else {
    const latest = await prisma.routine.findFirst({
      where: { userId: user.id },
      orderBy: { createdAt: 'desc' },
    });
    targetRoutineId = latest?.id || null;
  }

  let syncSession: any = null;
  if (boothToken) {
    const foundBooth = await prisma.qrSession.findUnique({ where: { token: String(boothToken).trim() } });
    if (foundBooth && foundBooth.expiresAt > new Date()) {
      syncSession = await prisma.qrSession.update({
        where: { id: foundBooth.id },
        data: {
          userId: user.id,
          routineId: targetRoutineId,
          status: 'SCANNED',
        },
        include: { pharmacy: true },
      });
    }
  }

  if (!syncSession) {
    const syncToken = `EVA-SYNC-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    syncSession = await prisma.qrSession.create({
      data: {
        token: syncToken,
        type: pharmacyId ? 'BOOTH_LOGIN' : 'PURCHASE_ROUTINE',
        pharmacyId: pharmacyId || null,
        userId: user.id,
        routineId: targetRoutineId,
        status: pharmacyId ? 'SCANNED' : 'PENDING',
        expiresAt: new Date(Date.now() + 2 * 60 * 60 * 1000),
      },
      include: { pharmacy: true },
    });
  }

  const jwtToken = signToken({
    userId: user.id,
    email: user.email,
    role: user.role,
    name: user.name,
    pharmacyId: user.pharmacyId,
  });

  res.json({
    token: jwtToken,
    refreshToken: await issueRefreshToken(user.id),
    permissions: ROLE_PERMISSIONS[user.role] || [],
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      role: user.role,
      gender: user.gender,
      region: user.region,
    },
    syncSession,
  });
});

authRouter.post('/refresh', async (req, res) => {
  const rawRefresh = String(req.body?.refreshToken || '').trim();
  const verified = verifyRefreshToken(rawRefresh);
  if (!verified) {
    res.status(401).json({ error: 'Invalid or expired refresh token' });
    return;
  }

  const tokenHash = hashToken(rawRefresh);
  const stored = await prisma.refreshToken.findUnique({ where: { tokenHash } });
  if (!stored || stored.revokedAt || stored.expiresAt <= new Date()) {
    res.status(401).json({ error: 'Refresh token has been revoked or expired' });
    return;
  }

  const user = await prisma.user.findUnique({ where: { id: verified.userId }, include: { pharmacy: true } });
  if (!user || user.status !== 'ACTIVE') {
    res.status(403).json({ error: 'Account inactive or not found' });
    return;
  }

  await prisma.refreshToken.update({
    where: { id: stored.id },
    data: { revokedAt: new Date() },
  });

  const token = signToken({
    userId: user.id,
    email: user.email,
    role: user.role,
    name: user.name,
    pharmacyId: user.pharmacyId,
  });

  res.json({
    token,
    refreshToken: await issueRefreshToken(user.id),
    permissions: ROLE_PERMISSIONS[user.role] || [],
  });
});

authRouter.post('/logout', optionalAuth, async (req, res) => {
  const rawRefresh = String(req.body?.refreshToken || '').trim();
  if (rawRefresh) {
    await prisma.refreshToken.updateMany({
      where: { tokenHash: hashToken(rawRefresh), revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }
  if (req.user && (req.body?.allDevices || !rawRefresh)) {
    await prisma.refreshToken.updateMany({
      where: { userId: req.user.userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }
  res.json({ message: 'Logged out successfully' });
});

authRouter.put('/change-password', requireAuth, async (req, res) => {
  const { currentPassword, newPassword } = req.body || {};
  if (!currentPassword || !newPassword || String(newPassword).length < 8) {
    res.status(400).json({ error: 'Current password and a new password (min 8 chars) are required' });
    return;
  }

  const user = await prisma.user.findUnique({ where: { id: req.user!.userId } });
  if (!user) {
    res.status(404).json({ error: 'User not found' });
    return;
  }

  const valid = await bcrypt.compare(String(currentPassword), user.passwordHash);
  if (!valid) {
    res.status(401).json({ error: 'Current password is incorrect' });
    return;
  }

  const passwordHash = await bcrypt.hash(String(newPassword), 10);
  await prisma.$transaction([
    prisma.user.update({ where: { id: user.id }, data: { passwordHash } }),
    prisma.refreshToken.updateMany({
      where: { userId: user.id, revokedAt: null },
      data: { revokedAt: new Date() },
    }),
  ]);
  res.json({ message: 'Password updated successfully' });
});

authRouter.post('/forgot-password', async (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  if (!email || !email.includes('@')) {
    res.status(400).json({ error: 'يرجى إدخال بريد إلكتروني صحيح' });
    return;
  }

  const user = await prisma.user.findUnique({ where: { email } });
  let devResetCode: string | undefined;

  if (user && user.status === 'ACTIVE') {
    const code = String(crypto.randomInt(100000, 999999));
    await prisma.otpCode.updateMany({
      where: { phone: email, purpose: 'PASSWORD_RESET', consumedAt: null },
      data: { consumedAt: new Date() },
    });
    await prisma.otpCode.create({
      data: {
        phone: email,
        codeHash: hashToken(code),
        purpose: 'PASSWORD_RESET',
        expiresAt: new Date(Date.now() + 10 * 60 * 1000),
      },
    });
    void triggerWorkflowWebhook('auth.password_reset_requested', { email });
    if (!process.env.N8N_WEBHOOK_URL && allowDemoAuthHints()) {
      devResetCode = code;
    }
  }

  res.json({
    message: 'إذا كان البريد الإلكتروني مسجلاً، تم إرسال كود استعادة كلمة المرور.',
    ...(devResetCode ? { devResetCode } : {}),
  });
});

authRouter.post('/reset-password', async (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  const code = String(req.body?.code || '').trim();
  const newPassword = String(req.body?.newPassword || '');

  if (!email || !code || newPassword.length < 8) {
    res.status(400).json({ error: 'البريد الإلكتروني وكود التحقق وكلمة المرور الجديدة (8+ أحرف) مطلوبة' });
    return;
  }

  const record = await prisma.otpCode.findFirst({
    where: {
      phone: email,
      purpose: 'PASSWORD_RESET',
      consumedAt: null,
      expiresAt: { gt: new Date() },
    },
    orderBy: { createdAt: 'desc' },
  });

  if (!record || record.attempts >= 5) {
    res.status(400).json({ error: 'كود الاستعادة منتهي الصلاحية أو غير صالح' });
    return;
  }

  if (hashToken(code) !== record.codeHash) {
    await prisma.otpCode.update({
      where: { id: record.id },
      data: { attempts: { increment: 1 } },
    });
    res.status(400).json({ error: 'كود الاستعادة غير صحيح' });
    return;
  }

  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) {
    res.status(404).json({ error: 'User not found' });
    return;
  }

  const passwordHash = await bcrypt.hash(newPassword, 10);
  await prisma.$transaction([
    prisma.otpCode.update({ where: { id: record.id }, data: { consumedAt: new Date() } }),
    prisma.user.update({ where: { id: user.id }, data: { passwordHash } }),
    prisma.refreshToken.updateMany({
      where: { userId: user.id, revokedAt: null },
      data: { revokedAt: new Date() },
    }),
  ]);

  res.json({ message: 'تم إعادة تعيين كلمة المرور بنجاح. يمكنك تسجيل الدخول الآن.' });
});

authRouter.get('/permissions', optionalAuth, async (req, res) => {
  const activeRole = req.user?.role || 'GUEST';
  res.json({
    role: activeRole,
    permissions: ROLE_PERMISSIONS[activeRole] || ROLE_PERMISSIONS.GUEST,
    allRolesMatrix: ROLE_PERMISSIONS,
  });
});
