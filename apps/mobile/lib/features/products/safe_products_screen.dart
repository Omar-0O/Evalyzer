import 'dart:math' as math;

import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../core/l10n/app_locale.dart';
import '../../core/location/location_service.dart';
import '../../core/network/dio_client.dart';
import '../../core/theme/app_theme.dart';
import '../../core/widgets/glass_widgets.dart';
import '../cart/cart_provider.dart';
import '../cart/cart_sheet.dart';
import 'safe_products_provider.dart';

Future<void> openGoogleMaps(double lat, double lng) async {
  final uri = Uri.parse('https://www.google.com/maps/search/?api=1&query=$lat,$lng');
  await launchUrl(uri, mode: LaunchMode.externalApplication);
}

Future<void> callPharmacyPhone(String phone) async {
  final cleaned = phone.replaceAll(RegExp(r'\s+'), '');
  final uri = Uri.parse('tel:$cleaned');
  await launchUrl(uri);
}

void showNearbyPharmaciesSheet(BuildContext context, SafeProductItem prod, bool isAr) {
  final tokens = EvalyzerTokens.of(context);
  showModalBottomSheet(
    context: context,
    isScrollControlled: true,
    backgroundColor: Colors.transparent,
    builder: (_) => DraggableScrollableSheet(
      initialChildSize: 0.64,
      maxChildSize: 0.90,
      minChildSize: 0.35,
      builder: (_, scrollCtrl) => GlassCard(
        fillColor: tokens.glassFillStrong,
        borderRadius: const BorderRadius.vertical(top: Radius.circular(30)),
        padding: const EdgeInsets.fromLTRB(20, 14, 20, 24),
        child: ListView(
          controller: scrollCtrl,
          children: [
            Center(
              child: Container(
                width: 42,
                height: 4,
                decoration: BoxDecoration(
                  color: tokens.ink.withValues(alpha: 0.18),
                  borderRadius: BorderRadius.circular(999),
                ),
              ),
            ),
            const SizedBox(height: 14),
            Text(
              isAr ? 'الصيدليات القريبة المتوفر بها المنتج' : 'Nearby Pharmacies in Stock',
              style: TextStyle(fontSize: 19, fontWeight: FontWeight.w800, color: tokens.ink),
            ),
            const SizedBox(height: 4),
            Text(
              isAr ? prod.nameAr : prod.name,
              style: TextStyle(fontSize: 13, color: tokens.brandAccent, fontWeight: FontWeight.w700),
            ),
            const SizedBox(height: 16),
            if (prod.availablePharmacies.isEmpty)
              Padding(
                padding: const EdgeInsets.symmetric(vertical: 28),
                child: Text(
                  isAr ? 'غير متوفر حالياً في فروع قريبة' : 'Currently unavailable in nearby branches',
                  textAlign: TextAlign.center,
                  style: TextStyle(color: tokens.inkMuted),
                ),
              )
            else
              for (int i = 0; i < prod.availablePharmacies.length; i++) ...[
                EvalyzerReveal(
                  index: i,
                  child: _PharmacyAvailabilityCard(pharmacy: prod.availablePharmacies[i], isAr: isAr),
                ),
                const SizedBox(height: 10),
              ],
          ],
        ),
      ),
    ),
  );
}

class _PharmacyAvailabilityCard extends StatelessWidget {
  final PharmacyStockLocation pharmacy;
  final bool isAr;
  const _PharmacyAvailabilityCard({required this.pharmacy, required this.isAr});

  @override
  Widget build(BuildContext context) {
    final tokens = EvalyzerTokens.of(context);
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: tokens.isNight ? tokens.studioFrame.withValues(alpha: 0.85) : Colors.white.withValues(alpha: 0.84),
        borderRadius: BorderRadius.circular(20),
        border: Border.all(color: tokens.hairline),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                decoration: BoxDecoration(
                  color: tokens.safeBg,
                  borderRadius: BorderRadius.circular(999),
                ),
                child: Text(
                  isAr ? 'متوفر (${pharmacy.stockQty} قطعة)' : 'In Stock (${pharmacy.stockQty})',
                  style: TextStyle(fontSize: 11, fontWeight: FontWeight.w700, color: tokens.safeFg),
                ),
              ),
              const SizedBox(width: 8),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                decoration: BoxDecoration(
                  color: tokens.highlightSoft,
                  borderRadius: BorderRadius.circular(999),
                ),
                child: Text(
                  isAr ? '${pharmacy.distanceKm} كم' : '${pharmacy.distanceKm} km',
                  style: TextStyle(fontSize: 11, fontWeight: FontWeight.w700, color: tokens.ink),
                ),
              ),
              const Spacer(),
              Text(
                '${pharmacy.localPriceEgp.toStringAsFixed(0)} EGP',
                style: TextStyle(fontSize: 14, fontWeight: FontWeight.w800, color: tokens.ink),
              ),
            ],
          ),
          const SizedBox(height: 8),
          Text(pharmacy.name, style: TextStyle(fontWeight: FontWeight.w700, fontSize: 14, color: tokens.ink)),
          const SizedBox(height: 2),
          Text(pharmacy.address, style: TextStyle(fontSize: 12, color: tokens.inkMuted)),
          const SizedBox(height: 10),
          Row(
            children: [
              Expanded(
                child: OutlinedButton.icon(
                  onPressed: () => openGoogleMaps(pharmacy.latitude, pharmacy.longitude),
                  icon: Icon(Icons.directions_outlined, size: 16, color: tokens.brandAccent),
                  label: Text(S.of(isAr).directions, style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w700)),
                ),
              ),
              const SizedBox(width: 8),
              Expanded(
                child: OutlinedButton.icon(
                  onPressed: () => callPharmacyPhone(pharmacy.phone),
                  icon: Icon(Icons.phone_outlined, size: 16, color: tokens.safeFg),
                  label: Text(S.of(isAr).callPharmacy, style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w700)),
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

class SafeProductsScreen extends ConsumerStatefulWidget {
  const SafeProductsScreen({super.key});

  @override
  ConsumerState<SafeProductsScreen> createState() => _SafeProductsScreenState();
}

class _SafeProductsScreenState extends ConsumerState<SafeProductsScreen>
    with SingleTickerProviderStateMixin {
  static const int _waveSlots = 6;
  static const Cubic _expoOut = Cubic(0.22, 1.0, 0.36, 1.0);

  final ScrollController _categoryScrollCtrl = ScrollController();
  final Map<String, GlobalKey> _chipKeys = {};
  double _categorySlideDir = 1.0;

  late final AnimationController _gridTransitionCtrl;
  late final CurvedAnimation _gridOpacityCurve;
  late final Animation<double> _gridOpacity;
  late final List<CurvedAnimation> _slotCurves;
  late final List<Animation<Offset>> _slotSlidesRight;
  late final List<Animation<Offset>> _slotSlidesLeft;

  @override
  void initState() {
    super.initState();
    _gridTransitionCtrl = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 480),
      value: 1.0,
    );
    _gridOpacityCurve = CurvedAnimation(
      parent: _gridTransitionCtrl,
      curve: const Interval(0.0, 0.65, curve: Curves.easeOutCubic),
    );
    _gridOpacity = Tween<double>(begin: 0.18, end: 1.0).animate(_gridOpacityCurve);

    _slotCurves = List<CurvedAnimation>.generate(_waveSlots, (slot) {
      final start = (slot * 0.06).clamp(0.0, 0.30);
      final end = (0.68 + slot * 0.064).clamp(0.68, 1.0);
      return CurvedAnimation(
        parent: _gridTransitionCtrl,
        curve: Interval(start, end, curve: _expoOut),
      );
    }, growable: false);

    _slotSlidesRight = List<Animation<Offset>>.generate(_waveSlots, (slot) {
      return Tween<Offset>(
        begin: const Offset(0.14, 0.045),
        end: Offset.zero,
      ).animate(_slotCurves[slot]);
    }, growable: false);

    _slotSlidesLeft = List<Animation<Offset>>.generate(_waveSlots, (slot) {
      return Tween<Offset>(
        begin: const Offset(-0.14, 0.045),
        end: Offset.zero,
      ).animate(_slotCurves[slot]);
    }, growable: false);
  }

  @override
  void dispose() {
    for (final c in _slotCurves) {
      c.dispose();
    }
    _gridOpacityCurve.dispose();
    _gridTransitionCtrl.dispose();
    _categoryScrollCtrl.dispose();
    super.dispose();
  }

  GlobalKey _chipKeyFor(String catKey) => _chipKeys.putIfAbsent(catKey, GlobalKey.new);

  void _selectCategory(String nextCategory, List<String> orderedKeys, String currentCategory) {
    if (currentCategory == nextCategory) return;
    HapticFeedback.selectionClick();
    final oldIdx = orderedKeys.indexOf(currentCategory);
    final newIdx = orderedKeys.indexOf(nextCategory);
    final dir = newIdx >= oldIdx ? 1.0 : -1.0;
    final disableMotion = MediaQuery.maybeDisableAnimationsOf(context) ?? false;

    setState(() => _categorySlideDir = dir);
    ref.read(catalogFilterProvider.notifier).setCategory(nextCategory);

    if (disableMotion) {
      _gridTransitionCtrl.value = 1.0;
    } else {
      _gridTransitionCtrl.forward(from: 0.0);
    }

    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted || !_categoryScrollCtrl.hasClients) return;
      final pos = _categoryScrollCtrl.position;
      if (pos.maxScrollExtent <= 0) return;
      final chipBox = _chipKeyFor(nextCategory).currentContext?.findRenderObject() as RenderBox?;
      final listBox = pos.context.storageContext.findRenderObject() as RenderBox?;
      if (chipBox == null || listBox == null || !chipBox.attached) return;

      final chipLeft = chipBox.localToGlobal(Offset.zero, ancestor: listBox).dx;
      final desiredDelta = (chipLeft + chipBox.size.width / 2) - (listBox.size.width / 2);
      final target = (pos.pixels + desiredDelta).clamp(0.0, pos.maxScrollExtent);
      if ((target - pos.pixels).abs() > 12.0) {
        _categoryScrollCtrl.animateTo(
          target,
          duration: const Duration(milliseconds: 280),
          curve: Curves.easeOutCubic,
        );
      }
    });
  }

  @override
  Widget build(BuildContext context) {
    final isAr = ref.watch(localeProvider).languageCode == 'ar';
    final filter = ref.watch(catalogFilterProvider);
    final safeAsync = ref.watch(safeProductsProvider);
    final wishlist = ref.watch(wishlistIdsProvider).valueOrNull ?? {};
    final coords = ref.watch(locationProvider).valueOrNull;
    final cartCount = ref.watch(cartProvider).fold<int>(0, (sum, c) => sum + c.quantity);
    final tokens = EvalyzerTokens.of(context);

    final cats = [
      ('', isAr ? 'الكل' : 'All'),
      ('SKINCARE', isAr ? 'العناية بالبشرة' : 'Skincare'),
      ('HAIRCARE', isAr ? 'العناية بالشعر' : 'Haircare'),
    ];
    final orderedKeys = cats.map((e) => e.$1).toList();
    final isRtl = Directionality.of(context) == TextDirection.rtl;
    final visualDir = isRtl ? -_categorySlideDir : _categorySlideDir;
    final activeSlotSlides = visualDir >= 0 ? _slotSlidesRight : _slotSlidesLeft;

    return CustomScrollView(
      slivers: [
        SliverPadding(
          padding: const EdgeInsets.fromLTRB(18, 14, 18, 120),
          sliver: SliverList(
            delegate: SliverChildListDelegate([
              // Header Row with Quick Theme Cycle + Bag
              Row(
                children: [
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          isAr ? 'منتجات آمنة لبشرتك' : 'Safe For Your Profile',
                          style: TextStyle(fontSize: 24, fontWeight: FontWeight.w800, color: tokens.ink),
                        ),
                        Text(
                          isAr
                              ? 'خالية تماماً من مسببات حساسيتك ومرتبطة بأقرب صيدلية'
                              : 'Allergen-excluded Eva care paired with nearby stock',
                          style: TextStyle(fontSize: 12.5, color: tokens.inkMuted),
                        ),
                      ],
                    ),
                  ),
                  GlassCard(
                    padding: const EdgeInsets.all(9),
                    borderRadius: BorderRadius.circular(999),
                    onTap: () => ref.read(themePrefsProvider.notifier).toggleQuickMoon(),
                    child: Icon(
                      tokens.isMoon && tokens.isNight ? Icons.wb_sunny_outlined : Icons.nightlight_round,
                      size: 18,
                      color: tokens.highlight,
                    ),
                  ),
                  const SizedBox(width: 8),
                  GlassCard(
                    padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                    borderRadius: BorderRadius.circular(999),
                    onTap: () => showCartCheckoutSheet(context),
                    child: Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Icon(Icons.shopping_bag_outlined, size: 18, color: tokens.ink),
                        const SizedBox(width: 6),
                        Text('$cartCount', style: TextStyle(fontWeight: FontWeight.w800, fontSize: 13, color: tokens.ink)),
                      ],
                    ),
                  ),
                ],
              ),

              const SizedBox(height: 14),

              // Search & Staggered Wave Category Chips
              GlassCard(
                padding: const EdgeInsets.all(12),
                child: Column(
                  children: [
                    TextField(
                      onChanged: (v) => ref.read(catalogFilterProvider.notifier).setSearch(v),
                      decoration: InputDecoration(
                        hintText: isAr ? 'ابحثي بالمنتج أو المادة الفعالة...' : 'Search formulations or ingredients...',
                        prefixIcon: const Icon(Icons.search, size: 20),
                        isDense: true,
                      ),
                    ),
                    const SizedBox(height: 10),
                    Row(
                      children: [
                        Expanded(
                          child: SingleChildScrollView(
                            controller: _categoryScrollCtrl,
                            scrollDirection: Axis.horizontal,
                            child: Row(
                              children: [
                                for (final cat in cats)
                                  Padding(
                                    key: _chipKeyFor(cat.$1),
                                    padding: const EdgeInsetsDirectional.only(end: 8),
                                    child: ChoiceChip(
                                      selected: filter.category == cat.$1,
                                      label: Text(cat.$2),
                                      selectedColor: tokens.navPillBg,
                                      backgroundColor: tokens.isNight
                                          ? tokens.studioFrame.withValues(alpha: 0.72)
                                          : Colors.white.withValues(alpha: 0.78),
                                      labelStyle: TextStyle(
                                        fontSize: 12,
                                        fontWeight: FontWeight.w700,
                                        color: filter.category == cat.$1 ? tokens.navPillFg : tokens.ink,
                                      ),
                                      onSelected: (_) => _selectCategory(cat.$1, orderedKeys, filter.category),
                                    ),
                                  ),
                              ],
                            ),
                          ),
                        ),
                        IconButton(
                          tooltip: isAr ? 'تحديث موقعي' : 'Refresh GPS',
                          onPressed: () => ref.read(locationProvider.notifier).requestAndRefresh(),
                          icon: Icon(
                            coords != null ? Icons.my_location : Icons.location_searching,
                            size: 19,
                            color: coords != null ? tokens.safeFg : tokens.brandAccent,
                          ),
                        ),
                      ],
                    ),
                  ],
                ),
              ),

              const SizedBox(height: 14),

              safeAsync.when(
                loading: () => const Padding(
                  padding: EdgeInsets.symmetric(vertical: 60),
                  child: Center(child: CircularProgressIndicator()),
                ),
                error: (err, _) => GlassCard(
                  child: Column(
                    children: [
                      Text(extractApiError(err, isAr: isAr), style: TextStyle(color: tokens.ink)),
                      const SizedBox(height: 10),
                      PrimaryPillButton(
                        label: isAr ? 'إعادة المحاولة' : 'Retry',
                        onPressed: () => ref.invalidate(safeProductsProvider),
                      ),
                    ],
                  ),
                ),
                data: (data) => Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    // Allergen Exclusion Guarantee Banner
                    GlassCard(
                      fillColor: tokens.safeBg.withValues(alpha: 0.88),
                      borderSide: BorderSide(color: tokens.safeFg.withValues(alpha: 0.28)),
                      padding: const EdgeInsets.all(14),
                      child: Row(
                        children: [
                          Icon(Icons.verified_user_outlined, color: tokens.safeFg, size: 22),
                          const SizedBox(width: 10),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  data.excludedCount > 0
                                      ? (isAr
                                          ? 'آمن تماماً لكِ · تم استبعاد ${data.excludedCount} منتجات تحتوي على مسببات حساسيتك'
                                          : 'Allergen-Checked · Excluded ${data.excludedCount} products matching your sensitivities')
                                      : (isAr
                                          ? 'جميع هذه المنتجات مطابقة لاحتياجات بشرتك وشعرك'
                                          : 'All shown formulations match your skin & hair profile'),
                                  style: TextStyle(fontSize: 12.5, fontWeight: FontWeight.w700, color: tokens.safeFg),
                                ),
                                if (data.excludedIngredientNames.isNotEmpty)
                                  Text(
                                    '${isAr ? 'المستبعد:' : 'Avoided:'} ${data.excludedIngredientNames.join('، ')}',
                                    maxLines: 2,
                                    overflow: TextOverflow.ellipsis,
                                    style: TextStyle(fontSize: 11, color: tokens.inkMuted),
                                  ),
                              ],
                            ),
                          ),
                          TextButton(
                            onPressed: () => context.go('/julia'),
                            child: Text(
                              isAr ? 'تحديث' : 'Edit',
                              style: TextStyle(color: tokens.brandAccent, fontWeight: FontWeight.w700, fontSize: 12),
                            ),
                          ),
                        ],
                      ),
                    ),

                    const SizedBox(height: 16),

                    if (data.products.isEmpty)
                      GlassCard(
                        child: Padding(
                          padding: const EdgeInsets.symmetric(vertical: 28),
                          child: Text(
                            isAr ? 'لا توجد منتجات مطابقة لبحثك حالياً' : 'No products match your search',
                            textAlign: TextAlign.center,
                            style: TextStyle(color: tokens.inkMuted),
                          ),
                        ),
                      )
                    else
                      // Single-layer GPU Staggered Wave Grid Transition
                      FadeTransition(
                        opacity: _gridOpacity,
                        child: Column(
                          children: [
                            for (int idx = 0; idx < data.products.length; idx++) ...[
                              RepaintBoundary(
                                child: SlideTransition(
                                  position: activeSlotSlides[math.min(idx, _waveSlots - 1)],
                                  child: _SafeProductCard(
                                    product: data.products[idx],
                                    isAr: isAr,
                                    liked: wishlist.contains(data.products[idx].id),
                                    onToggleWishlist: () async {
                                      try {
                                        await ref.read(dioProvider).post('/consumer/wishlist/${data.products[idx].id}');
                                        ref.invalidate(wishlistIdsProvider);
                                      } catch (_) {}
                                    },
                                    onAddToBag: () {
                                      final p = data.products[idx];
                                      ref.read(cartProvider.notifier).addItem(
                                            CartLine(
                                              productId: p.id,
                                              name: p.name,
                                              nameAr: p.nameAr,
                                              priceEgp: p.priceEgp,
                                              imageUrl: p.imageUrl,
                                            ),
                                          );
                                      ScaffoldMessenger.of(context).showSnackBar(
                                        SnackBar(
                                          behavior: SnackBarBehavior.floating,
                                          duration: const Duration(seconds: 2),
                                          content: Text(isAr ? 'أُضيف إلى السلة' : 'Added to bag'),
                                        ),
                                      );
                                    },
                                  ),
                                ),
                              ),
                              const SizedBox(height: 14),
                            ],
                          ],
                        ),
                      ),
                  ],
                ),
              ),
            ]),
          ),
        ),
      ],
    );
  }
}

class _SafeProductCard extends StatelessWidget {
  final SafeProductItem product;
  final bool isAr;
  final bool liked;
  final VoidCallback onToggleWishlist;
  final VoidCallback onAddToBag;

  const _SafeProductCard({
    required this.product,
    required this.isAr,
    required this.liked,
    required this.onToggleWishlist,
    required this.onAddToBag,
  });

  @override
  Widget build(BuildContext context) {
    final tokens = EvalyzerTokens.of(context);
    return GlassCard(
      padding: const EdgeInsets.all(14),
      onTap: () => context.push('/product/${product.id}'),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Stack(
                children: [
                  ProductStudioImage(imageUrl: product.imageUrl, width: 104, height: 112),
                  Positioned(
                    top: 6,
                    right: 6,
                    child: InkWell(
                      onTap: onToggleWishlist,
                      child: Container(
                        padding: const EdgeInsets.all(6),
                        decoration: BoxDecoration(
                          color: tokens.isNight
                              ? tokens.studioFrame.withValues(alpha: 0.92)
                              : Colors.white.withValues(alpha: 0.92),
                          shape: BoxShape.circle,
                        ),
                        child: Icon(
                          liked ? Icons.favorite : Icons.favorite_border,
                          size: 16,
                          color: liked ? tokens.alertFg : tokens.inkMuted,
                        ),
                      ),
                    ),
                  ),
                ],
              ),
              const SizedBox(width: 14),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Container(
                          padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                          decoration: BoxDecoration(
                            color: tokens.brandSoft,
                            borderRadius: BorderRadius.circular(999),
                          ),
                          child: Text(
                            product.subCategory,
                            style: TextStyle(fontSize: 10.5, fontWeight: FontWeight.w700, color: tokens.brandAccent),
                          ),
                        ),
                        const SizedBox(width: 6),
                        Text(
                          isAr ? 'ملاءمة ${product.matchScore}%' : '${product.matchScore}% Match',
                          style: TextStyle(fontSize: 11, fontWeight: FontWeight.w700, color: tokens.safeFg),
                        ),
                      ],
                    ),
                    const SizedBox(height: 6),
                    Text(
                      isAr ? product.nameAr : product.name,
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                      style: TextStyle(fontSize: 14.5, fontWeight: FontWeight.w800, height: 1.3, color: tokens.ink),
                    ),
                    const SizedBox(height: 4),
                    Text(
                      isAr ? product.descriptionAr : product.description,
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                      style: TextStyle(fontSize: 11.5, color: tokens.inkMuted),
                    ),
                    const SizedBox(height: 8),
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        Text(
                          '${product.priceEgp.toStringAsFixed(0)} EGP',
                          style: TextStyle(fontSize: 15, fontWeight: FontWeight.w800, color: tokens.ink),
                        ),
                        InkWell(
                          onTap: onAddToBag,
                          borderRadius: BorderRadius.circular(999),
                          child: Container(
                            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                            decoration: BoxDecoration(
                              color: tokens.navPillBg,
                              borderRadius: BorderRadius.circular(999),
                            ),
                            child: Row(
                              mainAxisSize: MainAxisSize.min,
                              children: [
                                Icon(Icons.add_shopping_cart, size: 14, color: tokens.highlight),
                                const SizedBox(width: 5),
                                Text(
                                  S.of(isAr).addToBag,
                                  style: TextStyle(color: tokens.navPillFg, fontSize: 11.5, fontWeight: FontWeight.w700),
                                ),
                              ],
                            ),
                          ),
                        ),
                      ],
                    ),
                  ],
                ),
              ),
            ],
          ),

          const SizedBox(height: 12),

          // Nearby Pharmacies In-Stock Pill
          InkWell(
            onTap: () => showNearbyPharmaciesSheet(context, product, isAr),
            borderRadius: BorderRadius.circular(14),
            child: Container(
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 9),
              decoration: BoxDecoration(
                color: tokens.isNight ? tokens.studioFrame.withValues(alpha: 0.72) : Colors.white.withValues(alpha: 0.74),
                borderRadius: BorderRadius.circular(14),
                border: Border.all(color: tokens.hairline),
              ),
              child: Row(
                children: [
                  Icon(Icons.storefront_outlined, size: 17, color: tokens.brandAccent),
                  const SizedBox(width: 8),
                  Expanded(
                    child: Text(
                      product.nearbyPharmaciesCount > 0
                          ? (isAr
                              ? 'متوفر في ${product.nearbyPharmaciesCount} صيدليات قريبة · أقربها ${product.nearestDistanceKm} كم'
                              : 'Available in ${product.nearbyPharmaciesCount} nearby pharmacies · ${product.nearestDistanceKm} km away')
                          : (isAr ? 'متاح للطلب أونلاين الآن' : 'Available for online delivery'),
                      style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700, color: tokens.ink),
                    ),
                  ),
                  Icon(Icons.keyboard_arrow_down_rounded, size: 18, color: tokens.inkMuted),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}
