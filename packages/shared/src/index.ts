import { z } from 'zod';

export const USER_ROLES = ['CONSUMER', 'PHARMACIST', 'PHARMACY_ADMIN', 'DATA_TEAM', 'ADMIN'] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const SKIN_TYPES = ['OILY', 'DRY', 'COMBINATION', 'NORMAL'] as const;
export type SkinType = (typeof SKIN_TYPES)[number];

export const HAIR_TYPES = ['STRAIGHT', 'WAVY', 'CURLY', 'COILY'] as const;
export type HairType = (typeof HAIR_TYPES)[number];

export const SKIN_CONCERNS = [
  { code: 'ACNE', labelEn: 'Acne & Breakouts', labelAr: 'حبوب وبثور' },
  { code: 'DRYNESS', labelEn: 'Dehydration & Flakiness', labelAr: 'جفاف وقشور' },
  { code: 'DARK_SPOTS', labelEn: 'Pigmentation & Dark Spots', labelAr: 'تصبغات وبقع داكنة' },
  { code: 'FINE_LINES', labelEn: 'Fine Lines & Anti-Aging', labelAr: 'خطوط دقيقة وتجاعيد' },
  { code: 'PORES', labelEn: 'Enlarged Pores & Shine', labelAr: 'مسام واسعة ولمعان' },
  { code: 'DARK_CIRCLES', labelEn: 'Dark Circles & Dullness', labelAr: 'هالات وبهتان البشرة' },
  { code: 'REDNESS', labelEn: 'Redness & Irritation', labelAr: 'احمرار وتهيج' },
] as const;

export const HAIR_CONCERNS = [
  { code: 'HAIR_FALL', labelEn: 'Hair Fall & Thinning', labelAr: 'تساقط الشعر وضعفه' },
  { code: 'FRIZZ', labelEn: 'Frizz & Dryness', labelAr: 'هيشان وجفاف الشعر' },
  { code: 'SPLIT_ENDS', labelEn: 'Damage & Split Ends', labelAr: 'تلف وتقصف الأطراف' },
  { code: 'DANDRUFF', labelEn: 'Scalp Flakes & Oiliness', labelAr: 'قشرة ودهون فروة الرأس' },
  { code: 'DULL_HAIR', labelEn: 'Lack of Shine & Volume', labelAr: 'فقدان اللمعان والكثافة' },
] as const;

export const BEAUTY_GOALS = [
  { code: 'HYDRATION', labelEn: 'Deep Hydration & Plumpness', labelAr: 'ترطيب عميق ونضارة', appliesTo: 'BOTH' },
  { code: 'ACNE_CONTROL', labelEn: 'Clear & Balanced Skin', labelAr: 'تنقية البشرة والتحكم بالدهون', appliesTo: 'SKIN' },
  { code: 'BRIGHTENING', labelEn: 'Even Tone & Radiance', labelAr: 'تفتيح وتوحيد لون البشرة', appliesTo: 'SKIN' },
  { code: 'ANTI_AGING', labelEn: 'Firmness & Youthful Glow', labelAr: 'شد البشرة ومقاومة التجاعيد', appliesTo: 'SKIN' },
  { code: 'BARRIER_REPAIR', labelEn: 'Soothing & Barrier Repair', labelAr: 'تهدئة البشرة وتقوية الحاجز الواقي', appliesTo: 'SKIN' },
  { code: 'HAIR_STRENGTH', labelEn: 'Anti-Hair Fall & Root Strength', labelAr: 'تقوية الجذور ووقف التساقط', appliesTo: 'HAIR' },
  { code: 'SMOOTH_SHINE', labelEn: 'Silky Smoothness & Frizz Control', labelAr: 'نعومة فائقة والتحكم في الهيشان', appliesTo: 'HAIR' },
] as const;

export const EGYPT_REGIONS = [
  { code: 'CAIRO', nameEn: 'Cairo', nameAr: 'القاهرة', x: 54, y: 24 },
  { code: 'GIZA', nameEn: 'Giza', nameAr: 'الجيزة', x: 48, y: 27 },
  { code: 'ALEXANDRIA', nameEn: 'Alexandria', nameAr: 'الإسكندرية', x: 41, y: 12 },
  { code: 'DAKAHLIA', nameEn: 'Dakahlia', nameAr: 'الدقهلية', x: 56, y: 15 },
  { code: 'SHARKIA', nameEn: 'Sharkia', nameAr: 'الشرقية', x: 59, y: 19 },
  { code: 'GHARBIA', nameEn: 'Gharbia', nameAr: 'الغربية', x: 50, y: 16 },
  { code: 'RED_SEA', nameEn: 'Red Sea', nameAr: 'البحر الأحمر', x: 74, y: 55 },
  { code: 'ASSIUT', nameEn: 'Assiut', nameAr: 'أسيوط', x: 53, y: 52 },
  { code: 'LUXOR', nameEn: 'Luxor', nameAr: 'الأقصر', x: 61, y: 66 },
  { code: 'ASWAN', nameEn: 'Aswan', nameAr: 'أسوان', x: 63, y: 80 },
] as const;

export const MEDICAL_DISCLAIMER = {
  en: 'Educational Awareness Only — Not a Medical Diagnosis: Evalyzer provides cosmetic skincare and haircare guidance for educational awareness only. Please consult a board-certified dermatologist for any medical skin or scalp condition.',
  ar: 'تنبيه توعوي هام — ليس تشخيصاً طبياً: يقدم Evalyzer إرشادات تجميلية وتوعوية للعناية بالبشرة والشعر فقط، ولا يُعد بديلاً عن التشخيص الطبي. يرجى استشارة طبيب جلدية مختص لأي حالة صحية.',
  privacyAr: 'خصوصية صورك محمية (NFR-05): تُعالج صورة الوجه لحظياً لأغراض التوعية فقط ولا يتم حفظها أو تخزينها على خوادمنا نهائياً.',
  privacyEn: 'Privacy First (NFR-05): Facial snapshots are processed transiently for awareness analysis and are never stored on our servers.',
};

export const RegisterSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters'),
  email: z.string().email('Valid email required'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  phone: z.string().optional(),
  gender: z.enum(['male', 'female']).optional(),
  ageGroup: z.string().optional(),
  region: z.string().default('CAIRO'),
});

export const LoginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export const CreateOrderSchema = z.object({
  items: z
    .array(
      z.object({
        productId: z.string().min(1),
        quantity: z.coerce.number().int().positive().max(50).default(1),
      })
    )
    .min(1, 'Order must include at least one item'),
  shippingAddress: z.string().optional(),
  customerPhone: z.string().optional(),
  region: z.string().default('CAIRO'),
  paymentMethod: z.enum(['CARD', 'ONLINE_CARD', 'CASH']).default('CARD'),
  pharmacyId: z.string().optional().nullable(),
  promotionId: z.string().optional().nullable(),
});

export const CreateProgressSchema = z.object({
  routineId: z.string().optional().nullable(),
  weekNumber: z.coerce.number().int().min(1).max(104).default(1),
  hydrationScore: z.coerce.number().min(0).max(100).default(75),
  clarityScore: z.coerce.number().min(0).max(100).default(75),
  comfortScore: z.coerce.number().min(0).max(100).default(80),
  hairHealthScore: z.coerce.number().min(0).max(100).default(78),
  notes: z.string().optional().default(''),
});

export const CreateFeedbackSchema = z.object({
  routineId: z.string().optional().nullable(),
  productId: z.string().optional().nullable(),
  rating: z.coerce.number().min(1).max(5).default(5),
  comment: z.string().optional().default(''),
  region: z.string().optional().default('CAIRO'),
});

export const UpdateOrderStatusSchema = z.object({
  shippingStatus: z.enum(['PENDING', 'PROCESSING', 'SHIPPED', 'DELIVERED', 'CANCELLED']),
  pharmacyId: z.string().optional(),
});

export const UpdateInventorySchema = z.object({
  stockQty: z.coerce.number().min(0).default(0),
  localPriceEgp: z.coerce.number().positive().optional().nullable(),
  pharmacyId: z.string().optional(),
});

export const AssessmentProfileSchema = z.object({
  gender: z.enum(['male', 'female']).default('female'),
  ageGroup: z.string().default('18-29'),
  region: z.string().default('CAIRO'),
  skinType: z.enum(SKIN_TYPES),
  skinConcerns: z.array(z.string()).default([]),
  isSensitive: z.boolean().default(false),
  hairType: z.enum(HAIR_TYPES).optional().default('WAVY'),
  hairConcerns: z.array(z.string()).default([]),
  goals: z.array(z.string()).default([]),
  avoidIngredientIds: z.array(z.string()).default([]),
  avoidIngredientNames: z.array(z.string()).default([]),
  currentProductsNote: z.string().optional(),
  pharmacyId: z.string().optional(),
  source: z.enum(['WEB', 'PWA', 'BOOTH_QR', 'PHARMACY_GUEST']).default('WEB'),
  saveRoutine: z.boolean().default(false),
});

export type AssessmentProfileInput = z.infer<typeof AssessmentProfileSchema>;

export interface RecommendedProductDTO {
  id: string;
  sku: string;
  name: string;
  nameAr: string;
  brand: string;
  category: 'SKINCARE' | 'HAIRCARE';
  subCategory: string;
  description: string;
  descriptionAr: string;
  howToUse: string;
  howToUseAr: string;
  priceEgp: number;
  localPriceEgp?: number;
  inStockPharmacy?: boolean;
  stockQty?: number;
  imageUrl: string;
  keyIngredients: string[];
  reason: string;
  reasonAr: string;
  matchScore: number;
}

export interface RoutineStepDTO {
  stepOrder: number;
  domain: 'SKINCARE' | 'HAIRCARE';
  timeOfDay: 'AM' | 'PM' | 'BOTH' | 'WEEKLY';
  stepTitle: string;
  stepTitleAr: string;
  dosage: string;
  instructions: string;
  instructionsAr: string;
  reason: string;
  reasonAr: string;
  product: RecommendedProductDTO;
}

export interface RecommendationResultDTO {
  routineId: string;
  profileId: string;
  isGuestLimited: boolean;
  weatherContext: {
    city: string;
    tempC: number;
    humidity: number;
    uvIndex: number;
    advisoryEn: string;
    advisoryAr: string;
    mode: 'LIVE' | 'SIMULATION';
  };
  excludedAllergens: string[];
  skincare: {
    am: RoutineStepDTO[];
    pm: RoutineStepDTO[];
  };
  haircare: {
    steps: RoutineStepDTO[];
  };
  allRecommendedProducts: RecommendedProductDTO[];
  milestones: Array<{
    week: string;
    titleEn: string;
    titleAr: string;
    expectedEn: string;
    expectedAr: string;
  }>;
  disclaimer: typeof MEDICAL_DISCLAIMER;
  generatedInMs: number;
}
