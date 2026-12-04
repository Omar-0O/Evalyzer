import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { BEAUTY_GOALS, EGYPT_REGIONS } from '@evalyzer/shared';
import { prisma } from '../src/lib/prisma.js';

async function main() {
  console.log('🌱 Seeding Evalyzer (EVA Platform) database...');

  // Clean existing records in safe dependency order
  await prisma.refreshToken.deleteMany();
  await prisma.otpCode.deleteMany();
  await prisma.auditLog.deleteMany();
  await prisma.payment.deleteMany();
  await prisma.orderItem.deleteMany();
  await prisma.order.deleteMany();
  await prisma.qrSession.deleteMany();
  await prisma.feedback.deleteMany();
  await prisma.progressEntry.deleteMany();
  await prisma.routineItem.deleteMany();
  await prisma.routine.deleteMany();
  await prisma.skinProfile.deleteMany();
  await prisma.wishlistItem.deleteMany();
  await prisma.userAllergy.deleteMany();
  await prisma.userGoal.deleteMany();
  await prisma.pharmacyPromotion.deleteMany();
  await prisma.promotion.deleteMany();
  await prisma.pharmacyInventory.deleteMany();
  await prisma.productGoal.deleteMany();
  await prisma.productIngredient.deleteMany();
  await prisma.product.deleteMany();
  await prisma.goal.deleteMany();
  await prisma.ingredient.deleteMany();
  await prisma.beautyArticle.deleteMany();
  await prisma.aiModelConfig.deleteMany();
  await prisma.regionalSetting.deleteMany();
  await prisma.pharmacyKiosk.deleteMany();
  await prisma.user.deleteMany();
  await prisma.pharmacy.deleteMany();

  // 1. Ingredients
  const ingredientSpecs = [
    { name: 'Hyaluronic Acid', nameAr: 'حمض الهيالورونيك', functionDesc: 'Multi-depth moisture magnet', isCommonAllergen: false, avoidForSensitive: false },
    { name: 'Niacinamide (Vitamin B3)', nameAr: 'نياسيناميد (فيتامين ب٣)', functionDesc: 'Pore refining & sebum balance', isCommonAllergen: false, avoidForSensitive: false },
    { name: 'Marine Collagen', nameAr: 'كولاجين بحري', functionDesc: 'Elasticity & plumping support', isCommonAllergen: false, avoidForSensitive: false },
    { name: 'Vitamin C (Ascorbyl Glucoside)', nameAr: 'فيتامين سي مستقر', functionDesc: 'Antioxidant brightening', isCommonAllergen: false, avoidForSensitive: false },
    { name: 'Ceramide NP', nameAr: 'سيراميد NP', functionDesc: 'Lipid barrier restoration', isCommonAllergen: false, avoidForSensitive: false },
    { name: 'Salicylic Acid (BHA)', nameAr: 'حمض الساليسيليك', functionDesc: 'Blemish & pore exfoliation', isCommonAllergen: false, avoidForSensitive: true },
    { name: 'Encapsulated Retinol', nameAr: 'ريتينول مغلف', functionDesc: 'Overnight cell turnover & fine lines', isCommonAllergen: false, avoidForSensitive: true },
    { name: 'Panthenol (Pro-Vitamin B5)', nameAr: 'بانثينول (برو فيتامين ب٥)', functionDesc: 'Calming & soothing humectant', isCommonAllergen: false, avoidForSensitive: false },
    { name: 'Zinc Oxide & UV Filters', nameAr: 'أكسيد الزنك وفلاتر شمسية', functionDesc: 'Broad-spectrum UVA/UVB shield', isCommonAllergen: false, avoidForSensitive: false },
    { name: 'Aloe Vera Extract', nameAr: 'خلاصة الصبار الطبيعي', functionDesc: 'Scalp soothing & follicle nourishment', isCommonAllergen: false, avoidForSensitive: false },
    { name: 'Moroccan Argan Oil', nameAr: 'زيت الأرجان المغربي', functionDesc: 'Frizz sealing & strand shine', isCommonAllergen: false, avoidForSensitive: false },
    { name: 'Hydrolyzed Keratin', nameAr: 'كيراتين متحلل', functionDesc: 'Structural hair fiber repair', isCommonAllergen: false, avoidForSensitive: false },
    { name: 'Rosemary & Caffeine Complex', nameAr: 'مركب الروزماري والكافيين', functionDesc: 'Root micro-circulation & anti-hair fall', isCommonAllergen: false, avoidForSensitive: false },
    { name: 'Fragrance (Parfum)', nameAr: 'عطور تجميلية', functionDesc: 'Aromatic scent component', isCommonAllergen: true, avoidForSensitive: true },
    { name: 'Alcohol Denat.', nameAr: 'كحول مغير', functionDesc: 'Quick-dry solvent', isCommonAllergen: true, avoidForSensitive: true },
    { name: 'Sodium Lauryl Sulfate (SLS)', nameAr: 'سلفات لوريل الصوديوم', functionDesc: 'Strong foaming surfactant', isCommonAllergen: true, avoidForSensitive: true },
  ];

  const ingMap = new Map<string, string>();
  for (const spec of ingredientSpecs) {
    const created = await prisma.ingredient.create({ data: spec });
    ingMap.set(spec.name, created.id);
  }

  // 2. Goals
  const goalMap = new Map<string, string>();
  for (const g of BEAUTY_GOALS) {
    const created = await prisma.goal.create({
      data: {
        code: g.code,
        name: g.labelEn,
        nameAr: g.labelAr,
        appliesTo: g.appliesTo,
      },
    });
    goalMap.set(g.code, created.id);
  }

  // 3. Eva Cosmetics Product Catalog (16 Skincare + Haircare products)
  const productSpecs = [
    // CLEANSERS
    {
      sku: 'EVA-SK-101',
      name: 'Eva Skin Clinic Purifying Niacinamide Gel Cleanser',
      nameAr: 'غسول جل إيفا سكين كلينك بالنياسيناميد للبشرة الدهنية والمختلطة',
      category: 'SKINCARE',
      subCategory: 'CLEANSER',
      description: 'Soap-free balancing gel cleanser with Niacinamide & Panthenol to remove excess sebum without stripping.',
      descriptionAr: 'غسول جل خالي من الصابون ينقي المسام ويوازن إفراز الدهون دون جفاف.',
      howToUse: 'Massage onto wet face for 45 seconds morning and night, then rinse with lukewarm water.',
      howToUseAr: 'يدلك على بشرة مبللة لمدة ٤٥ ثانية صباحاً ومساءً ثم يشطف بماء فاتر.',
      priceEgp: 165,
      imageUrl: '/products/product2.jpg',
      suitableSkinTypes: ['OILY', 'COMBINATION', 'NORMAL'],
      suitableHairTypes: [],
      targetConcerns: ['ACNE', 'PORES'],
      keyIngs: ['Niacinamide (Vitamin B3)', 'Panthenol (Pro-Vitamin B5)'],
      otherIngs: [],
      goals: ['ACNE_CONTROL', 'BARRIER_REPAIR'],
    },
    {
      sku: 'EVA-SK-102',
      name: 'Eva Skin Clinic Hyaluronic Hydrating Micellar Wash',
      nameAr: 'غسول إيفا سكين كلينك المرطب بحمض الهيالورونيك والسيراميد',
      category: 'SKINCARE',
      subCategory: 'CLEANSER',
      description: 'Ultra-gentle fragrance-free cream-to-foam wash for dry, normal, and sensitive skin.',
      descriptionAr: 'غسول كريمي لطيف خالٍ من العطور ينظف البشرة الجافة والحساسة ويحافظ على رطوبتها.',
      howToUse: 'Apply 1 pump onto damp face in gentle circular motions and rinse.',
      howToUseAr: 'توضع ضغطة واحدة على بشرة مبللة بحركات دائرية لطيفة ثم يشطف.',
      priceEgp: 175,
      imageUrl: '/products/product2.jpg',
      suitableSkinTypes: ['DRY', 'NORMAL', 'COMBINATION'],
      suitableHairTypes: [],
      targetConcerns: ['DRYNESS', 'REDNESS'],
      keyIngs: ['Hyaluronic Acid', 'Ceramide NP', 'Panthenol (Pro-Vitamin B5)'],
      otherIngs: [],
      goals: ['HYDRATION', 'BARRIER_REPAIR'],
    },
    // SERUMS
    {
      sku: 'EVA-SK-201',
      name: 'Eva Skin Clinic Anti-Ageing Gold Collagen Facial Serum',
      nameAr: 'سيروم إيفا سكين كلينك جولد بالكولاجين وجزيئات الذهب',
      category: 'SKINCARE',
      subCategory: 'SERUM',
      description: 'Rejuvenating marine collagen serum that visibly plumps fine lines and boosts skin elasticity.',
      descriptionAr: 'سيروم الكولاجين البحري المجدد لمرونة البشرة وتقليل مظهر الخطوط الدقيقة.',
      howToUse: 'Apply 3–4 drops onto clean face and neck before moisturizer.',
      howToUseAr: 'توضع ٣–٤ قطرات على بشرة نظيفة قبل المرطب.',
      priceEgp: 394.99,
      imageUrl: '/products/product1.jpg',
      suitableSkinTypes: ['DRY', 'NORMAL', 'COMBINATION'],
      suitableHairTypes: [],
      targetConcerns: ['FINE_LINES', 'DRYNESS'],
      keyIngs: ['Marine Collagen', 'Hyaluronic Acid'],
      otherIngs: ['Fragrance (Parfum)'],
      goals: ['ANTI_AGING', 'HYDRATION'],
    },
    {
      sku: 'EVA-SK-202',
      name: 'Eva Skin Clinic Hyaluronic Acid 1.5% Plumping Serum',
      nameAr: 'سيروم إيفا سكين كلينك بحمض الهيالورونيك ١.٥٪ للترطيب العميق',
      category: 'SKINCARE',
      subCategory: 'SERUM',
      description: 'Fragrance-free multi-molecular hyaluronic serum safe for all and sensitive skin types.',
      descriptionAr: 'سيروم هيالورونيك نقي خالٍ من العطور يمنح امتلاءً وترطيباً فورياً ومناسب للبشرة الحساسة.',
      howToUse: 'Pat 3–4 drops onto slightly damp skin morning and evening.',
      howToUseAr: 'يُربت ٣–٤ قطرات على بشرة منداة صباحاً ومساءً.',
      priceEgp: 325,
      imageUrl: '/products/product3.jpg',
      suitableSkinTypes: ['ALL', 'OILY', 'DRY', 'COMBINATION', 'NORMAL'],
      suitableHairTypes: [],
      targetConcerns: ['DRYNESS', 'FINE_LINES', 'REDNESS'],
      keyIngs: ['Hyaluronic Acid', 'Panthenol (Pro-Vitamin B5)'],
      otherIngs: [],
      goals: ['HYDRATION', 'BARRIER_REPAIR', 'ANTI_AGING'],
    },
    {
      sku: 'EVA-SK-203',
      name: 'Eva Skin Clinic Niacinamide 10% + Zinc Clarity Serum',
      nameAr: 'سيروم إيفا سكين كلينك نياسيناميد ١٠٪ وزنك لتنقية المسام',
      category: 'SKINCARE',
      subCategory: 'SERUM',
      description: 'High-clarity blemish & sebum control serum that minimizes pore appearance and post-acne marks.',
      descriptionAr: 'سيروم مركز لتقليل اللمعان والمسام الواسعة وتهدئة الحبوب وآثارها.',
      howToUse: 'Apply 3 drops evenly across T-zone and cheeks before moisturizing.',
      howToUseAr: 'توزع ٣ قطرات على الوجه ومنطقة الـ T-Zone قبل الترطيب.',
      priceEgp: 310,
      imageUrl: '/products/product1.jpg',
      suitableSkinTypes: ['OILY', 'COMBINATION'],
      suitableHairTypes: [],
      targetConcerns: ['ACNE', 'PORES', 'DARK_SPOTS'],
      keyIngs: ['Niacinamide (Vitamin B3)', 'Panthenol (Pro-Vitamin B5)'],
      otherIngs: [],
      goals: ['ACNE_CONTROL', 'BRIGHTENING'],
    },
    {
      sku: 'EVA-SK-204',
      name: 'Eva Skin Clinic Vitamin C 15% Radiance Booster Serum',
      nameAr: 'سيروم إيفا سكين كلينك فيتامين سي ١٥٪ لإشراقة وتوحيد اللون',
      category: 'SKINCARE',
      subCategory: 'SERUM',
      description: 'Stabilized antioxidant serum targeting dark spots, dullness, and uneven tone.',
      descriptionAr: 'سيروم مضاد للأكسدة لتفتيح البقع الداكنة ومنح البشرة إشراقة صحية.',
      howToUse: 'Apply 3 drops every morning on clean skin, always followed by SPF 50+.',
      howToUseAr: 'توضع ٣ قطرات صباحاً على بشرة نظيفة ويتبع دائماً بواقي الشمس.',
      priceEgp: 345,
      imageUrl: '/products/product3.jpg',
      suitableSkinTypes: ['NORMAL', 'COMBINATION', 'DRY', 'OILY'],
      suitableHairTypes: [],
      targetConcerns: ['DARK_SPOTS', 'DARK_CIRCLES'],
      keyIngs: ['Vitamin C (Ascorbyl Glucoside)', 'Hyaluronic Acid'],
      otherIngs: [],
      goals: ['BRIGHTENING', 'ANTI_AGING'],
    },
    {
      sku: 'EVA-SK-205',
      name: 'Eva Skin Clinic Encapsulated Retinol 0.3% Night Renewal Serum',
      nameAr: 'سيروم إيفا سكين كلينك ريتينول ليلي لتجديد البشرة',
      category: 'SKINCARE',
      subCategory: 'SERUM',
      description: 'Slow-release evening retinol treatment to refine skin texture and fine lines.',
      descriptionAr: 'علاج ليلي بالريتينول المغلف لتحسين ملمس البشرة ومقاومة الخطوط.',
      howToUse: 'Use 2–3 drops at night only on dry skin, followed by Ceramide moisturizer.',
      howToUseAr: 'يستخدم مساءً فقط بوضع ٢–٣ قطرات ويتبع بمرطب السيراميد.',
      priceEgp: 380,
      imageUrl: '/products/product1.jpg',
      suitableSkinTypes: ['NORMAL', 'OILY', 'COMBINATION'],
      suitableHairTypes: [],
      targetConcerns: ['FINE_LINES', 'PORES', 'DARK_SPOTS'],
      keyIngs: ['Encapsulated Retinol', 'Ceramide NP'],
      otherIngs: [],
      goals: ['ANTI_AGING', 'BRIGHTENING'],
    },
    // MOISTURIZERS
    {
      sku: 'EVA-SK-301',
      name: 'Eva Skin Clinic Ceramide & Panthenol Barrier Repair Cream',
      nameAr: 'كريم إيفا سكين كلينك بالسيراميد والبانثينول لترميم الحاجز الواقي',
      category: 'SKINCARE',
      subCategory: 'MOISTURIZER',
      description: 'Rich yet breathable fragrance-free barrier cream ideal for dry, normal, and sensitive skin.',
      descriptionAr: 'كريم مرطب عميق خالٍ من العطور يهدئ الاحمرار ويرمم حاجز البشرة.',
      howToUse: 'Smooth a pea-to-almond sized amount over face and neck AM & PM.',
      howToUseAr: 'توزع كمية مناسبة على الوجه والرقبة صباحاً ومساءً.',
      priceEgp: 245,
      imageUrl: '/products/product2.jpg',
      suitableSkinTypes: ['DRY', 'NORMAL', 'COMBINATION'],
      suitableHairTypes: [],
      targetConcerns: ['DRYNESS', 'REDNESS', 'FINE_LINES'],
      keyIngs: ['Ceramide NP', 'Panthenol (Pro-Vitamin B5)', 'Hyaluronic Acid'],
      otherIngs: [],
      goals: ['HYDRATION', 'BARRIER_REPAIR'],
    },
    {
      sku: 'EVA-SK-302',
      name: 'Eva Skin Clinic Hydro-Balance Oil-Free Water Gel',
      nameAr: 'جل مائي مرطب إيفا سكين كلينك خالٍ من الزيوت للبشرة الدهنية',
      category: 'SKINCARE',
      subCategory: 'MOISTURIZER',
      description: 'Weightless non-comedogenic water-gel moisturizer with Hyaluronic Acid & Niacinamide.',
      descriptionAr: 'مرطب جل مائي خفيف لا يسد المسام يمنح ترطيباً متوازناً بدون لمعان.',
      howToUse: 'Apply evenly onto clean skin after serum morning and evening.',
      howToUseAr: 'يوزع بلطف بعد السيروم صباحاً ومساءً.',
      priceEgp: 230,
      imageUrl: '/products/product2.jpg',
      suitableSkinTypes: ['OILY', 'COMBINATION', 'NORMAL'],
      suitableHairTypes: [],
      targetConcerns: ['ACNE', 'PORES', 'DRYNESS'],
      keyIngs: ['Hyaluronic Acid', 'Niacinamide (Vitamin B3)'],
      otherIngs: [],
      goals: ['HYDRATION', 'ACNE_CONTROL'],
    },
    // SUNSCREENS
    {
      sku: 'EVA-SK-401',
      name: 'Eva Sun & Sea Invisible Fluid Sunscreen SPF 50+ PA++++',
      nameAr: 'واقي شمس إيفا صن آند سي فلويد خفيف غير مرئي SPF 50+',
      category: 'SKINCARE',
      subCategory: 'SUNSCREEN',
      description: 'Zero-white-cast dry-touch fluid SPF 50+ with antioxidant Vitamin E & Zinc protection.',
      descriptionAr: 'واقي شمس سائل فائق الخفة بدون أثر أبيض ومناسب للبشرة الحساسة والدهنية والجافة.',
      howToUse: 'Apply two finger-lengths 15 minutes before sun exposure; reapply every 2 hours.',
      howToUseAr: 'توضع كمية بطول إصبعين قبل التعرض للشمس بـ ١٥ دقيقة ويجدد كل ساعتين.',
      priceEgp: 295,
      imageUrl: '/products/product3.jpg',
      suitableSkinTypes: ['ALL', 'OILY', 'DRY', 'COMBINATION', 'NORMAL'],
      suitableHairTypes: [],
      targetConcerns: ['DARK_SPOTS', 'FINE_LINES', 'REDNESS', 'PORES'],
      keyIngs: ['Zinc Oxide & UV Filters', 'Panthenol (Pro-Vitamin B5)'],
      otherIngs: [],
      goals: ['BRIGHTENING', 'ANTI_AGING', 'BARRIER_REPAIR'],
    },
    // HAIRCARE
    {
      sku: 'EVA-HR-501',
      name: 'Aloe Eva Strengthening Aloe & Rosemary Sulfate-Free Shampoo',
      nameAr: 'شامبو ألو إيفا بالصبار والروزماري خالي من السلفات ضد التساقط',
      category: 'HAIRCARE',
      subCategory: 'SHAMPOO',
      description: 'Gentle sulfate-free shampoo enriched with concentrated Aloe Vera and Rosemary to energize roots.',
      descriptionAr: 'شامبو لطيف خالٍ من السلفات يقوي بصيلات الشعر ويقلل التساقط.',
      howToUse: 'Massage onto wet scalp for 2 minutes, then rinse thoroughly. Use 2–3 times weekly.',
      howToUseAr: 'يدلك على فروة الرأس المبللة لمدة دقيقتين ثم يشطف جيداً ٢–٣ مرات أسبوعياً.',
      priceEgp: 145,
      imageUrl: '/products/product2.jpg',
      suitableSkinTypes: [],
      suitableHairTypes: ['ALL', 'STRAIGHT', 'WAVY', 'CURLY', 'COILY'],
      targetConcerns: ['HAIR_FALL', 'DANDRUFF', 'DULL_HAIR'],
      keyIngs: ['Aloe Vera Extract', 'Rosemary & Caffeine Complex', 'Panthenol (Pro-Vitamin B5)'],
      otherIngs: [],
      goals: ['HAIR_STRENGTH', 'HYDRATION'],
    },
    {
      sku: 'EVA-HR-502',
      name: 'Eva Hair Clinic Moroccan Argan & Keratin Smooth Shampoo',
      nameAr: 'شامبو إيفا هير كلينك بزيت الأرجان والكيراتين للشعر الجاف والهايش',
      category: 'HAIRCARE',
      subCategory: 'SHAMPOO',
      description: 'Nourishing smoothing cleanser for frizzy, wavy, and curly hair textures.',
      descriptionAr: 'شامبو مغذٍ بالأرجان والكيراتين لتنعيم الشعر والتحكم في الهيشان.',
      howToUse: 'Lather gently onto wet hair and rinse well.',
      howToUseAr: 'يرغى بلطف على الشعر المبلل ثم يشطف جيداً.',
      priceEgp: 155,
      imageUrl: '/products/product2.jpg',
      suitableSkinTypes: [],
      suitableHairTypes: ['WAVY', 'CURLY', 'COILY'],
      targetConcerns: ['FRIZZ', 'SPLIT_ENDS'],
      keyIngs: ['Moroccan Argan Oil', 'Hydrolyzed Keratin'],
      otherIngs: ['Fragrance (Parfum)'],
      goals: ['SMOOTH_SHINE', 'HYDRATION'],
    },
    {
      sku: 'EVA-HR-601',
      name: 'Aloe Eva Silk Proteins & Keratin Deep Repair Conditioner',
      nameAr: 'بلسم ألو إيفا ببروتينات الحرير والكيراتين لترميم الأطراف',
      category: 'HAIRCARE',
      subCategory: 'CONDITIONER',
      description: 'Detangling conditioner that seals split ends and restores softness without weighing hair down.',
      descriptionAr: 'بلسم مرمم يفك التشابك ويعالج تقصف الأطراف ويمنح لمعاناً حريرياً.',
      howToUse: 'Apply from mid-lengths to ends for 3–5 minutes after shampooing, then rinse.',
      howToUseAr: 'يوزع من منتصف الشعر حتى الأطراف لمدة ٣–٥ دقائق بعد الشامبو ثم يشطف.',
      priceEgp: 150,
      imageUrl: '/products/product3.jpg',
      suitableSkinTypes: [],
      suitableHairTypes: ['ALL', 'STRAIGHT', 'WAVY', 'CURLY', 'COILY'],
      targetConcerns: ['FRIZZ', 'SPLIT_ENDS', 'DULL_HAIR'],
      keyIngs: ['Hydrolyzed Keratin', 'Aloe Vera Extract', 'Panthenol (Pro-Vitamin B5)'],
      otherIngs: [],
      goals: ['SMOOTH_SHINE', 'HAIR_STRENGTH'],
    },
    {
      sku: 'EVA-HR-701',
      name: 'Aloe Eva Intensive Anti-Hair Fall Scalp Ampoules (4 Pack)',
      nameAr: 'أمبولات ألو إيفا المكثفة بالصبار والكافيين لوقف تساقط الشعر',
      category: 'HAIRCARE',
      subCategory: 'SCALP_TREATMENT',
      description: 'Concentrated leave-in botanical scalp ampoules clinically crafted to fortify weak hair roots.',
      descriptionAr: 'أمبولات مركزة لفروة الرأس تغذي الجذور الضعيفة وتحد من التساقط.',
      howToUse: 'Apply half an ampoule directly onto clean scalp twice weekly and massage gently; do not rinse.',
      howToUseAr: 'توزع على فروة الرأس النظيفة مرتين أسبوعياً مع التدليك اللطيف بدون شطف.',
      priceEgp: 195,
      imageUrl: '/products/product1.jpg',
      suitableSkinTypes: [],
      suitableHairTypes: ['ALL', 'STRAIGHT', 'WAVY', 'CURLY', 'COILY'],
      targetConcerns: ['HAIR_FALL', 'DULL_HAIR'],
      keyIngs: ['Aloe Vera Extract', 'Rosemary & Caffeine Complex'],
      otherIngs: [],
      goals: ['HAIR_STRENGTH'],
    },
    {
      sku: 'EVA-HR-702',
      name: 'Eva Hair Clinic Pure Argan Frizz-Shield Leave-In Serum',
      nameAr: 'سيروم إيفا هير كلينك بزيت الأرجان النقي للحماية من الهيشان',
      category: 'HAIRCARE',
      subCategory: 'HAIR_SERUM',
      description: 'Lightweight humidity-resistant finishing serum for instant glass-like shine and heat protection.',
      descriptionAr: 'سيروم خفيف مقاوم للرطوبة يمنح لمعاناً فورياً ويحمي الأطراف من التقصف.',
      howToUse: 'Warm 3–4 drops between palms and smooth over damp or dry ends.',
      howToUseAr: 'توضع ٣–٤ قطرات على راحة اليد وتوزع على أطراف الشعر المبلل أو الجاف.',
      priceEgp: 210,
      imageUrl: '/products/product3.jpg',
      suitableSkinTypes: [],
      suitableHairTypes: ['STRAIGHT', 'WAVY', 'CURLY', 'COILY'],
      targetConcerns: ['FRIZZ', 'SPLIT_ENDS', 'DULL_HAIR'],
      keyIngs: ['Moroccan Argan Oil', 'Panthenol (Pro-Vitamin B5)'],
      otherIngs: [],
      goals: ['SMOOTH_SHINE', 'HYDRATION'],
    },
  ];

  const SKU_IMAGE_MAP: Record<string, string> = {
    'EVA-SK-101': '/products/eva-sk-101.webp',
    'EVA-SK-102': '/products/eva-sk-102.webp',
    'EVA-SK-201': '/products/eva-sk-201.webp',
    'EVA-SK-202': '/products/eva-sk-202.webp',
    'EVA-SK-203': '/products/eva-sk-203.webp',
    'EVA-SK-204': '/products/eva-sk-204.webp',
    'EVA-SK-205': '/products/eva-sk-205.webp',
    'EVA-SK-301': '/products/eva-sk-301.webp',
    'EVA-SK-302': '/products/eva-sk-302.webp',
    'EVA-SK-401': '/products/eva-sk-401.webp',
    'EVA-HR-501': '/products/eva-hr-501.jpg',
    'EVA-HR-502': '/products/eva-hr-502.png',
    'EVA-HR-601': '/products/eva-hr-601.webp',
    'EVA-HR-701': '/products/eva-hr-701.webp',
    'EVA-HR-702': '/products/eva-hr-702.png',
  };

  const createdProducts: Array<{ id: string; sku: string; priceEgp: number; category: string }> = [];
  for (const p of productSpecs) {
    const prod = await prisma.product.create({
      data: {
        sku: p.sku,
        name: p.name,
        nameAr: p.nameAr,
        brand: 'Eva Cosmetics',
        category: p.category,
        subCategory: p.subCategory,
        description: p.description,
        descriptionAr: p.descriptionAr,
        howToUse: p.howToUse,
        howToUseAr: p.howToUseAr,
        priceEgp: p.priceEgp,
        imageUrl: SKU_IMAGE_MAP[p.sku] || `/products/${p.sku.toLowerCase()}.svg`,
        suitableSkinTypes: JSON.stringify(p.suitableSkinTypes),
        suitableHairTypes: JSON.stringify(p.suitableHairTypes),
        targetConcerns: JSON.stringify(p.targetConcerns),
        status: 'ACTIVE',
      },
    });
    createdProducts.push(prod);

    for (const ingName of p.keyIngs) {
      const ingId = ingMap.get(ingName);
      if (ingId) {
        await prisma.productIngredient.create({
          data: { productId: prod.id, ingredientId: ingId, isKeyIngredient: true },
        });
      }
    }
    for (const ingName of p.otherIngs) {
      const ingId = ingMap.get(ingName);
      if (ingId) {
        await prisma.productIngredient.create({
          data: { productId: prod.id, ingredientId: ingId, isKeyIngredient: false },
        });
      }
    }
    for (const goalCode of p.goals) {
      const gId = goalMap.get(goalCode);
      if (gId) {
        await prisma.productGoal.create({
          data: { productId: prod.id, goalId: gId, weight: 15 },
        });
      }
    }
  }

  // 4. Pharmacies & Inventory & Promotions
  const cairoBooth = await prisma.pharmacy.create({
    data: {
      name: 'Eva Clinical Booth — El-Ezaby Road 9 Maadi',
      code: 'EVA-CAI-01',
      region: 'CAIRO',
      address: '78 Road 9, Maadi, Cairo',
      phone: '+20 2 2358 4910',
      latitude: 29.9602,
      longitude: 31.2569,
    },
  });
  const zamalekBooth = await prisma.pharmacy.create({
    data: {
      name: 'Eva Clinical Booth — Zamalek 26th of July',
      code: 'EVA-CAI-02',
      region: 'CAIRO',
      address: '112 26th of July Corridor, Zamalek, Cairo',
      phone: '+20 2 2735 6120',
      latitude: 30.0609,
      longitude: 31.2197,
    },
  });
  const nasrCityBooth = await prisma.pharmacy.create({
    data: {
      name: 'Eva Clinical Booth — Nasr City Abbas El-Akkad',
      code: 'EVA-CAI-03',
      region: 'CAIRO',
      address: '45 Abbas El-Akkad St, Nasr City, Cairo',
      phone: '+20 2 2274 8830',
      latitude: 30.0566,
      longitude: 31.3301,
    },
  });
  const alexBooth = await prisma.pharmacy.create({
    data: {
      name: 'Eva Clinical Booth — Seif Pharmacy Smouha',
      code: 'EVA-ALX-01',
      region: 'ALEXANDRIA',
      address: '14 Fawzy Moaz St, Smouha, Alexandria',
      phone: '+20 3 420 8811',
      latitude: 31.2156,
      longitude: 29.9420,
    },
  });
  const gizaBooth = await prisma.pharmacy.create({
    data: {
      name: 'Eva Clinical Booth — Sheikh Zayed Arkan Plaza',
      code: 'EVA-GIZ-01',
      region: 'GIZA',
      address: 'Arkan Plaza, El-Bostan St, Sheikh Zayed, Giza',
      phone: '+20 2 3851 2200',
      latitude: 30.0180,
      longitude: 30.9965,
    },
  });

  for (const pharm of [cairoBooth, zamalekBooth, nasrCityBooth, alexBooth, gizaBooth]) {
    for (const prod of createdProducts) {
      await prisma.pharmacyInventory.create({
        data: {
          pharmacyId: pharm.id,
          productId: prod.id,
          stockQty: 12 + Math.floor(Math.random() * 25),
          localPriceEgp: prod.priceEgp,
        },
      });
    }
  }

  const now = new Date();
  const nextMonth = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
  await prisma.promotion.createMany({
    data: [
      {
        title: 'Complete Morning Glow Bundle — 15% Off',
        description: 'Save 15% when purchasing Cleanser + Vitamin C Serum + Sun & Sea SPF 50+ in-store.',
        region: 'ALL',
        discountPct: 15,
        validFrom: now,
        validTo: nextMonth,
      },
      {
        title: 'Cairo UV Defense Special — 20% Off SPF 50+',
        description: 'Regional high-UV awareness campaign on Eva Sun & Sea SPF 50+ fluid.',
        region: 'CAIRO',
        discountPct: 20,
        validFrom: now,
        validTo: nextMonth,
      },
      {
        title: 'Aloe Eva Hair Strength Duo — 12% Off',
        description: 'Bundle Sulfate-Free Shampoo + Scalp Ampoules for hair fall defense.',
        region: 'ALL',
        discountPct: 12,
        validFrom: now,
        validTo: nextMonth,
      },
    ],
  });

  // 5. Demo Accounts (Password: Password123!)
  const passwordHash = await bcrypt.hash('Password123!', 10);

  const adminUser = await prisma.user.create({
    data: {
      name: 'Omar Mohamed (Platform Admin)',
      email: 'admin@evalyzer.com',
      passwordHash,
      role: 'ADMIN',
      region: 'CAIRO',
      phone: '+20 100 111 2233',
      lastLoginAt: now,
    },
  });

  // Pharmacy Admins (One dedicated Admin per Pharmacy created by Platform Admin)
  await prisma.user.create({
    data: {
      name: 'Dr. Tarek El-Shamy (Maadi Pharmacy Admin)',
      email: 'maadi.admin@evalyzer.com',
      passwordHash,
      role: 'PHARMACY_ADMIN',
      region: 'CAIRO',
      pharmacyId: cairoBooth.id,
      phone: '+20 100 444 5511',
      lastLoginAt: now,
    },
  });

  await prisma.user.create({
    data: {
      name: 'Dr. Hany Mansour (Smouha Pharmacy Admin)',
      email: 'smouha.admin@evalyzer.com',
      passwordHash,
      role: 'PHARMACY_ADMIN',
      region: 'ALEXANDRIA',
      pharmacyId: alexBooth.id,
      phone: '+20 100 444 5522',
      lastLoginAt: now,
    },
  });

  await prisma.user.create({
    data: {
      name: 'Dr. Dina Fouad (Zayed Pharmacy Admin)',
      email: 'zayed.admin@evalyzer.com',
      passwordHash,
      role: 'PHARMACY_ADMIN',
      region: 'GIZA',
      pharmacyId: gizaBooth.id,
      phone: '+20 100 444 5533',
      lastLoginAt: now,
    },
  });

  // Pharmacy Doctors (Created by each Pharmacy's Admin)
  const maadiDoctor = await prisma.user.create({
    data: {
      name: 'Dr. Mariam Hassan (Maadi Pharmacy Doctor)',
      email: 'pharmacist@evalyzer.com',
      passwordHash,
      role: 'PHARMACIST',
      region: 'CAIRO',
      pharmacyId: cairoBooth.id,
      phone: '+20 101 222 3344',
      lastLoginAt: now,
    },
  });

  const alexDoctor = await prisma.user.create({
    data: {
      name: 'Dr. Karim Adel (Smouha Pharmacy Doctor)',
      email: 'alex.doctor@evalyzer.com',
      passwordHash,
      role: 'PHARMACIST',
      region: 'ALEXANDRIA',
      pharmacyId: alexBooth.id,
      phone: '+20 101 222 3355',
      lastLoginAt: now,
    },
  });

  const zayedDoctor = await prisma.user.create({
    data: {
      name: 'Dr. Salma Tarek (Zayed Pharmacy Doctor)',
      email: 'zayed.doctor@evalyzer.com',
      passwordHash,
      role: 'PHARMACIST',
      region: 'GIZA',
      pharmacyId: gizaBooth.id,
      phone: '+20 101 222 3366',
      lastLoginAt: now,
    },
  });

  // Active Pharmacy Kiosks (Created by each Pharmacy's Doctor!)
  await prisma.pharmacyKiosk.create({
    data: {
      pharmacyId: cairoBooth.id,
      createdByUserId: maadiDoctor.id,
      name: 'كشك استشارات البشرة الرئيسي — فرع المعادي',
      kioskCode: 'EVA-CAI-01',
      deviceLabel: 'شاشة المدخل الرئيسي #1',
      isActive: true,
    },
  });

  await prisma.pharmacyKiosk.create({
    data: {
      pharmacyId: alexBooth.id,
      createdByUserId: alexDoctor.id,
      name: 'كشك استشارات البشرة — فرع سموحة',
      kioskCode: 'EVA-ALX-01',
      deviceLabel: 'شاشة قسم التجميل #1',
      isActive: true,
    },
  });

  await prisma.pharmacyKiosk.create({
    data: {
      pharmacyId: gizaBooth.id,
      createdByUserId: zayedDoctor.id,
      name: 'كشك استشارات البشرة — فرع الشيخ زايد',
      kioskCode: 'EVA-GIZ-01',
      deviceLabel: 'شاشة العناية الشخصية #1',
      isActive: true,
    },
  });

  await prisma.user.create({
    data: {
      name: 'Nourhan Adel (Eva Data Scientist)',
      email: 'datateam@evalyzer.com',
      passwordHash,
      role: 'DATA_TEAM',
      region: 'CAIRO',
      phone: '+20 102 333 4455',
      lastLoginAt: now,
    },
  });

  const saraConsumer = await prisma.user.create({
    data: {
      name: 'Sara El-Masry',
      email: 'sara@evalyzer.com',
      passwordHash,
      role: 'CONSUMER',
      gender: 'female',
      ageGroup: '18-29',
      region: 'CAIRO',
      phone: '01095556677',
      address: 'Degla, Maadi, Cairo',
      lastLoginAt: now,
    },
  });

  // 6. Beauty Content Articles
  await prisma.beautyArticle.createMany({
    data: [
      {
        title: 'Why Layering Hyaluronic Acid on Damp Skin Triples Hydration',
        titleAr: 'لماذا وضع حمض الهيالورونيك على بشرة منداة يضاعف الترطيب ٣ مرات؟',
        category: 'SKINCARE',
        contentType: 'ARTICLE',
        summary: 'Learn the humectant sandwich technique recommended by cosmetic chemists for Egypt’s dry afternoons.',
        summaryAr: 'تعرفي على الطريقة العلمية لتطبيق سيروم الهيالورونيك متبوعاً بالسيراميد لحبس الرطوبة.',
        bodyHtml: '<p>Apply 3 drops of Hyaluronic Acid 1.5% onto misted skin, then seal within 60 seconds using Ceramide Barrier Cream.</p>',
        isPublished: true,
      },
      {
        title: 'Two-Finger Rule: Mastering Daily SPF 50+ Application',
        titleAr: 'قاعدة الإصبعين: الطريقة الصحيحة لتطبيق واقي الشمس يومياً',
        category: 'SKINCARE',
        contentType: 'TIP',
        summary: 'Most people apply less than half the SPF needed for full UVA/UVB protection.',
        summaryAr: 'أغلب المستخدمين يضعون نصف الكمية المطلوبة فقط من واقي الشمس — إليكِ المعيار الدقيق.',
        bodyHtml: '<p>Dispense two full strips across index and middle fingers to cover face, ears, and neck evenly.</p>',
        isPublished: true,
      },
      {
        title: 'Scalp Care Is the New Skincare: Combating Seasonal Hair Fall',
        titleAr: 'العناية بفروة الرأس سر وقف التساقط الموسمي للشعر',
        category: 'HAIRCARE',
        contentType: 'ARTICLE',
        summary: 'Combining sulfate-free cleansing with Rosemary & Aloe Vera scalp ampoules.',
        summaryAr: 'كيف تجمعين بين الشامبو الخالي من السلفات وأمبولات الصبار والروزماري لتقوية الجذور.',
        bodyHtml: '<p>Consistent 2-minute scalp massage stimulates micro-circulation and improves follicle nutrition.</p>',
        isPublished: true,
      },
    ],
  });

  // 7. AI Model Configurations
  await prisma.aiModelConfig.createMany({
    data: [
      {
        key: 'NLP_VOICE',
        name: 'Julia Conversational Arabic Voice Engine (Gemini Live)',
        version: 'v2.5-flash-native-audio',
        provider: 'Google Gemini Multimodal Live',
        status: 'ACTIVE',
        accuracyScore: 96.4,
      },
      {
        key: 'RECOMMENDATION_ENGINE',
        name: 'Evalyzer Deterministic + Weighted Clinical Matcher',
        version: 'v2.0.0-rules+weather',
        provider: 'Evalyzer Core Engine (REQ-005..008)',
        status: 'ACTIVE',
        accuracyScore: 95.1,
      },
      {
        key: 'COMPUTER_VISION',
        name: 'Educational Facial Zone Awareness Analyzer',
        version: 'v2.1-transient-privacy',
        provider: 'Multimodal Vision (Zero-Storage NFR-05)',
        status: 'ACTIVE',
        accuracyScore: 92.8,
      },
    ],
  });

  // 8. Regional Settings for Egypt Governorates
  const demandDefaults: Record<string, number> = {
    CAIRO: 94, GIZA: 88, ALEXANDRIA: 85, DAKAHLIA: 74, SHARKIA: 70,
    GHARBIA: 68, RED_SEA: 79, ASSIUT: 62, LUXOR: 66, ASWAN: 64,
  };
  for (const reg of EGYPT_REGIONS) {
    await prisma.regionalSetting.create({
      data: {
        region: reg.code,
        nameEn: reg.nameEn,
        nameAr: reg.nameAr,
        language: 'ar-EG',
        currency: 'EGP',
        isProductAvailable: true,
        localPromoBanner: `Free In-Booth Skin & Hair Consultation in ${reg.nameEn}`,
        demandIndex: demandDefaults[reg.code] ?? 70,
      },
    });
  }

  // 9. Historical Anonymized Consultations, Orders, Progress & Feedback for Rich Analytics
  const sampleProfiles = [
    { region: 'CAIRO', skinType: 'OILY', skinConcerns: ['ACNE', 'PORES'], hairType: 'WAVY', hairConcerns: ['HAIR_FALL'], ageGroup: '18-29', pharmacyId: cairoBooth.id },
    { region: 'CAIRO', skinType: 'COMBINATION', skinConcerns: ['DARK_SPOTS', 'PORES'], hairType: 'CURLY', hairConcerns: ['FRIZZ'], ageGroup: '18-29', pharmacyId: cairoBooth.id },
    { region: 'GIZA', skinType: 'DRY', skinConcerns: ['DRYNESS', 'FINE_LINES'], hairType: 'STRAIGHT', hairConcerns: ['SPLIT_ENDS'], ageGroup: '30-44', pharmacyId: gizaBooth.id },
    { region: 'ALEXANDRIA', skinType: 'COMBINATION', skinConcerns: ['DARK_CIRCLES'], hairType: 'CURLY', hairConcerns: ['FRIZZ', 'DULL_HAIR'], ageGroup: '18-29', pharmacyId: alexBooth.id },
    { region: 'RED_SEA', skinType: 'NORMAL', skinConcerns: ['DARK_SPOTS', 'DRYNESS'], hairType: 'WAVY', hairConcerns: ['FRIZZ'], ageGroup: '30-44', pharmacyId: null },
    { region: 'DAKAHLIA', skinType: 'OILY', skinConcerns: ['ACNE'], hairType: 'WAVY', hairConcerns: ['HAIR_FALL'], ageGroup: '18-29', pharmacyId: null },
  ];

  for (let i = 0; i < sampleProfiles.length; i++) {
    const sp = sampleProfiles[i];
    const prof = await prisma.skinProfile.create({
      data: {
        userId: i === 0 ? saraConsumer.id : null,
        gender: 'female',
        ageGroup: sp.ageGroup,
        region: sp.region,
        skinType: sp.skinType,
        skinConcerns: JSON.stringify(sp.skinConcerns),
        isSensitive: i === 2,
        hairType: sp.hairType,
        hairConcerns: JSON.stringify(sp.hairConcerns),
        goals: JSON.stringify(['HYDRATION', 'BRIGHTENING']),
        source: sp.pharmacyId ? 'BOOTH_QR' : 'PWA',
        pharmacyId: sp.pharmacyId,
      },
    });

    const p1 = createdProducts[i % createdProducts.length];
    const p2 = createdProducts[(i + 3) % createdProducts.length];
    const p3 = createdProducts[9]; // Sunscreen

    const routine = await prisma.routine.create({
      data: {
        userId: i === 0 ? saraConsumer.id : null,
        skinProfileId: prof.id,
        pharmacyId: sp.pharmacyId,
        name: `${sp.skinType} Balanced Regimen`,
        summary: 'Personalized Eva Cosmetics AM/PM Skincare & Haircare Routine',
        isSaved: i === 0,
        items: {
          create: [
            {
              domain: 'SKINCARE',
              timeOfDay: 'AM',
              stepOrder: 1,
              stepTitle: 'Morning Cleanse',
              stepTitleAr: 'تنظيف صباحي',
              productId: p1.id,
              dosage: '1 pump',
              instructions: 'Massage gently for 45s',
              instructionsAr: 'يدلك بلطف لمدة ٤٥ ثانية',
              reason: `Recommended for ${sp.skinType.toLowerCase()} skin balance.`,
              reasonAr: 'مُرشح لموازنة البشرة بلطف.',
            },
            {
              domain: 'SKINCARE',
              timeOfDay: 'AM',
              stepOrder: 2,
              stepTitle: 'Active Serum',
              stepTitleAr: 'سيروم مركز',
              productId: p2.id,
              dosage: '3 drops',
              instructions: 'Pat onto damp skin',
              instructionsAr: 'يربت على بشرة منداة',
              reason: 'Targets primary skin concerns with high-efficacy actives.',
              reasonAr: 'يستهدف مشاكل البشرة الأساسية بفعالية.',
            },
            {
              domain: 'SKINCARE',
              timeOfDay: 'AM',
              stepOrder: 3,
              stepTitle: 'Daily UV Protection',
              stepTitleAr: 'حماية يومية من الشمس',
              productId: p3.id,
              dosage: 'Two fingers',
              instructions: 'Apply 15 mins before sun',
              instructionsAr: 'يوضع قبل الشمس بـ ١٥ دقيقة',
              reason: 'Essential SPF 50+ protection against Egypt UV index.',
              reasonAr: 'حماية أساسية SPF 50+ من أشعة الشمس.',
            },
          ],
        },
      },
    });

    await prisma.order.create({
      data: {
        orderNumber: `EVA-SEED-100${i}`,
        userId: i === 0 ? saraConsumer.id : null,
        pharmacyId: sp.pharmacyId,
        channel: sp.pharmacyId ? 'IN_STORE' : 'ONLINE',
        status: 'COMPLETED',
        totalEgp: Number((p1.priceEgp + p2.priceEgp + p3.priceEgp).toFixed(2)),
        region: sp.region,
        items: {
          create: [
            { productId: p1.id, quantity: 1, unitPriceEgp: p1.priceEgp },
            { productId: p2.id, quantity: 1, unitPriceEgp: p2.priceEgp },
            { productId: p3.id, quantity: 1, unitPriceEgp: p3.priceEgp },
          ],
        },
        payments: {
          create: {
            provider: sp.pharmacyId ? 'CASH_IN_STORE' : 'MOCK',
            method: sp.pharmacyId ? 'CASH' : 'CARD',
            transactionRef: `SEED-TX-${i}`,
            amountEgp: Number((p1.priceEgp + p2.priceEgp + p3.priceEgp).toFixed(2)),
            status: 'SUCCESS',
          },
        },
      },
    });

    if (i === 0) {
      await prisma.progressEntry.createMany({
        data: [
          { userId: saraConsumer.id, routineId: routine.id, weekNumber: 1, hydrationScore: 68, clarityScore: 64, comfortScore: 72, hairHealthScore: 70, notes: 'Skin feels calmer after switching to Niacinamide cleanser.' },
          { userId: saraConsumer.id, routineId: routine.id, weekNumber: 3, hydrationScore: 81, clarityScore: 78, comfortScore: 85, hairHealthScore: 80, notes: 'Noticeably less T-zone shine and smoother texture!' },
          { userId: saraConsumer.id, routineId: routine.id, weekNumber: 6, hydrationScore: 90, clarityScore: 88, comfortScore: 92, hairHealthScore: 87, notes: 'Glowing even tone and reduced hair fall.' },
        ],
      });
    }
  }

  await prisma.feedback.createMany({
    data: [
      { userId: saraConsumer.id, rating: 5, sentiment: 'POSITIVE', comment: 'Julia voice consultation in Egyptian Arabic was super natural and the Hyaluronic serum gave instant hydration & glow!', extractedKeywords: JSON.stringify(['hydration', 'glow', 'gentle']), region: 'CAIRO' },
      { rating: 5, sentiment: 'POSITIVE', comment: 'ترطيب ممتاز وسريع الامتصاص وواقي الشمس خفيف جداً بدون أثر أبيض', extractedKeywords: JSON.stringify(['ترطيب', 'سريع الامتصاص', 'شمس']), region: 'ALEXANDRIA' },
      { rating: 4, sentiment: 'POSITIVE', comment: 'Aloe Eva ampoules helped reduce hair fall within 4 weeks.', extractedKeywords: JSON.stringify(['hair fall', 'تساقط']), region: 'GIZA' },
      { rating: 3, sentiment: 'NEUTRAL', comment: 'Great routine, hoping for bigger family-size sunscreen bottle.', extractedKeywords: JSON.stringify(['sunscreen']), region: 'CAIRO' },
    ],
  });

  await prisma.auditLog.create({
    data: {
      adminId: adminUser.id,
      adminEmail: adminUser.email,
      action: 'SYSTEM_SEED_INITIALIZED',
      entityType: 'System',
      details: 'Initialized Evalyzer v2.0 catalog, pharmacies, AI models, and RBAC accounts.',
      ipAddress: '127.0.0.1',
    },
  });

  console.log('✅ Seed complete! Demo accounts (password: Password123!):');
  console.log('   • Admin:      admin@evalyzer.com');
  console.log('   • Pharmacist: pharmacist@evalyzer.com');
  console.log('   • Data Team:  datateam@evalyzer.com');
  console.log('   • Consumer:   sara@evalyzer.com');
}

main()
  .catch((e) => {
    console.error('Seed error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
