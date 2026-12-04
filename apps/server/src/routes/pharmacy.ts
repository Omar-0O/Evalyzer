import { Router } from 'express';
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { prisma, parseJsonArray } from '../lib/prisma.js';
import { UpdateInventorySchema, UpdateOrderStatusSchema } from '@evalyzer/shared';
import { recordAuditLog, requireAuth, requireRoles } from '../middleware/auth.js';
import { syncExternalInventoryAdapter } from '../services/integrations.js';

export const pharmacyRouter = Router();

pharmacyRouter.use(requireAuth, requireRoles('PHARMACIST', 'PHARMACY_ADMIN', 'ADMIN'));

async function resolvePharmacyId(req: any, res: any, requestedPharmacyId?: string): Promise<string | null> {
  const reqUser = req.user;
  if (reqUser?.role === 'PHARMACIST' || reqUser?.role === 'PHARMACY_ADMIN') {
    if (!reqUser.pharmacyId) {
      res.status(403).json({ error: 'Forbidden: Your account is not assigned to any pharmacy' });
      return null;
    }
    if (requestedPharmacyId && requestedPharmacyId !== reqUser.pharmacyId) {
      res.status(403).json({ error: 'Forbidden: You are only authorized to access your assigned pharmacy' });
      return null;
    }
    return reqUser.pharmacyId;
  }
  if (requestedPharmacyId) return requestedPharmacyId;
  if (reqUser?.pharmacyId) return reqUser.pharmacyId;
  const first = await prisma.pharmacy.findFirst({ where: { isActive: true } });
  if (!first) {
    res.status(404).json({ error: 'Pharmacy not found' });
    return null;
  }
  return first.id;
}

// ============================================================================
// Step 2 of Pharmacy Kiosk Hierarchy:
// Pharmacy Admin (PHARMACY_ADMIN) logs in & creates/manages Doctors (PHARMACIST)
// ============================================================================
pharmacyRouter.get('/doctors', requireRoles('PHARMACY_ADMIN', 'ADMIN'), async (req, res) => {
  const pharmacyId = await resolvePharmacyId(req, res, req.query.pharmacyId as string | undefined);
  if (!pharmacyId) return;

  const [doctors, kiosks] = await Promise.all([
    prisma.user.findMany({
      where: { pharmacyId, role: 'PHARMACIST' },
      orderBy: { createdAt: 'desc' },
    }),
    prisma.pharmacyKiosk.findMany({ where: { pharmacyId } }),
  ]);

  res.json(
    doctors.map((doc: any) => {
      const docKiosks = kiosks.filter((k: any) => k.createdByUserId === doc.id);
      return {
        id: doc.id,
        name: doc.name,
        email: doc.email,
        phone: doc.phone,
        status: doc.status,
        pharmacyId: doc.pharmacyId,
        lastLoginAt: doc.lastLoginAt,
        createdAt: doc.createdAt,
        kiosksCount: docKiosks.length,
        kiosks: docKiosks,
      };
    })
  );
});

pharmacyRouter.post('/doctors', requireRoles('PHARMACY_ADMIN', 'ADMIN'), async (req, res) => {
  const pharmacyId = await resolvePharmacyId(req, res, req.body?.pharmacyId);
  if (!pharmacyId) return;

  const { name, email, password, phone } = req.body || {};
  if (!name || !email || !password) {
    res.status(400).json({ error: 'اسم الدكتور والبريد الإلكتروني وكلمة المرور مطلوبة' });
    return;
  }

  const normalizedEmail = String(email).trim().toLowerCase();
  const existing = await prisma.user.findUnique({ where: { email: normalizedEmail } });
  if (existing) {
    res.status(409).json({ error: 'هذا البريد الإلكتروني مسجل بالفعل' });
    return;
  }

  const pharmacy = await prisma.pharmacy.findUnique({ where: { id: pharmacyId } });
  const passwordHash = await bcrypt.hash(String(password), 10);

  const doctor = await prisma.user.create({
    data: {
      name: String(name).trim(),
      email: normalizedEmail,
      passwordHash,
      phone: phone ? String(phone).trim() : null,
      role: 'PHARMACIST',
      status: 'ACTIVE',
      region: pharmacy?.region || 'CAIRO',
      pharmacyId,
    },
  });

  await recordAuditLog({
    adminId: req.user!.userId,
    adminEmail: req.user!.email,
    action: 'PHARMACY_ADMIN_CREATE_DOCTOR',
    entityType: 'User',
    entityId: doctor.id,
    details: `Pharmacy Admin created doctor ${doctor.email} for pharmacy ${pharmacy?.code || pharmacyId}`,
    ipAddress: req.ip,
  });

  res.status(201).json({
    id: doctor.id,
    name: doctor.name,
    email: doctor.email,
    phone: doctor.phone,
    role: doctor.role,
    status: doctor.status,
    pharmacyId: doctor.pharmacyId,
    pharmacyCode: pharmacy?.code,
  });
});

pharmacyRouter.put('/doctors/:doctorId', requireRoles('PHARMACY_ADMIN', 'ADMIN'), async (req, res) => {
  const pharmacyId = await resolvePharmacyId(req, res, req.body?.pharmacyId);
  if (!pharmacyId) return;

  const target = await prisma.user.findUnique({ where: { id: req.params.doctorId } });
  if (!target || target.role !== 'PHARMACIST' || target.pharmacyId !== pharmacyId) {
    res.status(404).json({ error: 'Doctor not found in your pharmacy' });
    return;
  }

  const { name, phone, status, newPassword } = req.body || {};
  const data: any = {
    ...(name !== undefined ? { name } : {}),
    ...(phone !== undefined ? { phone } : {}),
    ...(status !== undefined ? { status } : {}),
  };
  if (newPassword && String(newPassword).length >= 6) {
    data.passwordHash = await bcrypt.hash(String(newPassword), 10);
  }

  const updated = await prisma.user.update({
    where: { id: target.id },
    data,
  });

  res.json({
    id: updated.id,
    name: updated.name,
    email: updated.email,
    phone: updated.phone,
    status: updated.status,
    pharmacyId: updated.pharmacyId,
  });
});

pharmacyRouter.delete('/doctors/:doctorId', requireRoles('PHARMACY_ADMIN', 'ADMIN'), async (req, res) => {
  const pharmacyId = await resolvePharmacyId(req, res);
  if (!pharmacyId) return;

  const target = await prisma.user.findUnique({ where: { id: req.params.doctorId } });
  if (!target || target.role !== 'PHARMACIST' || target.pharmacyId !== pharmacyId) {
    res.status(404).json({ error: 'Doctor not found in your pharmacy' });
    return;
  }

  await prisma.user.delete({ where: { id: target.id } });
  res.json({ deleted: true });
});

// ============================================================================
// Step 3 of Pharmacy Kiosk Hierarchy:
// Doctor (PHARMACIST) creates & manages Kiosks (PharmacyKiosk) for their Pharmacy
// ============================================================================
pharmacyRouter.get('/kiosks', async (req, res) => {
  const pharmacyId = await resolvePharmacyId(req, res, req.query.pharmacyId as string | undefined);
  if (!pharmacyId) return;

  const kiosks = await prisma.pharmacyKiosk.findMany({
    where: { pharmacyId },
    include: { pharmacy: true, createdByUser: true },
    orderBy: { createdAt: 'desc' },
  });

  res.json(kiosks);
});

pharmacyRouter.post('/kiosks', requireRoles('PHARMACIST'), async (req, res) => {
  const pharmacyId = await resolvePharmacyId(req, res);
  if (!pharmacyId) return;

  const pharmacy = await prisma.pharmacy.findUnique({ where: { id: pharmacyId } });
  if (!pharmacy || !pharmacy.isActive) {
    res.status(404).json({ error: 'Assigned pharmacy is inactive or not found' });
    return;
  }

  const { name, kioskCode, deviceLabel } = req.body || {};
  if (!name || String(name).trim().length < 2) {
    res.status(400).json({ error: 'يرجى إدخال اسم كشك الصيدلية' });
    return;
  }

  const rawCode = kioskCode?.trim()
    ? String(kioskCode).trim().toUpperCase().replace(/[^A-Z0-9-]/g, '-')
    : `${pharmacy.code}-K${crypto.randomBytes(2).toString('hex').toUpperCase()}`;

  const existingKiosk = await prisma.pharmacyKiosk.findUnique({ where: { kioskCode: rawCode } });
  if (existingKiosk) {
    res.status(409).json({ error: `كود الكشك '${rawCode}' مستخدم بالفعل، اختر كود آخر` });
    return;
  }

  const created = await prisma.pharmacyKiosk.create({
    data: {
      pharmacyId: pharmacy.id,
      createdByUserId: req.user!.userId,
      name: String(name).trim(),
      kioskCode: rawCode,
      deviceLabel: deviceLabel ? String(deviceLabel).trim() : 'شاشة كشك الصيدلية',
      isActive: true,
    },
    include: { pharmacy: true, createdByUser: true },
  });

  await recordAuditLog({
    adminId: req.user!.userId,
    adminEmail: req.user!.email,
    action: 'DOCTOR_CREATE_KIOSK',
    entityType: 'PharmacyKiosk',
    entityId: created.id,
    details: `Doctor ${req.user!.email} created kiosk ${created.kioskCode} for pharmacy ${pharmacy.code}`,
    ipAddress: req.ip,
  });

  res.status(201).json({
    ...created,
    kioskUrl: `/kiosk/${created.kioskCode}`,
  });
});

pharmacyRouter.put('/kiosks/:kioskId', async (req, res) => {
  const pharmacyId = await resolvePharmacyId(req, res);
  if (!pharmacyId) return;

  const existing = await prisma.pharmacyKiosk.findUnique({ where: { id: req.params.kioskId } });
  if (!existing || existing.pharmacyId !== pharmacyId) {
    res.status(404).json({ error: 'Kiosk not found in your pharmacy' });
    return;
  }

  const { name, deviceLabel, isActive } = req.body || {};
  const updated = await prisma.pharmacyKiosk.update({
    where: { id: existing.id },
    data: {
      ...(name !== undefined ? { name } : {}),
      ...(deviceLabel !== undefined ? { deviceLabel } : {}),
      ...(isActive !== undefined ? { isActive: Boolean(isActive) } : {}),
    },
    include: { pharmacy: true, createdByUser: true },
  });

  res.json(updated);
});

pharmacyRouter.delete('/kiosks/:kioskId', async (req, res) => {
  const pharmacyId = await resolvePharmacyId(req, res);
  if (!pharmacyId) return;

  const existing = await prisma.pharmacyKiosk.findUnique({ where: { id: req.params.kioskId } });
  if (!existing || existing.pharmacyId !== pharmacyId) {
    res.status(404).json({ error: 'Kiosk not found in your pharmacy' });
    return;
  }

  await prisma.pharmacyKiosk.delete({ where: { id: existing.id } });
  res.json({ deleted: true });
});

pharmacyRouter.get('/dashboard', async (req, res) => {
  const pharmacyId = await resolvePharmacyId(req, res, req.query.pharmacyId as string | undefined);
  if (!pharmacyId) return;

  const pharmacy = await prisma.pharmacy.findUnique({ where: { id: pharmacyId } });
  const activeSessions = await prisma.qrSession.findMany({
    where: {
      pharmacyId,
      expiresAt: { gt: new Date() },
    },
    include: {
      user: {
        select: { id: true, name: true, gender: true, ageGroup: true, region: true },
      },
      routine: {
        include: { items: { include: { product: true } } },
      },
    },
    orderBy: { createdAt: 'desc' },
    take: 10,
  });

  const [consultationsCount, orders] = await Promise.all([
    prisma.skinProfile.count({ where: { pharmacyId } }),
    prisma.order.findMany({ where: { pharmacyId } }),
  ]);

  const totalRevenue = orders.reduce((acc, o) => acc + o.totalEgp, 0);
  const avgBasket = orders.length > 0 ? Number((totalRevenue / orders.length).toFixed(2)) : 0;
  const conversionRate =
    consultationsCount > 0 ? Math.min(100, Math.round((orders.length / consultationsCount) * 100)) : 0;

  res.json({
    pharmacy,
    activeSessions,
    kpis: {
      consultationsWeek: consultationsCount,
      ordersCount: orders.length,
      conversionRate,
      avgBasketEgp: avgBasket,
      totalRevenueEgp: Number(totalRevenue.toFixed(2)),
    },
  });
});

// Generate New Booth QR Code (Booth Idle Mode & Booth Management Dashboard)
pharmacyRouter.post('/booth-qr', async (req, res) => {
  const pharmacyId = await resolvePharmacyId(req, res, req.body?.pharmacyId);
  if (!pharmacyId) return;

  const expiryMinutes = Number(req.body?.expiryMinutes) || 15;
  const token = `EVA-BOOTH-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
  const expiresAt = new Date(Date.now() + expiryMinutes * 60 * 1000);

  const session = await prisma.qrSession.create({
    data: {
      token,
      type: 'BOOTH_LOGIN',
      pharmacyId,
      status: 'PENDING',
      expiresAt,
    },
    include: { pharmacy: true },
  });

  res.status(201).json(session);
});

// Poll or inspect Booth QR session (transitions Booth Idle Screen -> Personalized Welcome Screen!)
pharmacyRouter.get('/booth-qr/:token', async (req, res) => {
  const session = await prisma.qrSession.findUnique({
    where: { token: req.params.token },
    include: {
      pharmacy: true,
      user: {
        select: {
          id: true,
          name: true,
          gender: true,
          ageGroup: true,
          region: true,
          wishlist: { include: { product: true } },
          skinProfiles: { orderBy: { createdAt: 'desc' }, take: 1 },
        },
      },
      routine: {
        include: {
          items: { include: { product: true }, orderBy: { stepOrder: 'asc' } },
        },
      },
    },
  });

  if (!session) {
    res.status(404).json({ error: 'QR session not found' });
    return;
  }

  res.json(session);
});

// Pharmacist scans a consumer's Purchase Routine QR code (EVA-PUR-XXXX) or simulates consumer scan
pharmacyRouter.post('/scan-qr', async (req, res) => {
  const pharmacyId = await resolvePharmacyId(req, res, req.body?.pharmacyId);
  const rawToken = String(req.body?.token || '').trim();

  const session = await prisma.qrSession.findUnique({
    where: { token: rawToken },
    include: {
      user: {
        select: {
          id: true,
          name: true,
          gender: true,
          ageGroup: true,
          region: true,
          wishlist: { include: { product: true } },
        },
      },
      routine: {
        include: {
          skinProfile: true,
          items: { include: { product: true }, orderBy: { stepOrder: 'asc' } },
        },
      },
    },
  });

  if (!session) {
    res.status(404).json({ error: 'QR code not recognized' });
    return;
  }

  const inventory = pharmacyId
    ? await prisma.pharmacyInventory.findMany({ where: { pharmacyId } })
    : [];
  const invMap = new Map(inventory.map((i) => [i.productId, i]));

  const itemsWithStock = (session.routine?.items || []).map((item) => {
    const inv = invMap.get(item.productId);
    return {
      ...item,
      inStock: inv ? inv.stockQty > 0 : true,
      stockQty: inv?.stockQty ?? 0,
      localPriceEgp: inv?.localPriceEgp ?? item.product.priceEgp,
    };
  });

  res.json({
    session,
    itemsWithStock,
  });
});

// Inventory Management
pharmacyRouter.get('/inventory', async (req, res) => {
  const pharmacyId = await resolvePharmacyId(req, res, req.query.pharmacyId as string | undefined);
  if (!pharmacyId) return;

  const products = await prisma.product.findMany({
    where: { status: 'ACTIVE' },
    include: {
      inventory: { where: { pharmacyId } },
    },
    orderBy: { category: 'asc' },
  });

  res.json(
    products.map((p) => ({
      productId: p.id,
      sku: p.sku,
      name: p.name,
      nameAr: p.nameAr,
      category: p.category,
      subCategory: p.subCategory,
      imageUrl: p.imageUrl,
      basePriceEgp: p.priceEgp,
      stockQty: p.inventory[0]?.stockQty ?? 0,
      localPriceEgp: p.inventory[0]?.localPriceEgp ?? p.priceEgp,
    }))
  );
});

pharmacyRouter.put('/inventory/:productId', async (req, res) => {
  const parsed = UpdateInventorySchema.safeParse(req.body || {});
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid inventory payload' });
    return;
  }

  const pharmacyId = await resolvePharmacyId(req, res, parsed.data.pharmacyId);
  if (!pharmacyId) return;

  const stockQty = Math.max(0, parsed.data.stockQty);
  const localPriceEgp = parsed.data.localPriceEgp ?? null;

  const item = await prisma.pharmacyInventory.upsert({
    where: {
      pharmacyId_productId: {
        pharmacyId,
        productId: req.params.productId,
      },
    },
    update: { stockQty, localPriceEgp },
    create: {
      pharmacyId,
      productId: req.params.productId,
      stockQty,
      localPriceEgp,
    },
  });

  res.json(item);
});

// Record In-Store POS Sale & decrement inventory
pharmacyRouter.post('/in-store-sale', async (req, res) => {
  const pharmacyId = await resolvePharmacyId(req, res, req.body?.pharmacyId);
  if (!pharmacyId) return;

  const { items, customerPhone, userId } = req.body;
  if (!Array.isArray(items) || items.length === 0) {
    res.status(400).json({ error: 'Sale requires at least one product' });
    return;
  }

  const pharmacy = await prisma.pharmacy.findUnique({ where: { id: pharmacyId } });
  const productIds = items.map((i: any) => i.productId);
  const products = await prisma.product.findMany({
    where: { id: { in: productIds } },
    include: { inventory: { where: { pharmacyId } } },
  });
  const map = new Map(products.map((p) => [p.id, p]));

  let totalEgp = 0;
  const orderItems: Array<{ productId: string; quantity: number; unitPriceEgp: number }> = [];
  const invUpdates: Array<{ invId: string; productId: string; qty: number; currentStock: number }> = [];

  for (const it of items) {
    const prod = map.get(it.productId);
    if (!prod) continue;
    const qty = Math.max(1, Number(it.quantity) || 1);
    const price = prod.inventory[0]?.localPriceEgp ?? prod.priceEgp;
    totalEgp += price * qty;
    orderItems.push({ productId: prod.id, quantity: qty, unitPriceEgp: price });
    if (prod.inventory[0]) {
      invUpdates.push({
        invId: prod.inventory[0].id,
        productId: prod.id,
        qty,
        currentStock: prod.inventory[0].stockQty,
      });
    }
  }

  if (orderItems.length === 0) {
    res.status(400).json({ error: 'No valid products found in POS sale' });
    return;
  }

  const orderNumber = `POS-${Date.now().toString().slice(-6)}`;
  const order = await prisma.$transaction(async (tx) => {
    for (const u of invUpdates) {
      await tx.pharmacyInventory.update({
        where: { id: u.invId },
        data: { stockQty: Math.max(0, u.currentStock - u.qty) },
      });
    }

    return tx.order.create({
      data: {
        orderNumber,
        userId: userId || null,
        pharmacyId,
        channel: 'IN_STORE',
        status: 'COMPLETED',
        shippingStatus: 'DELIVERED',
        totalEgp: Number(totalEgp.toFixed(2)),
        customerPhone: customerPhone || '',
        region: pharmacy?.region || 'CAIRO',
        items: { create: orderItems },
        payments: {
          create: {
            provider: 'CASH_IN_STORE',
            method: 'CASH',
            transactionRef: `POS-TX-${Date.now()}`,
            amountEgp: Number(totalEgp.toFixed(2)),
            status: 'SUCCESS',
          },
        },
      },
      include: { items: { include: { product: true } } },
    });
  });

  void syncExternalInventoryAdapter({
    pharmacyId,
    reason: `pos_sale:${order.orderNumber}`,
    items: orderItems.map((oi) => ({ productId: oi.productId, quantityDelta: -oi.quantity })),
  });

  res.status(201).json(order);
});

// Branch Order & Fulfillment Management
pharmacyRouter.get('/orders', async (req, res) => {
  const pharmacyId = await resolvePharmacyId(req, res, req.query.pharmacyId as string | undefined);
  if (!pharmacyId) return;

  const orders = await prisma.order.findMany({
    where: { pharmacyId },
    include: { items: { include: { product: true } }, payments: true },
    orderBy: { createdAt: 'desc' },
    take: 60,
  });
  res.json(orders);
});

pharmacyRouter.patch('/orders/:id/status', async (req, res) => {
  const parsed = UpdateOrderStatusSchema.safeParse({
    ...req.body,
    shippingStatus: String(req.body?.shippingStatus || '').toUpperCase(),
  });
  if (!parsed.success) {
    res.status(400).json({
      error: 'Invalid shippingStatus. Allowed: PENDING, PROCESSING, SHIPPED, DELIVERED, CANCELLED',
    });
    return;
  }

  const pharmacyId = await resolvePharmacyId(req, res, parsed.data.pharmacyId);
  if (!pharmacyId) return;

  const nextStatus = parsed.data.shippingStatus;

  const existing = await prisma.order.findUnique({
    where: { id: req.params.id },
    include: { items: true },
  });
  if (!existing || existing.pharmacyId !== pharmacyId) {
    res.status(404).json({ error: 'Order not found for this pharmacy branch' });
    return;
  }

  const updated = await prisma.$transaction(async (tx) => {
    if (nextStatus === 'CANCELLED' && existing.shippingStatus !== 'CANCELLED') {
      for (const item of existing.items) {
        await tx.pharmacyInventory.updateMany({
          where: { pharmacyId, productId: item.productId },
          data: { stockQty: { increment: item.quantity } },
        });
      }
    }
    return tx.order.update({
      where: { id: existing.id },
      data: {
        shippingStatus: nextStatus,
        ...(nextStatus === 'CANCELLED'
          ? { status: 'CANCELLED' }
          : nextStatus === 'DELIVERED'
          ? { status: 'COMPLETED' }
          : {}),
      },
      include: { items: { include: { product: true } } },
    });
  });

  res.json(updated);
});

// Local Promotions Management
pharmacyRouter.get('/promotions', async (req, res) => {
  const pharmacyId = await resolvePharmacyId(req, res, req.query.pharmacyId as string | undefined);
  if (!pharmacyId) return;

  const pharmacy = await prisma.pharmacy.findUnique({ where: { id: pharmacyId } });
  const promos = await prisma.promotion.findMany({
    where: {
      OR: [{ region: 'ALL' }, { region: pharmacy?.region || 'CAIRO' }],
    },
    include: {
      pharmacyLinks: { where: { pharmacyId } },
    },
  });

  res.json(
    promos.map((p) => ({
      id: p.id,
      title: p.title,
      description: p.description,
      region: p.region,
      discountPct: p.discountPct,
      validFrom: p.validFrom,
      validTo: p.validTo,
      isActivatedInStore: p.pharmacyLinks[0]?.isActive ?? true,
    }))
  );
});

pharmacyRouter.put('/promotions/:promotionId/toggle', async (req, res) => {
  const pharmacyId = await resolvePharmacyId(req, res, req.body?.pharmacyId);
  if (!pharmacyId) return;

  const existing = await prisma.pharmacyPromotion.findUnique({
    where: {
      pharmacyId_promotionId: {
        pharmacyId,
        promotionId: req.params.promotionId,
      },
    },
  });

  const nextActive = existing ? !existing.isActive : Boolean(req.body?.isActive ?? false);
  const record = await prisma.pharmacyPromotion.upsert({
    where: {
      pharmacyId_promotionId: {
        pharmacyId,
        promotionId: req.params.promotionId,
      },
    },
    update: { isActive: nextActive },
    create: {
      pharmacyId,
      promotionId: req.params.promotionId,
      isActive: nextActive,
    },
  });

  res.json(record);
});

// Local Analytics for Pharmacists (Top 5 Products, Concerns Word Cloud, Demographics)
pharmacyRouter.get('/local-analytics', async (req, res) => {
  const pharmacyId = await resolvePharmacyId(req, res, req.query.pharmacyId as string | undefined);
  if (!pharmacyId) return;

  const [profiles, orders] = await Promise.all([
    prisma.skinProfile.findMany({ where: { pharmacyId } }),
    prisma.order.findMany({
      where: { pharmacyId },
      include: { items: { include: { product: true } } },
    }),
  ]);

  const productSales = new Map<string, { name: string; units: number; revenue: number }>();
  for (const ord of orders) {
    for (const item of ord.items) {
      const cur = productSales.get(item.productId) || {
        name: item.product.name,
        units: 0,
        revenue: 0,
      };
      cur.units += item.quantity;
      cur.revenue += item.quantity * item.unitPriceEgp;
      productSales.set(item.productId, cur);
    }
  }

  const topProducts = Array.from(productSales.values())
    .sort((a, b) => b.units - a.units)
    .slice(0, 5);

  const concernCounts = new Map<string, number>();
  const skinTypeCounts = new Map<string, number>();
  const ageGroupCounts = new Map<string, number>();

  for (const prof of profiles) {
    skinTypeCounts.set(prof.skinType, (skinTypeCounts.get(prof.skinType) || 0) + 1);
    ageGroupCounts.set(prof.ageGroup, (ageGroupCounts.get(prof.ageGroup) || 0) + 1);
    for (const c of [...parseJsonArray(prof.skinConcerns), ...parseJsonArray(prof.hairConcerns)]) {
      concernCounts.set(c, (concernCounts.get(c) || 0) + 1);
    }
  }

  const totalRevenue = orders.reduce((acc, o) => acc + o.totalEgp, 0);

  res.json({
    kpis: {
      consultationsTotal: profiles.length,
      ordersTotal: orders.length,
      conversionRate: profiles.length > 0 ? Math.min(100, Math.round((orders.length / profiles.length) * 100)) : 0,
      averageBasketSize: orders.length > 0 ? Number((totalRevenue / orders.length).toFixed(2)) : 0,
    },
    topProducts,
    concernCloud: Array.from(concernCounts.entries()).map(([text, value]) => ({ text, value })),
    demographics: {
      skinTypes: Array.from(skinTypeCounts.entries()).map(([name, value]) => ({ name, value })),
      ageGroups: Array.from(ageGroupCounts.entries()).map(([name, value]) => ({ name, value })),
    },
  });
});
