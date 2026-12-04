class CodeLabel {
  final String code;
  final String labelEn;
  final String labelAr;
  final String? descEn;
  final String? descAr;

  const CodeLabel({
    required this.code,
    required this.labelEn,
    required this.labelAr,
    this.descEn,
    this.descAr,
  });
}

const kSkinTypes = [
  CodeLabel(code: 'OILY', labelEn: 'Oily', labelAr: 'دهنية', descEn: 'Visible shine & pores', descAr: 'لمعان ومسام واضحة'),
  CodeLabel(code: 'DRY', labelEn: 'Dry', labelAr: 'جافة', descEn: 'Needs rich moisture', descAr: 'بتحتاج ترطيب عميق'),
  CodeLabel(code: 'COMBINATION', labelEn: 'Combination', labelAr: 'مختلطة', descEn: 'Oily T-zone, calm cheeks', descAr: 'دهنية بالـ T-Zone'),
  CodeLabel(code: 'NORMAL', labelEn: 'Normal', labelAr: 'عادية', descEn: 'Balanced & comfortable', descAr: 'متوازنة ومريحة'),
];

const kSkinConcerns = [
  CodeLabel(code: 'ACNE', labelEn: 'Acne & Breakouts', labelAr: 'حبوب وبثور'),
  CodeLabel(code: 'DRYNESS', labelEn: 'Dehydration & Flakiness', labelAr: 'جفاف وقشور'),
  CodeLabel(code: 'DARK_SPOTS', labelEn: 'Dark Spots & Tone', labelAr: 'تصبغات وبقع داكنة'),
  CodeLabel(code: 'FINE_LINES', labelEn: 'Fine Lines', labelAr: 'خطوط دقيقة وتجاعيد'),
  CodeLabel(code: 'PORES', labelEn: 'Enlarged Pores', labelAr: 'مسام واسعة ولمعان'),
  CodeLabel(code: 'DARK_CIRCLES', labelEn: 'Dark Circles', labelAr: 'هالات وبهتان'),
  CodeLabel(code: 'REDNESS', labelEn: 'Redness & Sensitivity', labelAr: 'احمرار وتهيج'),
];

const kHairTypes = [
  CodeLabel(code: 'STRAIGHT', labelEn: 'Straight', labelAr: 'ناعم / مفرود'),
  CodeLabel(code: 'WAVY', labelEn: 'Wavy', labelAr: 'مموج'),
  CodeLabel(code: 'CURLY', labelEn: 'Curly', labelAr: 'كيرلي'),
  CodeLabel(code: 'COILY', labelEn: 'Coily', labelAr: 'كثيف التموج'),
];

const kHairConcerns = [
  CodeLabel(code: 'HAIR_FALL', labelEn: 'Hair Fall & Thinning', labelAr: 'تساقط الشعر وضعفه'),
  CodeLabel(code: 'FRIZZ', labelEn: 'Frizz & Dryness', labelAr: 'هيشان وجفاف'),
  CodeLabel(code: 'SPLIT_ENDS', labelEn: 'Split Ends', labelAr: 'تلف وتقصف الأطراف'),
  CodeLabel(code: 'DANDRUFF', labelEn: 'Scalp Flakes', labelAr: 'قشرة ودهون الفروة'),
  CodeLabel(code: 'DULL_HAIR', labelEn: 'Lack of Shine', labelAr: 'فقدان اللمعان'),
];

const kBeautyGoals = [
  CodeLabel(code: 'HYDRATION', labelEn: 'Deep Hydration', labelAr: 'ترطيب عميق ونضارة'),
  CodeLabel(code: 'ACNE_CONTROL', labelEn: 'Clear & Balanced Skin', labelAr: 'تنقية وتوازن الدهون'),
  CodeLabel(code: 'BRIGHTENING', labelEn: 'Even Tone & Radiance', labelAr: 'تفتيح وتوحيد اللون'),
  CodeLabel(code: 'ANTI_AGING', labelEn: 'Firmness & Youth Glow', labelAr: 'شد ومقاومة الخطوط'),
  CodeLabel(code: 'BARRIER_REPAIR', labelEn: 'Barrier Repair', labelAr: 'تهدئة وحماية الحاجز'),
  CodeLabel(code: 'HAIR_STRENGTH', labelEn: 'Root Strength', labelAr: 'تقوية الجذور ووقف التساقط'),
  CodeLabel(code: 'SMOOTH_SHINE', labelEn: 'Smooth & Frizz-Free', labelAr: 'نعومة وتحكم في الهيشان'),
];

const kEgyptRegions = [
  CodeLabel(code: 'CAIRO', labelEn: 'Cairo', labelAr: 'القاهرة'),
  CodeLabel(code: 'GIZA', labelEn: 'Giza', labelAr: 'الجيزة'),
  CodeLabel(code: 'ALEXANDRIA', labelEn: 'Alexandria', labelAr: 'الإسكندرية'),
  CodeLabel(code: 'DAKAHLIA', labelEn: 'Dakahlia', labelAr: 'الدقهلية'),
  CodeLabel(code: 'SHARKIA', labelEn: 'Sharkia', labelAr: 'الشرقية'),
  CodeLabel(code: 'GHARBIA', labelEn: 'Gharbia', labelAr: 'الغربية'),
  CodeLabel(code: 'RED_SEA', labelEn: 'Red Sea', labelAr: 'البحر الأحمر'),
  CodeLabel(code: 'ASSIUT', labelEn: 'Assiut', labelAr: 'أسيوط'),
  CodeLabel(code: 'LUXOR', labelEn: 'Luxor', labelAr: 'الأقصر'),
  CodeLabel(code: 'ASWAN', labelEn: 'Aswan', labelAr: 'أسوان'),
];
