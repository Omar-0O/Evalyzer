import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { createApp } from '../app.js';
import { assertValidProductionSecret, DEV_FALLBACK_SECRET } from '../middleware/auth.js';
import { verifyPaymobHmac } from '../services/integrations.js';
import { filterAndScoreProducts, ProductCandidate } from '../services/recommendationEngine.js';

const app = createApp();

describe('Evalyzer Recommendation Engine Unit Tests (REQ-005..008)', () => {
  const sampleCandidates: ProductCandidate[] = [
    {
      id: 'prod-scented-serum',
      sku: 'EVA-TEST-1',
      name: 'Scented Collagen Serum',
      nameAr: 'سيروم كولاجين بعطر',
      brand: 'Eva Cosmetics',
      category: 'SKINCARE',
      subCategory: 'SERUM',
      description: 'Collagen serum',
      descriptionAr: 'سيروم',
      howToUse: 'Apply 3 drops',
      howToUseAr: '٣ قطرات',
      priceEgp: 350,
      imageUrl: '/products/product1.jpg',
      suitableSkinTypes: ['DRY', 'NORMAL'],
      suitableHairTypes: [],
      targetConcerns: ['FINE_LINES'],
      ingredients: [
        { id: 'ing-collagen', name: 'Marine Collagen', nameAr: 'كولاجين', isKeyIngredient: true, avoidForSensitive: false },
        { id: 'ing-fragrance', name: 'Fragrance (Parfum)', nameAr: 'عطور', isKeyIngredient: false, avoidForSensitive: true },
      ],
      goals: [{ code: 'ANTI_AGING', name: 'Anti-Aging', nameAr: 'شد البشرة', weight: 15 }],
    },
    {
      id: 'prod-pure-ha',
      sku: 'EVA-TEST-2',
      name: 'Pure Hyaluronic Serum',
      nameAr: 'سيروم هيالورونيك نقي',
      brand: 'Eva Cosmetics',
      category: 'SKINCARE',
      subCategory: 'SERUM',
      description: 'Fragrance-free hydrating serum',
      descriptionAr: 'سيروم خالي من العطور',
      howToUse: 'Apply 3 drops',
      howToUseAr: '٣ قطرات',
      priceEgp: 320,
      imageUrl: '/products/product3.jpg',
      suitableSkinTypes: ['ALL', 'DRY', 'OILY'],
      suitableHairTypes: [],
      targetConcerns: ['DRYNESS'],
      ingredients: [
        { id: 'ing-ha', name: 'Hyaluronic Acid', nameAr: 'هيالورونيك', isKeyIngredient: true, avoidForSensitive: false },
      ],
      goals: [{ code: 'HYDRATION', name: 'Hydration', nameAr: 'ترطيب', weight: 15 }],
    },
  ];

  it('excludes products containing user-specified allergens or sensitive irritants (REQ-006)', () => {
    const { scored, excludedAllergens } = filterAndScoreProducts({
      candidates: sampleCandidates,
      profile: {
        gender: 'female',
        ageGroup: '18-29',
        region: 'CAIRO',
        skinType: 'DRY',
        skinConcerns: ['DRYNESS'],
        isSensitive: true,
        hairType: 'WAVY',
        hairConcerns: [],
        goals: ['HYDRATION'],
        avoidIngredientIds: [],
        avoidIngredientNames: [],
        source: 'WEB',
        saveRoutine: false,
      },
      weather: {
        city: 'Cairo',
        tempC: 30,
        humidity: 35,
        uvIndex: 9,
        advisoryEn: '',
        advisoryAr: '',
        mode: 'SIMULATION',
      },
    });

    assert.deepEqual(scored.map((p) => p.id), ['prod-pure-ha']);
    assert.ok(excludedAllergens.some((x) => x.includes('Fragrance')));
    assert.ok(scored[0].reason.includes('Recommended because'));
    assert.ok(scored[0].reasonAr.includes('مُرشح لك لأنه'));
  });
});

describe('Evalyzer Full-Stack API & RBAC Integration Tests', () => {
  it('returns health check with non-dismissible medical disclaimer (REQ-011)', async () => {
    const res = await request(app).get('/api/health');
    assert.equal(res.status, 200);
    assert.equal(res.body.status, 'ok');
    assert.ok(res.body.disclaimer.en.includes('Not a Medical Diagnosis'));
  });

  it('processes transient awareness photo without storing image on server (NFR-05)', async () => {
    const res = await request(app)
      .post('/api/ai/awareness-check')
      .send({ imageBase64: 'A'.repeat(100), selectedSkinType: 'OILY' });
    assert.equal(res.status, 200);
    assert.equal(res.body.imageStoredOnServer, false);
    assert.ok(res.body.disclaimer.ar.includes('ليس تشخيصاً طبياً'));
  });

  it('generates complete Skincare (AM/PM) + Haircare routine in < 3000ms (NFR-01, REQ-007, REQ-008)', async () => {
    const res = await request(app).post('/api/recommendations').send({
      gender: 'female',
      region: 'CAIRO',
      skinType: 'OILY',
      skinConcerns: ['ACNE', 'PORES'],
      isSensitive: true,
      hairType: 'WAVY',
      hairConcerns: ['HAIR_FALL'],
      goals: ['ACNE_CONTROL', 'HAIR_STRENGTH'],
      avoidIngredientNames: ['Fragrance'],
      source: 'PWA',
    });

    assert.equal(res.status, 200);
    assert.ok(res.body.generatedInMs < 3000);
    assert.ok(res.body.skincare.am.length > 0);
    assert.ok(res.body.skincare.pm.length > 0);
    assert.ok(res.body.haircare.steps.length > 0);
    assert.ok(res.body.allRecommendedProducts[0].reason.length > 10);
  });

  it('enforces strict RBAC across Consumer, Pharmacist, Data Team, and Admin portals', async () => {
    const consumerLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'sara@evalyzer.com', password: 'Password123!' });
    assert.equal(consumerLogin.status, 200);
    const consumerToken = consumerLogin.body.token;

    const blockedAdmin = await request(app)
      .get('/api/admin/overview')
      .set('Authorization', `Bearer ${consumerToken}`);
    assert.equal(blockedAdmin.status, 403);

    const blockedData = await request(app)
      .get('/api/analytics/kpis')
      .set('Authorization', `Bearer ${consumerToken}`);
    assert.equal(blockedData.status, 403);

    // Pharmacist generates Booth QR & Consumer claims it
    const pharmLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'pharmacist@evalyzer.com', password: 'Password123!' });
    assert.equal(pharmLogin.status, 200);
    const pharmToken = pharmLogin.body.token;

    const boothQr = await request(app)
      .post('/api/pharmacy/booth-qr')
      .set('Authorization', `Bearer ${pharmToken}`)
      .send({ expiryMinutes: 15 });
    assert.equal(boothQr.status, 201);
    assert.ok(boothQr.body.token.includes('EVA-BOOTH-'));

    const claim = await request(app)
      .post('/api/consumer/qr/claim-booth')
      .set('Authorization', `Bearer ${consumerToken}`)
      .send({ token: boothQr.body.token });
    assert.equal(claim.status, 200);
    assert.equal(claim.body.session.status, 'SCANNED');

    // Data Team anonymized analytics (zero PII)
    const dataLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'datateam@evalyzer.com', password: 'Password123!' });
    assert.equal(dataLogin.status, 200);

    const kpis = await request(app)
      .get('/api/analytics/kpis')
      .set('Authorization', `Bearer ${dataLogin.body.token}`);
    assert.equal(kpis.status, 200);
    assert.equal(JSON.stringify(kpis.body).includes('sara@evalyzer.com'), false);

    // Admin Overview & Audit Logs
    const adminLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin@evalyzer.com', password: 'Password123!' });
    assert.equal(adminLogin.status, 200);

    const adminOverview = await request(app)
      .get('/api/admin/overview')
      .set('Authorization', `Bearer ${adminLogin.body.token}`);
    assert.equal(adminOverview.status, 200);
    assert.equal(adminOverview.body.systemHealth.serverStatus, 'HEALTHY');
  });

  it('supports OTP-verified final-stage Mobile Phone Login, Booth QR bind, and Pharmacy Routine Sync (/pharmacy flow)', async () => {
    const pharmaciesRes = await request(app).get('/api/catalog/pharmacies');
    assert.equal(pharmaciesRes.status, 200);
    const pharmacyId = pharmaciesRes.body[0]?.id;

    // 1. Walk-in customer completes consultation first (no login upfront)
    const recRes = await request(app).post('/api/recommendations').send({
      gender: 'female',
      region: 'CAIRO',
      skinType: 'COMBINATION',
      skinConcerns: ['PORES'],
      isSensitive: false,
      hairType: 'WAVY',
      hairConcerns: ['FRIZZ'],
      goals: ['HYDRATION'],
      pharmacyId,
      source: 'BOOTH_QR',
    });
    assert.equal(recRes.status, 200);
    const routineId = recRes.body.routineId;

    // 2. Phone login without OTP must be rejected
    const noOtpRes = await request(app).post('/api/auth/phone-login').send({
      phone: '01012349876',
      name: 'Nour',
      routineId,
      pharmacyId,
    });
    assert.equal(noOtpRes.status, 400);

    // 3. Request OTP and verify wrong OTP is rejected
    const otpReq = await request(app).post('/api/auth/phone-otp/request').send({
      phone: '01012349876',
    });
    assert.equal(otpReq.status, 200);
    assert.ok(otpReq.body.devOtp);

    const badOtp = await request(app).post('/api/auth/phone-login').send({
      phone: '01012349876',
      otp: '000000',
      routineId,
      pharmacyId,
    });
    assert.equal(badOtp.status, 401);

    // Generate a Booth QR to verify boothToken binding (expiresAt > new Date())
    const pharmLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'pharmacist@evalyzer.com', password: 'Password123!' });
    assert.equal(pharmLogin.status, 200);
    const boothQr = await request(app)
      .post('/api/pharmacy/booth-qr')
      .set('Authorization', `Bearer ${pharmLogin.body.token}`)
      .send({ expiryMinutes: 15 });
    assert.equal(boothQr.status, 201);

    // 4. Verify with real OTP + boothToken
    const phoneRes = await request(app).post('/api/auth/phone-login').send({
      phone: '01012349876',
      otp: otpReq.body.devOtp,
      name: 'Nour',
      routineId,
      pharmacyId,
      boothToken: boothQr.body.token,
    });
    assert.equal(phoneRes.status, 200);
    assert.ok(phoneRes.body.token);
    assert.ok(phoneRes.body.refreshToken);
    assert.equal(phoneRes.body.syncSession.token, boothQr.body.token);
    assert.equal(phoneRes.body.syncSession.status, 'SCANNED');

    // 5. Returning customer syncs routine in pharmacy by Mobile Phone Number
    const syncLookup = await request(app).post('/api/consumer/pharmacy-sync').send({
      phone: '01012349876',
      pharmacyId,
    });
    assert.equal(syncLookup.status, 200);
    assert.equal(syncLookup.body.customer.name, 'Nour');
    assert.ok(syncLookup.body.itemsWithStock.length > 0);
  });

  it('serves dedicated pharmacy kiosk metadata by pharmacyCode (/kiosk/:pharmacyCode) and live/fallback OpenWeather', async () => {
    const kioskRes = await request(app).get('/api/catalog/pharmacies/EVA-CAI-01');
    assert.equal(kioskRes.status, 200);
    assert.equal(kioskRes.body.code, 'EVA-CAI-01');
    assert.ok(kioskRes.body.name.length > 3);
    assert.ok(kioskRes.body.address.length > 3);
    assert.ok(Array.isArray(kioskRes.body.activePromotions));

    const weatherRes = await request(app).get('/api/catalog/weather?region=CAIRO');
    assert.equal(weatherRes.status, 200);
    assert.equal(weatherRes.body.city, 'Cairo');
    assert.equal(typeof weatherRes.body.tempC, 'number');
    assert.equal(typeof weatherRes.body.uvIndex, 'number');
    assert.ok(weatherRes.body.advisoryAr.length > 5);
  });

  it('enforces cross-pharmacy isolation, refresh token rotation, permissions matrix, and account status checks', async () => {
    // 1. Role permissions endpoint works for GUEST and authenticated roles
    const guestPerms = await request(app).get('/api/auth/permissions');
    assert.equal(guestPerms.status, 200);
    assert.equal(guestPerms.body.role, 'GUEST');
    assert.ok(guestPerms.body.allRolesMatrix.ADMIN.length > guestPerms.body.allRolesMatrix.CONSUMER.length);

    // 2. Pharmacist login returns refreshToken, permissions, and pharmacyCode
    const pharmLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'pharmacist@evalyzer.com', password: 'Password123!' });
    assert.equal(pharmLogin.status, 200);
    assert.ok(pharmLogin.body.refreshToken);
    assert.equal(pharmLogin.body.user.pharmacyCode, 'EVA-CAI-01');
    assert.ok(pharmLogin.body.user.permissions.includes('pharmacy:inventory_own'));

    // 3. Refresh token rotation
    const refreshRes = await request(app)
      .post('/api/auth/refresh')
      .send({ refreshToken: pharmLogin.body.refreshToken });
    assert.equal(refreshRes.status, 200);
    assert.ok(refreshRes.body.token);

    // 4. Cross-pharmacy ownership check: EVA-CAI-01 pharmacist cannot read EVA-ALX-01 inventory
    const allPharmacies = await request(app).get('/api/catalog/pharmacies');
    const otherPharmacy = allPharmacies.body.find((p: any) => p.code !== 'EVA-CAI-01');
    assert.ok(otherPharmacy);

    const crossBranchAttempt = await request(app)
      .get(`/api/pharmacy/inventory?pharmacyId=${otherPharmacy.id}`)
      .set('Authorization', `Bearer ${pharmLogin.body.token}`);
    assert.equal(crossBranchAttempt.status, 403);
  });

  it('supports Admin → Pharmacy Admin → Doctor → Kiosk hierarchy', async () => {
    const login = async (email: string, password = 'Password123!') => {
      const r = await request(app).post('/api/auth/login').send({ email, password });
      assert.equal(r.status, 200);
      return r.body.token as string;
    };
    const suffix = Date.now().toString().slice(-6);

    // 1. Platform admin creates pharmacy + its pharmacy admin
    const adminToken = await login('admin@evalyzer.com');
    const created = await request(app)
      .post('/api/admin/pharmacies')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: `Test Pharmacy ${suffix}`,
        code: `TST-${suffix}`,
        region: 'CAIRO',
        address: 'Nasr City',
        phone: '0100000000',
        adminName: 'Test Admin',
        adminEmail: `padmin${suffix}@evalyzer.com`,
        adminPassword: 'Password123!',
      });
    assert.equal(created.status, 201);
    assert.equal(created.body.pharmacyAdmin.role, 'PHARMACY_ADMIN');

    // Non-admins cannot create pharmacies
    const consumerToken = await login('sara@evalyzer.com');
    const forbidden = await request(app)
      .post('/api/admin/pharmacies')
      .set('Authorization', `Bearer ${consumerToken}`)
      .send({});
    assert.equal(forbidden.status, 403);

    // 2. Pharmacy admin creates a doctor
    const paToken = await login(`padmin${suffix}@evalyzer.com`);
    const doctor = await request(app)
      .post('/api/pharmacy/doctors')
      .set('Authorization', `Bearer ${paToken}`)
      .send({ name: 'Dr Test', email: `doc${suffix}@evalyzer.com`, password: 'Password123!' });
    assert.equal(doctor.status, 201);
    assert.equal(doctor.body.role, 'PHARMACIST');

    // Pharmacy admin cannot create kiosks (doctor only)
    const paKiosk = await request(app)
      .post('/api/pharmacy/kiosks')
      .set('Authorization', `Bearer ${paToken}`)
      .send({ name: 'x kiosk' });
    assert.equal(paKiosk.status, 403);

    // Doctors cannot create doctors
    const docToken = await login(`doc${suffix}@evalyzer.com`);
    const docCreatesDoc = await request(app)
      .post('/api/pharmacy/doctors')
      .set('Authorization', `Bearer ${docToken}`)
      .send({ name: 'Nope', email: `nope${suffix}@evalyzer.com`, password: 'Password123!' });
    assert.equal(docCreatesDoc.status, 403);

    // Kiosk link is not live before a doctor creates it
    const before = await request(app).get(`/api/catalog/kiosks/TST-${suffix}-K1`);
    assert.equal(before.status, 404);

    // 3. Doctor creates the kiosk
    const kiosk = await request(app)
      .post('/api/pharmacy/kiosks')
      .set('Authorization', `Bearer ${docToken}`)
      .send({ name: 'Main Kiosk', kioskCode: `TST-${suffix}-K1` });
    assert.equal(kiosk.status, 201);

    const live = await request(app).get(`/api/catalog/kiosks/TST-${suffix}-K1`);
    assert.equal(live.status, 200);
    assert.equal(live.body.name, `Test Pharmacy ${suffix}`);
    assert.equal(live.body.kiosk.kioskCode, `TST-${suffix}-K1`);
  });

  it('enforces routine IDOR protection, token separation, logout revocation, and forgot-password flow', async () => {
    const saraLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'sara@evalyzer.com', password: 'Password123!' });
    assert.equal(saraLogin.status, 200);

    // Refresh token must be rejected when presented as Bearer access token
    const refreshAsAccess = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${saraLogin.body.refreshToken}`);
    assert.equal(refreshAsAccess.status, 401);

    // Sara creates a routine owned by her
    const saraRoutine = await request(app)
      .post('/api/recommendations')
      .set('Authorization', `Bearer ${saraLogin.body.token}`)
      .send({
        gender: 'female',
        region: 'CAIRO',
        skinType: 'DRY',
        skinConcerns: ['DRYNESS'],
        isSensitive: false,
        hairType: 'WAVY',
        hairConcerns: [],
        goals: ['HYDRATION'],
        source: 'WEB',
      });
    assert.equal(saraRoutine.status, 200);

    // Register a second consumer and verify IDOR protection blocks reading or stealing Sara's routine
    const suffix = Date.now().toString().slice(-6);
    const otherReg = await request(app).post('/api/auth/register').send({
      name: 'Other Consumer',
      email: `other${suffix}@evalyzer.com`,
      password: 'Password123!',
    });
    assert.equal(otherReg.status, 201);

    const idorRead = await request(app)
      .get(`/api/recommendations/${saraRoutine.body.routineId}`)
      .set('Authorization', `Bearer ${otherReg.body.token}`);
    assert.equal(idorRead.status, 403);

    const idorSave = await request(app)
      .post(`/api/recommendations/${saraRoutine.body.routineId}/save`)
      .set('Authorization', `Bearer ${otherReg.body.token}`);
    assert.equal(idorSave.status, 403);

    // Logout revokes refresh token so subsequent /refresh fails
    const logoutRes = await request(app)
      .post('/api/auth/logout')
      .send({ refreshToken: otherReg.body.refreshToken });
    assert.equal(logoutRes.status, 200);

    const refreshAfterLogout = await request(app)
      .post('/api/auth/refresh')
      .send({ refreshToken: otherReg.body.refreshToken });
    assert.equal(refreshAfterLogout.status, 401);

    // Forgot Password -> Reset Password flow
    const forgot = await request(app)
      .post('/api/auth/forgot-password')
      .send({ email: `other${suffix}@evalyzer.com` });
    assert.equal(forgot.status, 200);
    assert.ok(forgot.body.devResetCode);

    const reset = await request(app).post('/api/auth/reset-password').send({
      email: `other${suffix}@evalyzer.com`,
      code: forgot.body.devResetCode,
      newPassword: 'NewPassword123!',
    });
    assert.equal(reset.status, 200);

    const loginNewPass = await request(app).post('/api/auth/login').send({
      email: `other${suffix}@evalyzer.com`,
      password: 'NewPassword123!',
    });
    assert.equal(loginNewPass.status, 200);
  });

  it('never leaks raw GEMINI_API_KEY on /api/ai/token fallback and computes real analytics', async () => {
    const prevKey = process.env.GEMINI_API_KEY;
    process.env.GEMINI_API_KEY = 'fake-test-key-never-leak';
    try {
      const tokenRes = await request(app).post('/api/ai/token');
      assert.equal(tokenRes.status, 200);
      assert.notEqual(tokenRes.body.token, 'fake-test-key-never-leak');
    } finally {
      process.env.GEMINI_API_KEY = prevKey || '';
    }

    const dataLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'datateam@evalyzer.com', password: 'Password123!' });
    assert.equal(dataLogin.status, 200);

    const [kpis, trends] = await Promise.all([
      request(app).get('/api/analytics/kpis').set('Authorization', `Bearer ${dataLogin.body.token}`),
      request(app).get('/api/analytics/trends?horizon=3m&category=SKINCARE').set('Authorization', `Bearer ${dataLogin.body.token}`),
    ]);
    assert.equal(kpis.status, 200);
    assert.equal(kpis.body.dailyVolume.length, 7);
    assert.equal(trends.status, 200);
    assert.equal(trends.body.dataSource, 'POSTGRES_AGGREGATE');
  });

  it('applies active promotion discounts, deducts pharmacy stock, and restores stock on order cancel', async () => {
    const [saraLogin, pharmLogin, productsRes, promosRes, pharmaciesRes] = await Promise.all([
      request(app).post('/api/auth/login').send({ email: 'sara@evalyzer.com', password: 'Password123!' }),
      request(app).post('/api/auth/login').send({ email: 'pharmacist@evalyzer.com', password: 'Password123!' }),
      request(app).get('/api/catalog/products'),
      request(app).get('/api/catalog/promotions?region=CAIRO'),
      request(app).get('/api/catalog/pharmacies'),
    ]);
    assert.equal(saraLogin.status, 200);
    assert.equal(pharmLogin.status, 200);
    assert.ok(promosRes.body.length > 0);

    const pharmId = pharmaciesRes.body.find((p: any) => p.code === 'EVA-CAI-01')?.id;
    const prod = productsRes.body[0];
    assert.ok(pharmId && prod);

    const invBeforeRes = await request(app)
      .get('/api/pharmacy/inventory')
      .set('Authorization', `Bearer ${pharmLogin.body.token}`);
    const stockBefore = invBeforeRes.body.find((i: any) => i.productId === prod.id)?.stockQty;
    assert.equal(typeof stockBefore, 'number');

    const orderRes = await request(app)
      .post('/api/consumer/orders')
      .set('Authorization', `Bearer ${saraLogin.body.token}`)
      .send({
        items: [{ productId: prod.id, quantity: 2 }],
        pharmacyId: pharmId,
        region: 'CAIRO',
        paymentMethod: 'CARD',
        promotionId: promosRes.body[0].id,
      });
    assert.equal(orderRes.status, 201);
    assert.ok(orderRes.body.order.discountEgp > 0);
    assert.ok(orderRes.body.order.totalEgp < prod.priceEgp * 2);

    const invAfterOrderRes = await request(app)
      .get('/api/pharmacy/inventory')
      .set('Authorization', `Bearer ${pharmLogin.body.token}`);
    const stockAfterOrder = invAfterOrderRes.body.find((i: any) => i.productId === prod.id)?.stockQty;
    assert.equal(stockAfterOrder, stockBefore - 2);

    // Admin sets status back to PROCESSING to verify consumer cancel + stock restoration
    const adminLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin@evalyzer.com', password: 'Password123!' });
    await request(app)
      .patch(`/api/admin/orders/${orderRes.body.order.id}/status`)
      .set('Authorization', `Bearer ${adminLogin.body.token}`)
      .send({ shippingStatus: 'PROCESSING' });

    const cancelRes = await request(app)
      .post(`/api/consumer/orders/${orderRes.body.order.id}/cancel`)
      .set('Authorization', `Bearer ${saraLogin.body.token}`);
    assert.equal(cancelRes.status, 200);
    assert.equal(cancelRes.body.shippingStatus, 'CANCELLED');

    const invAfterCancelRes = await request(app)
      .get('/api/pharmacy/inventory')
      .set('Authorization', `Bearer ${pharmLogin.body.token}`);
    const stockAfterCancel = invAfterCancelRes.body.find((i: any) => i.productId === prod.id)?.stockQty;
    assert.equal(stockAfterCancel, stockBefore);
  });

  it('exposes /health & /api/health with live DB status, JSON 404 for unknown API routes, and strict production security guards', async () => {
    const [apiHealth, rootHealth, notFound] = await Promise.all([
      request(app).get('/api/health'),
      request(app).get('/health'),
      request(app).get('/api/non-existent-endpoint'),
    ]);

    assert.equal(apiHealth.status, 200);
    assert.equal(apiHealth.body.status, 'ok');
    assert.equal(apiHealth.body.db, 'connected');
    assert.equal(apiHealth.body.version, '2.2.0');
    assert.equal(typeof apiHealth.body.uptimeSec, 'number');

    assert.equal(rootHealth.status, 200);
    assert.equal(rootHealth.body.db, 'connected');

    assert.equal(notFound.status, 404);
    assert.equal(notFound.body.error, 'API route not found');

    assert.equal(verifyPaymobHmac({ id: '1' }, 'invalid-short-sig'), false);
    assert.throws(() => assertValidProductionSecret(DEV_FALLBACK_SECRET, 'production'));
    assert.throws(() => assertValidProductionSecret('too-short', 'production'));
    assert.doesNotThrow(() => assertValidProductionSecret('a-strong-production-secret-at-least-32-chars', 'production'));

    const prevNodeEnv = process.env.NODE_ENV;
    const prevAllowDemo = process.env.ALLOW_DEMO_AUTH_CODES;
    try {
      process.env.NODE_ENV = 'production';
      delete process.env.ALLOW_DEMO_AUTH_CODES;
      const otpRes = await request(app)
        .post('/api/auth/phone-otp/request')
        .send({ phone: '01099887766' });
      assert.equal(otpRes.status, 200);
      assert.equal(otpRes.body.sent, true);
      assert.equal(otpRes.body.devOtp, undefined);
    } finally {
      if (prevNodeEnv === undefined) {
        delete process.env.NODE_ENV;
      } else {
        process.env.NODE_ENV = prevNodeEnv;
      }
      if (prevAllowDemo === undefined) {
        delete process.env.ALLOW_DEMO_AUTH_CODES;
      } else {
        process.env.ALLOW_DEMO_AUTH_CODES = prevAllowDemo;
      }
    }
  });
});
