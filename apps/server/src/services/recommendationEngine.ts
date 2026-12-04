import {
  AssessmentProfileInput,
  MEDICAL_DISCLAIMER,
  RecommendationResultDTO,
  RecommendedProductDTO,
  RoutineStepDTO,
} from '@evalyzer/shared';
import { prisma, parseJsonArray } from '../lib/prisma.js';
import { fetchWeatherContext, WeatherSnapshot } from './integrations.js';

export interface ProductCandidate {
  id: string;
  sku: string;
  name: string;
  nameAr: string;
  brand: string;
  category: string;
  subCategory: string;
  description: string;
  descriptionAr: string;
  howToUse: string;
  howToUseAr: string;
  priceEgp: number;
  imageUrl: string;
  suitableSkinTypes: string[];
  suitableHairTypes: string[];
  targetConcerns: string[];
  ingredients: Array<{
    id: string;
    name: string;
    nameAr: string;
    isKeyIngredient: boolean;
    avoidForSensitive: boolean;
  }>;
  goals: Array<{
    code: string;
    name: string;
    nameAr: string;
    weight: number;
  }>;
  pharmacyStock?: {
    stockQty: number;
    localPriceEgp?: number | null;
  };
}

export function filterAndScoreProducts(params: {
  candidates: ProductCandidate[];
  profile: AssessmentProfileInput;
  weather: WeatherSnapshot;
}): {
  scored: RecommendedProductDTO[];
  excludedAllergens: string[];
} {
  const { candidates, profile, weather } = params;
  const avoidIds = new Set(profile.avoidIngredientIds.map((x) => x.toLowerCase()));
  const avoidNames = new Set(profile.avoidIngredientNames.map((x) => x.trim().toLowerCase()));
  const excludedSet = new Set<string>();

  const scored: RecommendedProductDTO[] = [];

  for (const prod of candidates) {
    // 1. Strict Allergy & Sensitivity Exclusion (REQ-006)
    let hasAllergen = false;
    for (const ing of prod.ingredients) {
      const nameLower = ing.name.toLowerCase();
      const nameArLower = ing.nameAr.toLowerCase();
      if (
        avoidIds.has(ing.id.toLowerCase()) ||
        avoidNames.has(nameLower) ||
        avoidNames.has(nameArLower) ||
        Array.from(avoidNames).some((term) => term.length >= 3 && (nameLower.includes(term) || nameArLower.includes(term)))
      ) {
        excludedSet.add(ing.name);
        hasAllergen = true;
        break;
      }
      if (profile.isSensitive && ing.avoidForSensitive) {
        excludedSet.add(`${ing.name} (Sensitive Skin Filter)`);
        hasAllergen = true;
        break;
      }
    }
    if (hasAllergen) continue;

    // 2. Profile Type Filtering (REQ-005)
    let score = 40;
    const reasonsEn: string[] = [];
    const reasonsAr: string[] = [];

    if (prod.category === 'SKINCARE') {
      if (
        prod.suitableSkinTypes.length > 0 &&
        !prod.suitableSkinTypes.includes(profile.skinType) &&
        !prod.suitableSkinTypes.includes('ALL')
      ) {
        continue;
      }
      score += 20;
      reasonsEn.push(`formulated for ${profile.skinType.toLowerCase()} skin`);
      const skinArMap: Record<string, string> = {
        OILY: 'الدهنية',
        DRY: 'الجافة',
        COMBINATION: 'المختلطة',
        NORMAL: 'العادية',
      };
      reasonsAr.push(`مُصمم خصيصاً للبشرة ${skinArMap[profile.skinType] || 'الخاصة بك'}`);
    } else if (prod.category === 'HAIRCARE') {
      const hType = profile.hairType || 'WAVY';
      if (
        prod.suitableHairTypes.length > 0 &&
        !prod.suitableHairTypes.includes(hType) &&
        !prod.suitableHairTypes.includes('ALL')
      ) {
        continue;
      }
      score += 20;
      const hairArMap: Record<string, string> = {
        STRAIGHT: 'الناعم/المفرود',
        WAVY: 'المموج',
        CURLY: 'الكيرلي',
        COILY: 'الأفريقي/الكثيف',
      };
      reasonsEn.push(`tailored for ${hType.toLowerCase()} hair`);
      reasonsAr.push(`مناسب لطبيعة الشعر ${hairArMap[hType] || ''}`);
    }

    // 3. Concern Matching
    const userConcerns = prod.category === 'SKINCARE' ? profile.skinConcerns : profile.hairConcerns;
    const matchedConcerns = prod.targetConcerns.filter((c) => userConcerns.includes(c));
    if (matchedConcerns.length > 0) {
      score += matchedConcerns.length * 15;
      reasonsEn.push(`directly targets ${matchedConcerns.join(', ').toLowerCase().replace(/_/g, ' ')}`);
      reasonsAr.push(`يستهدف مشاكل البشرة/الشعر المحددة لديك بفعالية`);
    }

    // 4. Goal Matching
    const matchedGoals = prod.goals.filter((g) => profile.goals.includes(g.code));
    if (matchedGoals.length > 0) {
      score += matchedGoals.reduce((acc, g) => acc + g.weight, 0);
      reasonsEn.push(`supports your ${matchedGoals.map((g) => g.name.toLowerCase()).join(' & ')} goal`);
      reasonsAr.push(`يحقق هدفك في ${matchedGoals.map((g) => g.nameAr).join(' و')}`);
    }

    // 5. Key Ingredients Explanation
    const keyIngs = prod.ingredients.filter((i) => i.isKeyIngredient);
    if (keyIngs.length > 0) {
      reasonsEn.push(`powered by ${keyIngs.map((i) => i.name).slice(0, 2).join(' + ')}`);
      reasonsAr.push(`غني بـ ${keyIngs.map((i) => i.nameAr).slice(0, 2).join(' و')}`);
    }

    // 6. Weather Context Adaptation
    if (weather.uvIndex >= 8 && prod.subCategory === 'SUNSCREEN') {
      score += 18;
      reasonsEn.push(`essential UV ${weather.uvIndex} protection in ${weather.city}`);
      reasonsAr.push(`ضروري للحماية من مؤشر الأشعة المرتفع (${weather.uvIndex}) في ${weather.city}`);
    }
    if (weather.humidity < 35 && prod.subCategory === 'MOISTURIZER') {
      score += 10;
    }

    // 7. Pharmacy Inventory Priority (In-Store Mode)
    let inStockPharmacy: boolean | undefined = undefined;
    let stockQty: number | undefined = undefined;
    let localPriceEgp: number | undefined = undefined;

    if (profile.pharmacyId) {
      if (prod.pharmacyStock && prod.pharmacyStock.stockQty > 0) {
        inStockPharmacy = true;
        stockQty = prod.pharmacyStock.stockQty;
        localPriceEgp = prod.pharmacyStock.localPriceEgp ?? prod.priceEgp;
        score += 25;
        reasonsEn.push('in stock right now at this pharmacy');
        reasonsAr.push('متوفر فوراً في مخزون هذه الصيدلية');
      } else {
        inStockPharmacy = false;
        score -= 30;
      }
    }

    const cappedScore = Math.min(99, Math.max(55, score));

    scored.push({
      id: prod.id,
      sku: prod.sku,
      name: prod.name,
      nameAr: prod.nameAr,
      brand: prod.brand,
      category: prod.category as 'SKINCARE' | 'HAIRCARE',
      subCategory: prod.subCategory,
      description: prod.description,
      descriptionAr: prod.descriptionAr,
      howToUse: prod.howToUse,
      howToUseAr: prod.howToUseAr,
      priceEgp: prod.priceEgp,
      localPriceEgp,
      inStockPharmacy,
      stockQty,
      imageUrl: prod.imageUrl,
      keyIngredients: keyIngs.map((i) => i.name),
      reason: `Recommended because it is ${reasonsEn.slice(0, 3).join(', ')}.`,
      reasonAr: `مُرشح لك لأنه ${reasonsAr.slice(0, 3).join('، و')}.`,
      matchScore: cappedScore,
    });
  }

  scored.sort((a, b) => b.matchScore - a.matchScore);

  return {
    scored,
    excludedAllergens: Array.from(excludedSet),
  };
}

function pickBest(list: RecommendedProductDTO[], subCategories: string[]): RecommendedProductDTO | undefined {
  return list.find((p) => subCategories.includes(p.subCategory));
}

export async function generatePersonalizedRoutine(params: {
  profile: AssessmentProfileInput;
  userId?: string;
}): Promise<RecommendationResultDTO> {
  const startedAt = Date.now();
  const { profile, userId } = params;

  // Merge saved user allergies if authenticated
  const mergedAvoidIds = new Set(profile.avoidIngredientIds);
  if (userId) {
    const userAllergies = await prisma.userAllergy.findMany({
      where: { userId },
    });
    userAllergies.forEach((ua) => mergedAvoidIds.add(ua.ingredientId));
  }

  const enrichedProfile: AssessmentProfileInput = {
    ...profile,
    avoidIngredientIds: Array.from(mergedAvoidIds),
  };

  const [rawProducts, weather] = await Promise.all([
    prisma.product.findMany({
      where: { status: 'ACTIVE' },
      include: {
        ingredients: { include: { ingredient: true } },
        goals: { include: { goal: true } },
        inventory: profile.pharmacyId
          ? { where: { pharmacyId: profile.pharmacyId } }
          : false,
      },
    }),
    fetchWeatherContext(profile.region),
  ]);

  const candidates: ProductCandidate[] = rawProducts.map((p: any) => ({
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
    suitableSkinTypes: parseJsonArray<string>(p.suitableSkinTypes),
    suitableHairTypes: parseJsonArray<string>(p.suitableHairTypes),
    targetConcerns: parseJsonArray<string>(p.targetConcerns),
    ingredients: p.ingredients.map((pi: any) => ({
      id: pi.ingredient.id,
      name: pi.ingredient.name,
      nameAr: pi.ingredient.nameAr,
      isKeyIngredient: pi.isKeyIngredient,
      avoidForSensitive: pi.ingredient.avoidForSensitive,
    })),
    goals: p.goals.map((pg: any) => ({
      code: pg.goal.code,
      name: pg.goal.name,
      nameAr: pg.goal.nameAr,
      weight: pg.weight,
    })),
    pharmacyStock: Array.isArray(p.inventory) && p.inventory[0]
      ? { stockQty: p.inventory[0].stockQty, localPriceEgp: p.inventory[0].localPriceEgp }
      : undefined,
  }));

  const { scored, excludedAllergens } = filterAndScoreProducts({
    candidates,
    profile: enrichedProfile,
    weather,
  });

  const skinProducts = scored.filter((p) => p.category === 'SKINCARE');
  const hairProducts = scored.filter((p) => p.category === 'HAIRCARE');

  const cleanser = pickBest(skinProducts, ['CLEANSER']);
  const daySerum = pickBest(skinProducts, ['SERUM']);
  const moisturizer = pickBest(skinProducts, ['MOISTURIZER']);
  const sunscreen = pickBest(skinProducts, ['SUNSCREEN']);
  const nightTreatment =
    skinProducts.find((p) => p.subCategory === 'SERUM' && p.id !== daySerum?.id) ||
    pickBest(skinProducts, ['TONER', 'EYE_CARE']) ||
    daySerum;

  const amSteps: RoutineStepDTO[] = [];
  const pmSteps: RoutineStepDTO[] = [];
  const hairSteps: RoutineStepDTO[] = [];

  if (cleanser) {
    amSteps.push({
      stepOrder: 1,
      domain: 'SKINCARE',
      timeOfDay: 'AM',
      stepTitle: 'Step 1 · Gentle Morning Cleanse',
      stepTitleAr: 'الخطوة ١ · تنظيف صباحي لطيف',
      dosage: '1 pump (coin-sized)',
      instructions: cleanser.howToUse,
      instructionsAr: cleanser.howToUseAr,
      reason: cleanser.reason,
      reasonAr: cleanser.reasonAr,
      product: cleanser,
    });
    pmSteps.push({
      stepOrder: 1,
      domain: 'SKINCARE',
      timeOfDay: 'PM',
      stepTitle: 'Step 1 · Evening Purifying Cleanse',
      stepTitleAr: 'الخطوة ١ · إزالة الشوائب وتنظيف المساء',
      dosage: '1–2 pumps for 45 seconds',
      instructions: cleanser.howToUse,
      instructionsAr: cleanser.howToUseAr,
      reason: cleanser.reason,
      reasonAr: cleanser.reasonAr,
      product: cleanser,
    });
  }

  if (daySerum) {
    amSteps.push({
      stepOrder: 2,
      domain: 'SKINCARE',
      timeOfDay: 'AM',
      stepTitle: 'Step 2 · Targeted Antioxidant / Active Serum',
      stepTitleAr: 'الخطوة ٢ · سيروم نهاري مركز',
      dosage: '3–4 drops on damp skin',
      instructions: daySerum.howToUse,
      instructionsAr: daySerum.howToUseAr,
      reason: daySerum.reason,
      reasonAr: daySerum.reasonAr,
      product: daySerum,
    });
  }

  if (nightTreatment) {
    pmSteps.push({
      stepOrder: 2,
      domain: 'SKINCARE',
      timeOfDay: 'PM',
      stepTitle: 'Step 2 · Overnight Renewal Treatment',
      stepTitleAr: 'الخطوة ٢ · عناية وتجديد ليلي',
      dosage: '3 drops, pat gently',
      instructions: nightTreatment.howToUse,
      instructionsAr: nightTreatment.howToUseAr,
      reason: nightTreatment.reason,
      reasonAr: nightTreatment.reasonAr,
      product: nightTreatment,
    });
  }

  if (moisturizer) {
    amSteps.push({
      stepOrder: 3,
      domain: 'SKINCARE',
      timeOfDay: 'AM',
      stepTitle: 'Step 3 · Barrier Lock Moisturization',
      stepTitleAr: 'الخطوة ٣ · ترطيب وحماية حاجز البشرة',
      dosage: 'Pea-sized amount',
      instructions: moisturizer.howToUse,
      instructionsAr: moisturizer.howToUseAr,
      reason: moisturizer.reason,
      reasonAr: moisturizer.reasonAr,
      product: moisturizer,
    });
    pmSteps.push({
      stepOrder: 3,
      domain: 'SKINCARE',
      timeOfDay: 'PM',
      stepTitle: 'Step 3 · Deep Overnight Moisture Seal',
      stepTitleAr: 'الخطوة ٣ · ترطيب ليلي عميق',
      dosage: 'Almond-sized amount',
      instructions: moisturizer.howToUse,
      instructionsAr: moisturizer.howToUseAr,
      reason: moisturizer.reason,
      reasonAr: moisturizer.reasonAr,
      product: moisturizer,
    });
  }

  if (sunscreen) {
    amSteps.push({
      stepOrder: 4,
      domain: 'SKINCARE',
      timeOfDay: 'AM',
      stepTitle: 'Step 4 · Broad-Spectrum UV Shield',
      stepTitleAr: 'الخطوة ٤ · الحماية اليومية من الشمس',
      dosage: 'Two-finger rule across face & neck',
      instructions: sunscreen.howToUse,
      instructionsAr: sunscreen.howToUseAr,
      reason: sunscreen.reason,
      reasonAr: sunscreen.reasonAr,
      product: sunscreen,
    });
  }

  const shampoo = pickBest(hairProducts, ['SHAMPOO']);
  const conditioner = pickBest(hairProducts, ['CONDITIONER', 'HAIR_MASK']);
  const hairSerum = pickBest(hairProducts, ['HAIR_SERUM', 'SCALP_TREATMENT']);

  if (shampoo) {
    hairSteps.push({
      stepOrder: 1,
      domain: 'HAIRCARE',
      timeOfDay: 'WEEKLY',
      stepTitle: 'Step 1 · Scalp & Strand Wash (2–3x Weekly)',
      stepTitleAr: 'الخطوة ١ · غسيل لطيف لفروة الرأس والشعر (٢-٣ مرات أسبوعياً)',
      dosage: 'Walnut-sized lather on scalp',
      instructions: shampoo.howToUse,
      instructionsAr: shampoo.howToUseAr,
      reason: shampoo.reason,
      reasonAr: shampoo.reasonAr,
      product: shampoo,
    });
  }
  if (conditioner) {
    hairSteps.push({
      stepOrder: 2,
      domain: 'HAIRCARE',
      timeOfDay: 'WEEKLY',
      stepTitle: 'Step 2 · Mid-Length Conditioning & Repair',
      stepTitleAr: 'الخطوة ٢ · ترطيب وتنعيم الأطراف',
      dosage: 'Apply mid-lengths to ends for 3–5 mins',
      instructions: conditioner.howToUse,
      instructionsAr: conditioner.howToUseAr,
      reason: conditioner.reason,
      reasonAr: conditioner.reasonAr,
      product: conditioner,
    });
  }
  if (hairSerum) {
    hairSteps.push({
      stepOrder: 3,
      domain: 'HAIRCARE',
      timeOfDay: 'BOTH',
      stepTitle: 'Step 3 · Targeted Leave-In / Scalp Ampoule',
      stepTitleAr: 'الخطوة ٣ · سيروم أو أمبولات تقوية بدون شطف',
      dosage: '4–5 drops on damp hair or scalp',
      instructions: hairSerum.howToUse,
      instructionsAr: hairSerum.howToUseAr,
      reason: hairSerum.reason,
      reasonAr: hairSerum.reasonAr,
      product: hairSerum,
    });
  }

  // Unique recommended products list
  const uniqueMap = new Map<string, RecommendedProductDTO>();
  [...amSteps, ...pmSteps, ...hairSteps].forEach((s) => uniqueMap.set(s.product.id, s.product));
  const allRecommendedProducts = Array.from(uniqueMap.values());

  // Persist SkinProfile & Routine in DB
  const savedProfile = await prisma.skinProfile.create({
    data: {
      userId: userId || null,
      gender: enrichedProfile.gender,
      ageGroup: enrichedProfile.ageGroup,
      region: enrichedProfile.region,
      skinType: enrichedProfile.skinType,
      skinConcerns: JSON.stringify(enrichedProfile.skinConcerns),
      isSensitive: enrichedProfile.isSensitive,
      hairType: enrichedProfile.hairType || 'WAVY',
      hairConcerns: JSON.stringify(enrichedProfile.hairConcerns),
      goals: JSON.stringify(enrichedProfile.goals),
      avoidIngredientIds: JSON.stringify(enrichedProfile.avoidIngredientIds),
      currentProductsNote: enrichedProfile.currentProductsNote,
      weatherSummary: JSON.stringify(weather),
      source: enrichedProfile.source,
      pharmacyId: enrichedProfile.pharmacyId || null,
    },
  });

  const savedRoutine = await prisma.routine.create({
    data: {
      userId: userId || null,
      skinProfileId: savedProfile.id,
      pharmacyId: enrichedProfile.pharmacyId || null,
      name: `${enrichedProfile.skinType} Skin & ${enrichedProfile.hairType} Hair Regimen`,
      summary: `Tailored ${allRecommendedProducts.length}-product Eva Cosmetics regimen adapted for ${weather.city}.`,
      weatherNote: weather.advisoryEn,
      isSaved: Boolean(userId && enrichedProfile.saveRoutine),
      items: {
        create: [...amSteps, ...pmSteps, ...hairSteps].map((step) => ({
          domain: step.domain,
          timeOfDay: step.timeOfDay,
          stepOrder: step.stepOrder,
          stepTitle: step.stepTitle,
          stepTitleAr: step.stepTitleAr,
          productId: step.product.id,
          dosage: step.dosage,
          instructions: step.instructions,
          instructionsAr: step.instructionsAr,
          reason: step.reason,
          reasonAr: step.reasonAr,
        })),
      },
    },
  });

  const generatedInMs = Date.now() - startedAt;

  return {
    routineId: savedRoutine.id,
    profileId: savedProfile.id,
    isGuestLimited: !userId && enrichedProfile.source !== 'BOOTH_QR' && enrichedProfile.source !== 'PHARMACY_GUEST',
    weatherContext: weather,
    excludedAllergens,
    skincare: {
      am: amSteps,
      pm: pmSteps,
    },
    haircare: {
      steps: hairSteps,
    },
    allRecommendedProducts,
    milestones: [
      {
        week: 'Week 1–2',
        titleEn: 'Hydration & Barrier Comfort',
        titleAr: 'الأسبوع ١–٢: ترطيب فوري وراحة لحاجز البشرة',
        expectedEn: 'Softer skin feel, reduced tightness, and calmer scalp balance.',
        expectedAr: 'ملمس أنعم للبشرة، تقليل الجفاف والشد، وتوازن مريح لفروة الرأس.',
      },
      {
        week: 'Week 3–4',
        titleEn: 'Texture Refinement & Frizz Control',
        titleAr: 'الأسبوع ٣–٤: تحسن الملمس وتقليل الهيشان',
        expectedEn: 'Visibly smoother pores, balanced oil production, and healthier hair shine.',
        expectedAr: 'مظهر أنقى للمسام، توازن إفراز الدهون، ولمعان صحي للشعر.',
      },
      {
        week: 'Week 6–8',
        titleEn: 'Tone Radiance & Strand Strength',
        titleAr: 'الأسبوع ٦–٨: إشراقة موحدة وقوة للشعر',
        expectedEn: 'Brighter, more even complexion and noticeably stronger hair fibers.',
        expectedAr: 'إشراقة وتجانس واضح في لون البشرة مع تقليل ملحوظ لتساقط وتقصف الشعر.',
      },
    ],
    disclaimer: MEDICAL_DISCLAIMER,
    generatedInMs,
  };
}
