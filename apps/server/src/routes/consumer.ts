import { Router } from 'express';
import crypto from 'crypto';
import { CreateFeedbackSchema, CreateOrderSchema, CreateProgressSchema } from '@evalyzer/shared';
import { prisma, parseJsonArray } from '../lib/prisma.js';
import { optionalAuth, requireAuth } from '../middleware/auth.js';
import { normalizePhoneDigits } from './auth.js';
import {
  processPaymentAdapter,
  sendPushNotificationAdapter,
  syncExternalInventoryAdapter,
  triggerWorkflowWebhook,
  verifyPaymobHmac,
} from '../services/integrations.js';

export const consumerRouter = Router();

// Wishlist
consumerRouter.get('/wishlist', requireAuth, async (req, res) => {
  const items = await prisma.wishlistItem.findMany({
    where: { userId: req.user!.userId },
    include: { product: true },
    orderBy: { createdAt: 'desc' },
  });
  res.json(items.map((i) => i.product));
});

consumerRouter.post('/wishlist/:productId', requireAuth, async (req, res) => {
  const { productId } = req.params;
  const existing = await prisma.wishlistItem.findUnique({
    where: { userId_productId: { userId: req.user!.userId, productId } },
  });
  if (existing) {
    await prisma.wishlistItem.delete({ where: { id: existing.id } });
    res.json({ wishlisted: false });
    return;
  }
  await prisma.wishlistItem.create({
    data: { userId: req.user!.userId, productId },
  });
  res.json({ wishlisted: true });
});

// Progress Tracking (No photos stored — NFR-05 compliant self-assessment tracker)
consumerRouter.get('/progress', requireAuth, async (req, res) => {
  const entries = await prisma.progressEntry.findMany({
    where: { userId: req.user!.userId },
    orderBy: { createdAt: 'asc' },
  });
  res.json(entries);
});

consumerRouter.post('/progress', requireAuth, async (req, res) => {
  const parsed = CreateProgressSchema.safeParse(req.body || {});
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid progress payload' });
    return;
  }
  const { routineId, weekNumber, hydrationScore, clarityScore, comfortScore, hairHealthScore, notes } = parsed.data;
  const entry = await prisma.progressEntry.create({
    data: {
      userId: req.user!.userId,
      routineId: routineId || null,
      weekNumber,
      hydrationScore,
      clarityScore,
      comfortScore,
      hairHealthScore,
      notes,
    },
  });
  res.status(201).json(entry);
});

// Feedback with lightweight keyword & sentiment extraction for Data Team Voice/Feedback Insights
consumerRouter.post('/feedback', optionalAuth, async (req, res) => {
  const parsed = CreateFeedbackSchema.safeParse(req.body || {});
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid feedback payload' });
    return;
  }
  const { routineId, productId, rating, comment, region } = parsed.data;
  const numRating = Math.min(5, Math.max(1, Number(rating)));
  const sentiment = numRating >= 4 ? 'POSITIVE' : numRating === 3 ? 'NEUTRAL' : 'NEGATIVE';

  const keywordPool = [
    'hydration', 'ترطيب', 'acne', 'حبوب', 'glow', 'نضارة', 'gentle', 'لطيف',
    'sunscreen', 'شمس', 'hair fall', 'تساقط', 'frizz', 'هيشان', 'texture', 'سريع الامتصاص',
  ];
  const lower = String(comment).toLowerCase();
  const extracted = keywordPool.filter((kw) => lower.includes(kw));

  const fb = await prisma.feedback.create({
    data: {
      userId: req.user?.userId || null,
      routineId: routineId || null,
      productId: productId || null,
      rating: numRating,
      sentiment,
      comment: String(comment),
      extractedKeywords: JSON.stringify(extracted.length > 0 ? extracted : ['personalized routine']),
      region: String(region),
    },
  });

  res.status(201).json(fb);
});

// Generate Purchase QR Code for a Routine (UseCase: Generate Purchase QR Code)
consumerRouter.post('/qr/purchase', optionalAuth, async (req, res) => {
  const { routineId } = req.body;
  const token = `EVA-PUR-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
  const expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 60 mins

  const qr = await prisma.qrSession.create({
    data: {
      token,
      type: 'PURCHASE_ROUTINE',
      userId: req.user?.userId || null,
      routineId: routineId || null,
      status: 'PENDING',
      expiresAt,
    },
  });

  res.status(201).json(qr);
});

// Consumer scans Pharmacy Booth QR Code to sync their profile to the in-store screen!
consumerRouter.post('/qr/claim-booth', requireAuth, async (req, res) => {
  const { token } = req.body;
  const qr = await prisma.qrSession.findUnique({
    where: { token: String(token || '').trim() },
    include: { pharmacy: true },
  });

  if (!qr || qr.type !== 'BOOTH_LOGIN') {
    res.status(404).json({ error: 'Invalid Booth QR token' });
    return;
  }

  if (qr.expiresAt < new Date() || qr.status === 'EXPIRED') {
    res.status(410).json({ error: 'This Booth QR code has expired. Please ask the pharmacist to generate a new one.' });
    return;
  }

  const latestRoutine = await prisma.routine.findFirst({
    where: { userId: req.user!.userId },
    orderBy: { createdAt: 'desc' },
  });

  const updated = await prisma.qrSession.update({
    where: { id: qr.id },
    data: {
      userId: req.user!.userId,
      routineId: latestRoutine?.id || null,
      status: 'SCANNED',
    },
    include: { pharmacy: true },
  });

  res.json({
    message: `Connected to ${updated.pharmacy?.name || 'Eva Cosmetics Booth'}!`,
    session: updated,
  });
});

// Online Shop Checkout & Order Creation (Guest or Registered User)
consumerRouter.post('/orders', optionalAuth, async (req, res) => {
  const parsed = CreateOrderSchema.safeParse(req.body || {});
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Order must include at least one item' });
    return;
  }
  const {
    items,
    shippingAddress,
    customerPhone,
    region,
    paymentMethod,
    pharmacyId,
    promotionId,
  } = parsed.data;

  const productIds = items.map((i: any) => i.productId);
  const products = await prisma.product.findMany({ where: { id: { in: productIds } } });
  const productMap = new Map(products.map((p) => [p.id, p]));

  let subtotalEgp = 0;
  const orderItemsData: Array<{ productId: string; quantity: number; unitPriceEgp: number }> = [];

  for (const item of items) {
    const prod = productMap.get(item.productId);
    if (!prod) continue;
    const qty = Math.max(1, Number(item.quantity) || 1);
    subtotalEgp += prod.priceEgp * qty;
    orderItemsData.push({
      productId: prod.id,
      quantity: qty,
      unitPriceEgp: prod.priceEgp,
    });
  }

  if (orderItemsData.length === 0) {
    res.status(400).json({ error: 'No valid products found in order' });
    return;
  }

  // Evaluate active promotions (explicit promotionId or best eligible regional/global promo)
  const now = new Date();
  const activePromos = await prisma.promotion.findMany({
    where: {
      isActiveGlobal: true,
      validFrom: { lte: now },
      validTo: { gte: now },
      OR: [{ region: 'ALL' }, { region: String(region) }],
    },
    orderBy: { discountPct: 'desc' },
  });

  const orderedProductSet = new Set(orderItemsData.map((o) => o.productId));
  let chosenPromo: (typeof activePromos)[number] | null = null;

  if (promotionId) {
    chosenPromo = activePromos.find((p) => p.id === promotionId) || null;
  } else {
    chosenPromo =
      activePromos.find((p) => {
        const promoProdIds = parseJsonArray<string>(p.productIds);
        return promoProdIds.length === 0 || promoProdIds.some((pid) => orderedProductSet.has(pid));
      }) || null;
  }

  const discountPct = chosenPromo ? chosenPromo.discountPct : 0;
  const discountEgp = Number(((subtotalEgp * discountPct) / 100).toFixed(2));
  const totalEgp = Math.max(0, Number((subtotalEgp - discountEgp).toFixed(2)));

  // Pre-check branch inventory before calling external payment gateway
  if (pharmacyId) {
    const invRows = await prisma.pharmacyInventory.findMany({
      where: { pharmacyId: String(pharmacyId), productId: { in: Array.from(orderedProductSet) } },
    });
    const invMap = new Map(invRows.map((r) => [r.productId, r]));
    for (const oi of orderItemsData) {
      const inv = invMap.get(oi.productId);
      if (inv && inv.stockQty < oi.quantity) {
        res.status(409).json({
          error: `Insufficient branch stock for product ${oi.productId} (available: ${inv.stockQty})`,
        });
        return;
      }
    }
  }

  const orderNumber = `EVA-${Date.now().toString().slice(-6)}`;
  const paymentResult = await processPaymentAdapter({
    orderNumber,
    amountEgp: totalEgp,
    method: paymentMethod,
    customerEmail: req.user?.email,
    customerPhone,
  });

  let order: any;
  try {
    order = await prisma.$transaction(async (tx) => {
      if (pharmacyId) {
        for (const oi of orderItemsData) {
          const inv = await tx.pharmacyInventory.findUnique({
            where: { pharmacyId_productId: { pharmacyId: String(pharmacyId), productId: oi.productId } },
          });
          if (inv) {
            if (inv.stockQty < oi.quantity) {
              throw new Error(`INSUFFICIENT_STOCK:${oi.productId}:${inv.stockQty}`);
            }
            await tx.pharmacyInventory.update({
              where: { id: inv.id },
              data: { stockQty: { decrement: oi.quantity } },
            });
          }
        }
      }

      return tx.order.create({
        data: {
          orderNumber,
          userId: req.user?.userId || null,
          pharmacyId: pharmacyId || null,
          channel: pharmacyId ? 'IN_STORE' : 'ONLINE',
          status: paymentResult.status === 'SUCCESS' ? 'PAID' : 'PENDING',
          shippingStatus: pharmacyId ? 'DELIVERED' : 'PENDING',
          totalEgp,
          discountEgp,
          appliedPromoTitle: chosenPromo?.title || null,
          shippingAddress: shippingAddress || 'Cairo, Egypt',
          customerPhone: customerPhone || '',
          region,
          items: { create: orderItemsData },
          payments: {
            create: {
              provider: paymentResult.provider,
              method: paymentMethod,
              transactionRef: paymentResult.transactionRef,
              amountEgp: totalEgp,
              status: paymentResult.status,
            },
          },
        },
        include: {
          items: { include: { product: true } },
          payments: true,
        },
      });
    });
  } catch (err: any) {
    if (String(err?.message || '').startsWith('INSUFFICIENT_STOCK:')) {
      res.status(409).json({ error: 'Insufficient branch stock to fulfill order' });
      return;
    }
    throw err;
  }

  if (pharmacyId) {
    void syncExternalInventoryAdapter({
      pharmacyId: String(pharmacyId),
      reason: `order:${order.orderNumber}`,
      items: orderItemsData.map((oi) => ({ productId: oi.productId, quantityDelta: -oi.quantity })),
    });
  }

  // Trigger push + n8n automation webhook asynchronously
  void sendPushNotificationAdapter({
    userId: req.user?.userId,
    title: 'Evalyzer Order Confirmed',
    body: `Your order ${order.orderNumber} (${order.totalEgp} EGP) is confirmed.`,
  });
  void triggerWorkflowWebhook('order.created', {
    orderNumber: order.orderNumber,
    totalEgp: order.totalEgp,
    discountEgp: order.discountEgp,
    region: order.region,
  });

  res.status(201).json({ order, payment: paymentResult });
});

consumerRouter.get('/orders/my', requireAuth, async (req, res) => {
  const orders = await prisma.order.findMany({
    where: { userId: req.user!.userId },
    include: {
      items: { include: { product: true } },
      payments: true,
    },
    orderBy: { createdAt: 'desc' },
  });
  res.json(orders);
});

consumerRouter.post('/orders/:id/cancel', requireAuth, async (req, res) => {
  const existing = await prisma.order.findUnique({
    where: { id: req.params.id },
    include: { items: true },
  });
  if (!existing) {
    res.status(404).json({ error: 'Order not found' });
    return;
  }
  if (existing.userId !== req.user!.userId && req.user!.role !== 'ADMIN') {
    res.status(403).json({ error: 'Forbidden: you cannot cancel another user order' });
    return;
  }
  if (['SHIPPED', 'DELIVERED', 'CANCELLED'].includes(existing.shippingStatus)) {
    res.status(400).json({ error: `Order cannot be cancelled while status is ${existing.shippingStatus}` });
    return;
  }

  const cancelled = await prisma.$transaction(async (tx) => {
    if (existing.pharmacyId) {
      for (const oi of existing.items) {
        await tx.pharmacyInventory.updateMany({
          where: { pharmacyId: existing.pharmacyId, productId: oi.productId },
          data: { stockQty: { increment: oi.quantity } },
        });
      }
    }
    return tx.order.update({
      where: { id: existing.id },
      data: { status: 'CANCELLED', shippingStatus: 'CANCELLED' },
      include: { items: { include: { product: true } }, payments: true },
    });
  });

  if (existing.pharmacyId) {
    void syncExternalInventoryAdapter({
      pharmacyId: existing.pharmacyId,
      reason: `order_cancelled:${existing.orderNumber}`,
      items: existing.items.map((oi) => ({ productId: oi.productId, quantityDelta: oi.quantity })),
    });
  }

  res.json(cancelled);
});

consumerRouter.post('/payments/paymob-webhook', async (req, res) => {
  const hmac = String(req.query.hmac || req.headers['x-paymob-hmac'] || '');
  const obj = req.body?.obj || req.body;

  if (!verifyPaymobHmac(obj, hmac)) {
    res.status(401).json({ error: 'Invalid Paymob HMAC signature' });
    return;
  }

  const merchantOrderId = String(obj?.order?.merchant_order_id || '');
  const isSuccess = Boolean(obj?.success);
  if (!merchantOrderId) {
    res.status(400).json({ error: 'Missing merchant_order_id' });
    return;
  }

  const order = await prisma.order.findUnique({ where: { orderNumber: merchantOrderId } });
  if (!order) {
    res.status(404).json({ error: 'Order not found' });
    return;
  }

  await prisma.$transaction([
    prisma.payment.updateMany({
      where: { orderId: order.id },
      data: {
        status: isSuccess ? 'SUCCESS' : 'FAILED',
        rawMeta: JSON.stringify({ paymobTxId: obj?.id, success: isSuccess }),
      },
    }),
    prisma.order.update({
      where: { id: order.id },
      data: {
        status: isSuccess ? 'PAID' : 'CANCELLED',
        ...(isSuccess ? { shippingStatus: 'PROCESSING' } : { shippingStatus: 'CANCELLED' }),
      },
    }),
  ]);

  res.json({ received: true, orderNumber: merchantOrderId, paid: isSuccess });
});

// Pharmacy Lookup & Sync by Mobile Phone Number OR QR Token (for standalone /pharmacy link)
consumerRouter.post('/pharmacy-sync', optionalAuth, async (req, res) => {
  const { phone, qrToken, pharmacyId } = req.body || {};

  let matchedUser: any = null;
  let routine: any = null;
  let sessionRecord: any = null;

  if (qrToken && String(qrToken).trim()) {
    const cleanToken = String(qrToken).trim().toUpperCase();
    const qr = await prisma.qrSession.findUnique({
      where: { token: cleanToken },
      include: {
        user: true,
        routine: {
          include: {
            skinProfile: true,
            items: { include: { product: true }, orderBy: { stepOrder: 'asc' } },
          },
        },
        pharmacy: true,
      },
    });

    if (!qr) {
      res.status(404).json({ error: 'لم يتم العثور على هذا الكود. تأكد من الرمز أو استخدم رقم الموبايل.' });
      return;
    }

    // If this is a Booth QR and an authenticated/identified user is syncing onto it
    if (qr.type === 'BOOTH_LOGIN' && req.user?.userId) {
      const latestUserRoutine = await prisma.routine.findFirst({
        where: { userId: req.user.userId },
        orderBy: { createdAt: 'desc' },
        include: {
          skinProfile: true,
          items: { include: { product: true }, orderBy: { stepOrder: 'asc' } },
        },
      });
      sessionRecord = await prisma.qrSession.update({
        where: { id: qr.id },
        data: {
          userId: req.user.userId,
          routineId: latestUserRoutine?.id || null,
          status: 'SCANNED',
        },
        include: { pharmacy: true },
      });
      matchedUser = await prisma.user.findUnique({ where: { id: req.user.userId } });
      routine = latestUserRoutine;
    } else {
      sessionRecord = qr;
      matchedUser = qr.user;
      routine = qr.routine;
    }
  } else if (phone && String(phone).trim()) {
    const normalized = normalizePhoneDigits(phone);
    matchedUser = await prisma.user.findFirst({
      where: {
        role: 'CONSUMER',
        phone: { in: Array.from(new Set([normalized, String(phone).trim()])) },
      },
    });

    if (!matchedUser) {
      res.status(404).json({ error: 'لا يوجد روتين مسجل بهذا الرقم بعد. يمكنك بدء استشارة سريعة الآن!' });
      return;
    }

    routine = await prisma.routine.findFirst({
      where: { userId: matchedUser.id },
      orderBy: { createdAt: 'desc' },
      include: {
        skinProfile: true,
        items: { include: { product: true }, orderBy: { stepOrder: 'asc' } },
      },
    });

    if (pharmacyId && routine) {
      const syncToken = `EVA-SYNC-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
      sessionRecord = await prisma.qrSession.create({
        data: {
          token: syncToken,
          type: 'BOOTH_LOGIN',
          pharmacyId,
          userId: matchedUser.id,
          routineId: routine.id,
          status: 'SCANNED',
          expiresAt: new Date(Date.now() + 60 * 60 * 1000),
        },
        include: { pharmacy: true },
      });
    }
  } else {
    res.status(400).json({ error: 'أدخل رقم الموبايل أو كود الـ QR للمزامنة' });
    return;
  }

  const effectivePharmacyId = pharmacyId || sessionRecord?.pharmacyId || null;
  const inventory = effectivePharmacyId
    ? await prisma.pharmacyInventory.findMany({ where: { pharmacyId: effectivePharmacyId } })
    : [];
  const invMap = new Map(inventory.map((i: any) => [i.productId, i]));

  const itemsWithStock = (routine?.items || []).map((it: any) => {
    const inv = invMap.get(it.productId);
    return {
      ...it,
      inStock: inv ? inv.stockQty > 0 : true,
      stockQty: inv?.stockQty ?? 15,
      localPriceEgp: inv?.localPriceEgp ?? it.product?.priceEgp,
    };
  });

  res.json({
    customer: matchedUser
      ? { id: matchedUser.id, name: matchedUser.name, phone: matchedUser.phone, region: matchedUser.region }
      : null,
    routine,
    itemsWithStock,
    syncSession: sessionRecord,
  });
});
