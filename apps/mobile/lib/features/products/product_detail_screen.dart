import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter/material.dart';
import '../../core/l10n/app_locale.dart';
import '../../core/network/dio_client.dart';
import '../../core/theme/app_theme.dart';
import '../../core/widgets/glass_widgets.dart';
import '../auth/auth_provider.dart';
import '../cart/cart_provider.dart';
import 'safe_products_provider.dart';
import 'safe_products_screen.dart';

class ProductDetailScreen extends ConsumerStatefulWidget {
  final String productId;
  const ProductDetailScreen({super.key, required this.productId});

  @override
  ConsumerState<ProductDetailScreen> createState() => _ProductDetailScreenState();
}

class _ProductDetailScreenState extends ConsumerState<ProductDetailScreen> {
  final _commentCtrl = TextEditingController();
  int _rating = 5;
  bool _sendingReview = false;

  @override
  void dispose() {
    _commentCtrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final isAr = ref.watch(localeProvider).languageCode == 'ar';
    final detailAsync = ref.watch(productDetailProvider(widget.productId));
    final wishlist = ref.watch(wishlistIdsProvider).valueOrNull ?? {};
    final liked = wishlist.contains(widget.productId);

    return Scaffold(
      body: EditorialBackdrop(
        child: SafeArea(
          child: detailAsync.when(
            loading: () => const Center(child: CircularProgressIndicator()),
            error: (err, _) => Center(
              child: Padding(
                padding: const EdgeInsets.all(24),
                child: Text(extractApiError(err, isAr: isAr)),
              ),
            ),
            data: (data) {
              final prod = SafeProductItem.fromJson(data);
              final feedbacks = (data['feedbacks'] as List? ?? []).whereType<Map<String, dynamic>>().toList();
              final tokens = EvalyzerTokens.of(context);

              return Column(
                children: [
                  // Top Bar
                  Padding(
                    padding: const EdgeInsets.fromLTRB(16, 10, 16, 6),
                    child: Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        GlassCard(
                          padding: const EdgeInsets.all(10),
                          borderRadius: BorderRadius.circular(999),
                          onTap: () => Navigator.of(context).pop(),
                          child: const Icon(Icons.arrow_back_ios_new, size: 17),
                        ),
                        Text(prod.sku, style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700, color: tokens.inkMuted)),
                        GlassCard(
                          padding: const EdgeInsets.all(10),
                          borderRadius: BorderRadius.circular(999),
                          onTap: () async {
                            await ref.read(dioProvider).post('/consumer/wishlist/${prod.id}');
                            ref.invalidate(wishlistIdsProvider);
                          },
                          child: Icon(
                            liked ? Icons.favorite : Icons.favorite_border,
                            size: 18,
                            color: liked ? tokens.alertFg : tokens.ink,
                          ),
                        ),
                      ],
                    ),
                  ),

                  Expanded(
                    child: ListView(
                      padding: const EdgeInsets.fromLTRB(18, 8, 18, 28),
                      children: [
                        ProductStudioImage(imageUrl: prod.imageUrl, height: 220),
                        const SizedBox(height: 16),
                        Row(
                          children: [
                            Container(
                              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                              decoration: BoxDecoration(
                                color: tokens.brandSoft,
                                borderRadius: BorderRadius.circular(999),
                              ),
                              child: Text(
                                '${prod.category} · ${prod.subCategory}',
                                style: TextStyle(fontSize: 11, fontWeight: FontWeight.w700, color: tokens.brandAccent),
                              ),
                            ),
                            const Spacer(),
                            const Icon(Icons.star, size: 16, color: Colors.amber),
                            const SizedBox(width: 4),
                            Text('${prod.rating} (${prod.reviewCount})', style: TextStyle(fontSize: 12.5, fontWeight: FontWeight.w700, color: tokens.ink)),
                          ],
                        ),
                        const SizedBox(height: 10),
                        Text(
                          isAr ? prod.nameAr : prod.name,
                          style: TextStyle(fontSize: 22, fontWeight: FontWeight.w800, color: tokens.ink),
                        ),
                        const SizedBox(height: 6),
                        Text(
                          '${prod.priceEgp.toStringAsFixed(0)} EGP',
                          style: TextStyle(fontSize: 20, fontWeight: FontWeight.w800, color: tokens.brandAccent),
                        ),
                        const SizedBox(height: 12),
                        Text(
                          isAr ? prod.descriptionAr : prod.description,
                          style: TextStyle(fontSize: 14, color: tokens.inkMuted, height: 1.6),
                        ),

                        const SizedBox(height: 16),
                        GlassCard(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                isAr ? 'طريقة الاستخدام الموصى بها' : 'Recommended Usage',
                                style: TextStyle(fontWeight: FontWeight.w800, fontSize: 14, color: tokens.brandAccent),
                              ),
                              const SizedBox(height: 6),
                              Text(
                                isAr ? prod.howToUseAr : prod.howToUse,
                                style: TextStyle(fontSize: 13, height: 1.55, color: tokens.ink),
                              ),
                            ],
                          ),
                        ),

                        const SizedBox(height: 18),

                        // NEARBY PHARMACIES IN STOCK SECTION
                        Text(
                          isAr ? 'الصيدليات القريبة المتوفر بها المنتج (${prod.availablePharmacies.length})' : 'Nearby Pharmacies in Stock (${prod.availablePharmacies.length})',
                          style: TextStyle(fontSize: 18, fontWeight: FontWeight.w800, color: tokens.ink),
                        ),
                        const SizedBox(height: 10),
                        if (prod.availablePharmacies.isEmpty)
                          GlassCard(
                            child: Text(
                              isAr ? 'متاح حالياً عبر الطلب المباشر أونلاين' : 'Available via direct online delivery',
                              style: TextStyle(color: tokens.inkMuted),
                            ),
                          )
                        else
                          for (final ph in prod.availablePharmacies) ...[
                            GlassCard(
                              padding: const EdgeInsets.all(14),
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Row(
                                    children: [
                                      Container(
                                        padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 3),
                                        decoration: BoxDecoration(color: tokens.safeBg, borderRadius: BorderRadius.circular(999)),
                                        child: Text(
                                          isAr ? 'متوفر · ${ph.stockQty} قطعة' : 'In Stock · ${ph.stockQty}',
                                          style: TextStyle(fontSize: 11, fontWeight: FontWeight.w700, color: tokens.safeFg),
                                        ),
                                      ),
                                      const SizedBox(width: 8),
                                      Container(
                                        padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 3),
                                        decoration: BoxDecoration(color: tokens.highlightSoft, borderRadius: BorderRadius.circular(999)),
                                        child: Text(
                                          isAr ? '${ph.distanceKm} كم' : '${ph.distanceKm} km',
                                          style: TextStyle(fontSize: 11, fontWeight: FontWeight.w700, color: tokens.ink),
                                        ),
                                      ),
                                      const Spacer(),
                                      Text('${ph.localPriceEgp.toStringAsFixed(0)} EGP', style: TextStyle(fontWeight: FontWeight.w800, color: tokens.ink)),
                                    ],
                                  ),
                                  const SizedBox(height: 8),
                                  Text(ph.name, style: TextStyle(fontWeight: FontWeight.w700, fontSize: 14, color: tokens.ink)),
                                  Text(ph.address, style: TextStyle(fontSize: 12, color: tokens.inkMuted)),
                                  const SizedBox(height: 10),
                                  Row(
                                    children: [
                                      Expanded(
                                        child: OutlinedButton.icon(
                                          onPressed: () => openGoogleMaps(ph.latitude, ph.longitude),
                                          icon: Icon(Icons.directions_outlined, size: 16, color: tokens.brandAccent),
                                          label: Text(S.of(isAr).directions),
                                        ),
                                      ),
                                      const SizedBox(width: 8),
                                      Expanded(
                                        child: OutlinedButton.icon(
                                          onPressed: () => callPharmacyPhone(ph.phone),
                                          icon: Icon(Icons.phone_outlined, size: 16, color: tokens.safeFg),
                                          label: Text(S.of(isAr).callPharmacy),
                                        ),
                                      ),
                                    ],
                                  ),
                                ],
                              ),
                            ),
                            const SizedBox(height: 10),
                          ],

                        const SizedBox(height: 14),

                        // INGREDIENT TRANSPARENCY
                        Text(
                          isAr ? 'المكونات الفعالة والشفافية الدوائية' : 'Ingredient Transparency',
                          style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w800),
                        ),
                        const SizedBox(height: 10),
                        for (final ing in prod.ingredients) ...[
                          Container(
                            margin: const EdgeInsets.only(bottom: 8),
                            padding: const EdgeInsets.all(12),
                            decoration: BoxDecoration(
                              color: tokens.isNight ? tokens.studioFrame.withValues(alpha: 0.72) : Colors.white.withValues(alpha: 0.8),
                              borderRadius: BorderRadius.circular(16),
                              border: Border.all(color: tokens.hairline),
                            ),
                            child: Row(
                              children: [
                                Icon(
                                  ing.isKeyIngredient ? Icons.check_circle_outline : Icons.science_outlined,
                                  size: 18,
                                  color: ing.isCommonAllergen ? tokens.highlight : tokens.safeFg,
                                ),
                                const SizedBox(width: 10),
                                Expanded(
                                  child: Column(
                                    crossAxisAlignment: CrossAxisAlignment.start,
                                    children: [
                                      Text(isAr ? ing.nameAr : ing.name, style: TextStyle(fontWeight: FontWeight.w700, fontSize: 13, color: tokens.ink)),
                                      if (ing.functionDesc.isNotEmpty)
                                        Text(ing.functionDesc, style: TextStyle(fontSize: 11.5, color: tokens.inkMuted)),
                                    ],
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ],

                        const SizedBox(height: 14),

                        // REVIEWS + SUBMIT REVIEW
                        Text(
                          isAr ? 'آراء العملاء (${feedbacks.length})' : 'Customer Reviews (${feedbacks.length})',
                          style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w800),
                        ),
                        const SizedBox(height: 10),
                        for (final fb in feedbacks)
                          GlassCard(
                            padding: const EdgeInsets.all(12),
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text('★' * ((fb['rating'] as num?)?.toInt() ?? 5), style: const TextStyle(color: Colors.amber)),
                                const SizedBox(height: 4),
                                Text((fb['comment'] ?? '').toString(), style: const TextStyle(fontSize: 13)),
                              ],
                            ),
                          ),
                        const SizedBox(height: 12),
                        GlassCard(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.stretch,
                            children: [
                              Text(isAr ? 'أضيفي تقييمك' : 'Write a review', style: const TextStyle(fontWeight: FontWeight.w700)),
                              const SizedBox(height: 8),
                              Row(
                                children: [1, 2, 3, 4, 5]
                                    .map(
                                      (star) => IconButton(
                                        onPressed: () => setState(() => _rating = star),
                                        icon: Icon(
                                          star <= _rating ? Icons.star : Icons.star_border,
                                          color: Colors.amber,
                                        ),
                                      ),
                                    )
                                    .toList(),
                              ),
                              TextField(
                                controller: _commentCtrl,
                                maxLines: 2,
                                decoration: InputDecoration(
                                  hintText: isAr ? 'شاركي تجربتك مع التركيبة...' : 'How did this formula feel?',
                                ),
                              ),
                              const SizedBox(height: 10),
                              PrimaryPillButton(
                                loading: _sendingReview,
                                label: isAr ? 'إرسال التقييم' : 'Submit Review',
                                onPressed: () async {
                                  if (_commentCtrl.text.trim().isEmpty) return;
                                  setState(() => _sendingReview = true);
                                  try {
                                    await ref.read(dioProvider).post('/consumer/feedback', data: {
                                      'productId': prod.id,
                                      'rating': _rating,
                                      'comment': _commentCtrl.text.trim(),
                                      'region': ref.read(authProvider).user?.region ?? 'CAIRO',
                                    });
                                    _commentCtrl.clear();
                                    ref.invalidate(productDetailProvider(widget.productId));
                                  } finally {
                                    if (mounted) setState(() => _sendingReview = false);
                                  }
                                },
                              ),
                            ],
                          ),
                        ),
                      ],
                    ),
                  ),

                  // Bottom Frosted Add to Bag Bar
                  GlassCard(
                    fillColor: tokens.glassFillStrong,
                    borderRadius: const BorderRadius.vertical(top: Radius.circular(24)),
                    padding: const EdgeInsets.fromLTRB(18, 12, 18, 16),
                    child: Row(
                      children: [
                        Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            Text(isAr ? 'السعر' : 'Price', style: TextStyle(fontSize: 11, color: tokens.inkMuted)),
                            Text('${prod.priceEgp.toStringAsFixed(0)} EGP', style: TextStyle(fontSize: 18, fontWeight: FontWeight.w800, color: tokens.ink)),
                          ],
                        ),
                        const Spacer(),
                        PrimaryPillButton(
                          icon: Icons.shopping_bag_outlined,
                          label: S.of(isAr).addToBag,
                          onPressed: () {
                            ref.read(cartProvider.notifier).addItem(
                                  CartLine(
                                    productId: prod.id,
                                    name: prod.name,
                                    nameAr: prod.nameAr,
                                    priceEgp: prod.priceEgp,
                                    imageUrl: prod.imageUrl,
                                  ),
                                );
                            ScaffoldMessenger.of(context).showSnackBar(
                              SnackBar(
                                behavior: SnackBarBehavior.floating,
                                content: Text(isAr ? 'أُضيف إلى السلة' : 'Added to bag'),
                              ),
                            );
                          },
                        ),
                      ],
                    ),
                  ),
                ],
              );
            },
          ),
        ),
      ),
    );
  }
}
