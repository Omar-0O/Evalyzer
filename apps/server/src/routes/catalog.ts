import { Router } from 'express';
import { prisma, parseJsonArray } from '../lib/prisma.js';
import { fetchWeatherContext } from '../services/integrations.js';
import { requireAuth } from '../middleware/auth.js';

export const catalogRouter = Router();

const REGION_COORDS: Record<string, { lat: number; lng: number }> = {
  CAIRO: { lat: 30.0444, lng: 31.2357 },
  GIZA: { lat: 30.0131, lng: 31.2089 },
  ALEXANDRIA: { lat: 31.2001, lng: 29.9187 },
  DAKAHLIA: { lat: 31.0409, lng: 31.3785 },
  SHARKIA: { lat: 30.5877, lng: 31.5020 },
  GHARBIA: { lat: 30.7865, lng: 31.0004 },
  RED_SEA: { lat: 27.2579, lng: 33.8116 },
  ASSIUT: { lat: 27.1783, lng: 31.1859 },
  LUXOR: { lat: 25.6872, lng: 32.6396 },
  ASWAN: { lat: 24.0889, lng: 32.8998 },
};

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}

function resolveOriginCoords(latRaw: unknown, lngRaw: unknown, region?: string) {
  const lat = Number(latRaw);
  const lng = Number(lngRaw);
  if (Number.isFinite(lat) && Number.isFinite(lng) && lat !== 0 && lng !== 0) {
    return { lat, lng };
  }
  const key = String(region || 'CAIRO').toUpperCase();
  return REGION_COORDS[key] || REGION_COORDS.CAIRO;
}

function buildAvailablePharmacies(
  inventoryRows: Array<{
    stockQty: number;
    localPriceEgp: number | null;
    pharmacy: {
      id: string;
      name: string;
      code: string;
      region: string;
      address: string;
      phone: string;
      latitude: number | null;
      longitude: number | null;
      isActive: boolean;
    };
  }>,
  fallbackPriceEgp: number,
  originCoords: { lat: number; lng: number }
) {
  return inventoryRows
    .filter((inv) => inv.pharmacy?.isActive && !inv.pharmacy.code.startsWith('TST-') && inv.stockQty > 0)
    .map((inv) => {
      const regFallback = REGION_COORDS[inv.pharmacy.region] || REGION_COORDS.CAIRO;
      const pLat = inv.pharmacy.latitude ?? regFallback.lat;
      const pLng = inv.pharmacy.longitude ?? regFallback.lng;
      const distanceKm = haversineKm(originCoords.lat, originCoords.lng, pLat, pLng);
      return {
        pharmacyId: inv.pharmacy.id,
        name: inv.pharmacy.name,
        code: inv.pharmacy.code,
        region: inv.pharmacy.region,
        address: inv.pharmacy.address,
        phone: inv.pharmacy.phone,
        latitude: pLat,
        longitude: pLng,
        distanceKm,
        stockQty: inv.stockQty,
        localPriceEgp: inv.localPriceEgp ?? fallbackPriceEgp,
      };
    })
    .sort((a, b) => a.distanceKm - b.distanceKm);
}

catalogRouter.get('/products', async (req, res) => {
  const { category, subCategory, search, skinType } = req.query;

  const products = await prisma.product.findMany({
    where: {
      status: 'ACTIVE',
      ...(category ? { category: String(category) } : {}),
      ...(subCategory ? { subCategory: String(subCategory) } : {}),
      ...(search
        ? {
            OR: [
              { name: { contains: String(search), mode: 'insensitive' as const } },
              { nameAr: { contains: String(search), mode: 'insensitive' as const } },
              { description: { contains: String(search), mode: 'insensitive' as const } },
            ],
          }
        : {}),
    },
    include: {
      ingredients: { include: { ingredient: true } },
      goals: { include: { goal: true } },
    },
    orderBy: { rating: 'desc' },
  });

  const formatted = products
    .map((p) => ({
      id: p.id,
      sku: p.sku,
      name: p.name,
      nameAr: p.nameAr,
      brand: p.brand,
      category: p.category,
      subCategory: p.subCategory,
      description: p.description,
      descriptionAr: p.descriptionAr,
      howToUse: p.howToUse,
      howToUseAr: p.howToUseAr,
      priceEgp: p.priceEgp,
      imageUrl: p.imageUrl,
      rating: p.rating,
      reviewCount: p.reviewCount,
      suitableSkinTypes: parseJsonArray<string>(p.suitableSkinTypes),
      suitableHairTypes: parseJsonArray<string>(p.suitableHairTypes),
      targetConcerns: parseJsonArray<string>(p.targetConcerns),
      ingredients: p.ingredients.map((pi) => ({
        id: pi.ingredient.id,
        name: pi.ingredient.name,
        nameAr: pi.ingredient.nameAr,
        functionDesc: pi.ingredient.functionDesc,
        isKeyIngredient: pi.isKeyIngredient,
        isCommonAllergen: pi.ingredient.isCommonAllergen,
        avoidForSensitive: pi.ingredient.avoidForSensitive,
      })),
      goals: p.goals.map((pg) => pg.goal),
    }))
    .filter((p) => {
      if (!skinType) return true;
      return (
        p.suitableSkinTypes.length === 0 ||
        p.suitableSkinTypes.includes(String(skinType)) ||
        p.suitableSkinTypes.includes('ALL')
      );
    });

  res.json(formatted);
});

// Authenticated allergen-safe & profile-ranked products with nearby pharmacy stock availability
catalogRouter.get('/products/safe-for-me', requireAuth, async (req, res) => {
  const { category, search, lat, lng } = req.query;
  const userId = req.user!.userId;

  const [user, allergies, latestProfile, products] = await Promise.all([
    prisma.user.findUnique({ where: { id: userId }, select: { region: true } }),
    prisma.userAllergy.findMany({ where: { userId }, include: { ingredient: true } }),
    prisma.skinProfile.findFirst({ where: { userId }, orderBy: { createdAt: 'desc' } }),
    prisma.product.findMany({
      where: {
        status: 'ACTIVE',
        ...(category ? { category: String(category).toUpperCase() } : {}),
        ...(search
          ? {
              OR: [
                { name: { contains: String(search), mode: 'insensitive' as const } },
                { nameAr: { contains: String(search), mode: 'insensitive' as const } },
                { description: { contains: String(search), mode: 'insensitive' as const } },
                { descriptionAr: { contains: String(search), mode: 'insensitive' as const } },
              ],
            }
          : {}),
      },
      include: {
        ingredients: { include: { ingredient: true } },
        goals: { include: { goal: true } },
        inventory: {
          where: { stockQty: { gt: 0 }, pharmacy: { isActive: true } },
          include: { pharmacy: true },
        },
      },
      orderBy: { rating: 'desc' },
    }),
  ]);

  const effectiveRegion = latestProfile?.region || user?.region || 'CAIRO';
  const originCoords = resolveOriginCoords(lat, lng, effectiveRegion);

  const profileAvoidIds = latestProfile ? parseJsonArray<string>(latestProfile.avoidIngredientIds) : [];
  const avoidIdSet = new Set<string>([
    ...allergies.map((a) => a.ingredientId),
    ...profileAvoidIds,
  ]);
  const isSensitive = Boolean(latestProfile?.isSensitive);

  const skinConcerns = latestProfile ? parseJsonArray<string>(latestProfile.skinConcerns) : [];
  const hairConcerns = latestProfile ? parseJsonArray<string>(latestProfile.hairConcerns) : [];
  const userGoals = latestProfile ? parseJsonArray<string>(latestProfile.goals) : [];

  const excludedIngredientNames = new Set<string>(allergies.map((a) => a.ingredient.nameAr || a.ingredient.name));
  let excludedCount = 0;

  const safeProducts: any[] = [];

  for (const p of products) {
    const triggeringIngredients = p.ingredients.filter(
      (pi) => avoidIdSet.has(pi.ingredientId) || (isSensitive && pi.ingredient.avoidForSensitive)
    );

    if (triggeringIngredients.length > 0) {
      excludedCount += 1;
      for (const ti of triggeringIngredients) {
        excludedIngredientNames.add(ti.ingredient.nameAr || ti.ingredient.name);
      }
      continue;
    }

    const suitableSkin = parseJsonArray<string>(p.suitableSkinTypes);
    const suitableHair = parseJsonArray<string>(p.suitableHairTypes);
    const targetConcerns = parseJsonArray<string>(p.targetConcerns);
    const productGoalCodes = p.goals.map((pg) => pg.goal.code);

    let matchScore = 70;
    if (latestProfile) {
      if (p.category === 'SKINCARE') {
        if (suitableSkin.includes(latestProfile.skinType) || suitableSkin.includes('ALL')) matchScore += 14;
      } else if (p.category === 'HAIRCARE') {
        if (suitableHair.includes(latestProfile.hairType) || suitableHair.includes('ALL')) matchScore += 14;
      }
      const concernHits = [...skinConcerns, ...hairConcerns].filter((c) => targetConcerns.includes(c)).length;
      const goalHits = userGoals.filter((g) => productGoalCodes.includes(g)).length;
      matchScore = Math.min(99, matchScore + concernHits * 6 + goalHits * 5);
    }

    const availablePharmacies = buildAvailablePharmacies(p.inventory, p.priceEgp, originCoords);

    safeProducts.push({
      id: p.id,
      sku: p.sku,
      name: p.name,
      nameAr: p.nameAr,
      brand: p.brand,
      category: p.category,
      subCategory: p.subCategory,
      description: p.description,
      descriptionAr: p.descriptionAr,
      howToUse: p.howToUse,
      howToUseAr: p.howToUseAr,
      priceEgp: p.priceEgp,
      imageUrl: p.imageUrl,
      rating: p.rating,
      reviewCount: p.reviewCount,
      matchScore,
      suitableSkinTypes: suitableSkin,
      suitableHairTypes: suitableHair,
      targetConcerns,
      ingredients: p.ingredients.map((pi) => ({
        id: pi.ingredient.id,
        name: pi.ingredient.name,
        nameAr: pi.ingredient.nameAr,
        functionDesc: pi.ingredient.functionDesc,
        isKeyIngredient: pi.isKeyIngredient,
        isCommonAllergen: pi.ingredient.isCommonAllergen,
        avoidForSensitive: pi.ingredient.avoidForSensitive,
      })),
      goals: p.goals.map((pg) => pg.goal),
      nearbyPharmaciesCount: availablePharmacies.length,
      nearestDistanceKm: availablePharmacies[0]?.distanceKm ?? null,
      lowestLocalPriceEgp:
        availablePharmacies.length > 0
          ? Math.min(...availablePharmacies.map((ph) => ph.localPriceEgp))
          : p.priceEgp,
      availablePharmacies,
    });
  }

  safeProducts.sort((a, b) => b.matchScore - a.matchScore || b.rating - a.rating);

  res.json({
    hasProfile: Boolean(latestProfile),
    originCoords,
    profileSummary: latestProfile
      ? {
          skinType: latestProfile.skinType,
          hairType: latestProfile.hairType,
          isSensitive: latestProfile.isSensitive,
          region: effectiveRegion,
          skinConcerns,
          hairConcerns,
          goals: userGoals,
        }
      : null,
    excludedCount,
    excludedIngredientNames: Array.from(excludedIngredientNames),
    products: safeProducts,
  });
});

catalogRouter.get('/products/:id', async (req, res) => {
  const { lat, lng, region } = req.query;

  const product = await prisma.product.findUnique({
    where: { id: req.params.id },
    include: {
      ingredients: { include: { ingredient: true } },
      goals: { include: { goal: true } },
      feedbacks: {
        orderBy: { createdAt: 'desc' },
        take: 10,
      },
      inventory: {
        where: { stockQty: { gt: 0 }, pharmacy: { isActive: true } },
        include: { pharmacy: true },
      },
    },
  });

  if (!product) {
    res.status(404).json({ error: 'Product not found' });
    return;
  }

  const originCoords = resolveOriginCoords(lat, lng, typeof region === 'string' ? region : 'CAIRO');
  const availablePharmacies = buildAvailablePharmacies(product.inventory, product.priceEgp, originCoords);

  const related = await prisma.product.findMany({
    where: {
      status: 'ACTIVE',
      category: product.category,
      id: { not: product.id },
    },
    take: 4,
  });

  res.json({
    ...product,
    suitableSkinTypes: parseJsonArray(product.suitableSkinTypes),
    suitableHairTypes: parseJsonArray(product.suitableHairTypes),
    targetConcerns: parseJsonArray(product.targetConcerns),
    ingredients: product.ingredients.map((pi) => ({
      ...pi.ingredient,
      isKeyIngredient: pi.isKeyIngredient,
    })),
    goals: product.goals.map((pg) => pg.goal),
    availablePharmacies,
    relatedProducts: related,
  });
});

catalogRouter.get('/ingredients', async (_req, res) => {
  const ingredients = await prisma.ingredient.findMany({
    orderBy: [{ isCommonAllergen: 'desc' }, { avoidForSensitive: 'desc' }, { name: 'asc' }],
  });
  res.json(ingredients);
});

catalogRouter.get('/goals', async (_req, res) => {
  const goals = await prisma.goal.findMany();
  res.json(goals);
});

catalogRouter.get('/promotions', async (req, res) => {
  const region = req.query.region ? String(req.query.region).toUpperCase() : undefined;
  const now = new Date();
  const promos = await prisma.promotion.findMany({
    where: {
      isActiveGlobal: true,
      validFrom: { lte: now },
      validTo: { gte: now },
      ...(region ? { OR: [{ region: 'ALL' }, { region }] } : {}),
    },
    orderBy: { discountPct: 'desc' },
  });
  res.json(
    promos.map((p) => ({
      ...p,
      productIds: parseJsonArray(p.productIds),
    }))
  );
});

catalogRouter.get('/articles', async (_req, res) => {
  const articles = await prisma.beautyArticle.findMany({
    where: { isPublished: true },
    orderBy: { createdAt: 'desc' },
  });
  res.json(articles);
});

catalogRouter.get('/pharmacies', async (req, res) => {
  const { lat, lng, region, productId } = req.query;
  const originCoords = resolveOriginCoords(lat, lng, typeof region === 'string' ? region : 'CAIRO');

  const pharmacies = await prisma.pharmacy.findMany({
    where: { isActive: true },
    include: productId
      ? { inventory: { where: { productId: String(productId), stockQty: { gt: 0 } } } }
      : undefined,
    orderBy: { name: 'asc' },
  });

  const enriched = pharmacies
    .filter((ph: any) => !ph.code.startsWith('TST-') && (!productId || (ph.inventory && ph.inventory.length > 0)))
    .map((ph: any) => {
      const regFallback = REGION_COORDS[ph.region] || REGION_COORDS.CAIRO;
      const pLat = ph.latitude ?? regFallback.lat;
      const pLng = ph.longitude ?? regFallback.lng;
      return {
        id: ph.id,
        name: ph.name,
        code: ph.code,
        region: ph.region,
        address: ph.address,
        phone: ph.phone,
        latitude: pLat,
        longitude: pLng,
        distanceKm: haversineKm(originCoords.lat, originCoords.lng, pLat, pLng),
        stockQty: ph.inventory?.[0]?.stockQty ?? null,
        localPriceEgp: ph.inventory?.[0]?.localPriceEgp ?? null,
      };
    })
    .sort((a, b) => a.distanceKm - b.distanceKm);

  res.json(enriched);
});

// Public Active Kiosks Directory (Only Kiosks created by a Pharmacy Doctor & active)
catalogRouter.get('/kiosks', async (_req, res) => {
  const kiosks = await prisma.pharmacyKiosk.findMany({
    where: { isActive: true },
    include: { pharmacy: true, createdByUser: true },
    orderBy: { createdAt: 'desc' },
  });

  res.json(
    kiosks
      .filter((k: any) => k.pharmacy && k.pharmacy.isActive)
      .map((k: any) => ({
        id: k.id,
        kioskCode: k.kioskCode,
        name: k.name,
        deviceLabel: k.deviceLabel,
        doctorName: k.createdByUser?.name || null,
        pharmacy: k.pharmacy,
      }))
  );
});

catalogRouter.get('/kiosks/:kioskCode', async (req, res) => {
  const code = String(req.params.kioskCode || '').trim().toUpperCase();
  const kiosk = await prisma.pharmacyKiosk.findUnique({
    where: { kioskCode: code },
    include: { pharmacy: true, createdByUser: true },
  });

  if (!kiosk || !kiosk.isActive || !kiosk.pharmacy || !kiosk.pharmacy.isActive) {
    res.status(404).json({
      error: 'هذا الكشك غير مفعل أو لم يتم إنشاؤه بعد بواسطة دكتور الصيدلية',
    });
    return;
  }

  const promos = await prisma.promotion.findMany({
    where: {
      OR: [{ region: 'ALL' }, { region: kiosk.pharmacy.region }],
    },
    include: {
      pharmacyLinks: { where: { pharmacyId: kiosk.pharmacy.id } },
    },
  });

  res.json({
    ...kiosk.pharmacy,
    kiosk: {
      id: kiosk.id,
      name: kiosk.name,
      kioskCode: kiosk.kioskCode,
      deviceLabel: kiosk.deviceLabel,
      doctorName: kiosk.createdByUser?.name || null,
    },
    activePromotions: promos
      .filter((p: any) => p.pharmacyLinks[0]?.isActive ?? true)
      .map((p: any) => ({
        id: p.id,
        title: p.title,
        description: p.description,
        discountPct: p.discountPct,
      })),
  });
});

catalogRouter.get('/pharmacies/:codeOrId', async (req, res) => {
  const key = String(req.params.codeOrId || '').trim();
  const byKiosk = await prisma.pharmacyKiosk.findUnique({
    where: { kioskCode: key.toUpperCase() },
    include: { pharmacy: true, createdByUser: true },
  });

  let pharmacy = byKiosk?.isActive ? byKiosk.pharmacy : null;
  if (!pharmacy) {
    const byCode = await prisma.pharmacy.findUnique({ where: { code: key.toUpperCase() } });
    pharmacy = byCode || (await prisma.pharmacy.findUnique({ where: { id: key } }));
  }

  if (!pharmacy || !pharmacy.isActive) {
    res.status(404).json({ error: 'Pharmacy kiosk not found' });
    return;
  }

  const activeKiosk =
    (byKiosk?.isActive ? byKiosk : null) ||
    (
      await prisma.pharmacyKiosk.findMany({
        where: { pharmacyId: pharmacy.id, isActive: true },
        include: { createdByUser: true },
      })
    )[0] ||
    null;

  if (!activeKiosk) {
    res.status(404).json({
      error: 'لا يوجد كشك مفعّل لهذه الصيدلية بعد — يجب أن يقوم دكتور الصيدلية بإنشاء كشك أولاً',
    });
    return;
  }

  const promos = await prisma.promotion.findMany({
    where: {
      OR: [{ region: 'ALL' }, { region: pharmacy.region }],
    },
    include: {
      pharmacyLinks: { where: { pharmacyId: pharmacy.id } },
    },
  });

  res.json({
    ...pharmacy,
    kiosk: {
      id: activeKiosk.id,
      name: activeKiosk.name,
      kioskCode: activeKiosk.kioskCode,
      deviceLabel: activeKiosk.deviceLabel,
      doctorName: activeKiosk.createdByUser?.name || null,
    },
    activePromotions: promos
      .filter((p: any) => p.pharmacyLinks[0]?.isActive ?? true)
      .map((p: any) => ({
        id: p.id,
        title: p.title,
        description: p.description,
        discountPct: p.discountPct,
      })),
  });
});

catalogRouter.get('/weather', async (req, res) => {
  const region = String(req.query.region || 'CAIRO');
  const snapshot = await fetchWeatherContext(region);
  res.json(snapshot);
});
