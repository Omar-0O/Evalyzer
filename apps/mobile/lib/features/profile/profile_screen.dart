import 'package:fl_chart/fl_chart.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:flutter/material.dart';

import '../../core/l10n/app_locale.dart';
import '../../core/network/dio_client.dart';
import '../../core/theme/app_theme.dart';
import '../../core/widgets/glass_widgets.dart';
import '../auth/auth_provider.dart';
import '../cart/cart_provider.dart';
import '../cart/cart_sheet.dart';
import '../products/safe_products_provider.dart';

final _allIngredientsProvider = FutureProvider<List<AppIngredient>>((ref) async {
  final res = await ref.read(dioProvider).get('/catalog/ingredients');
  return (res.data as List)
      .whereType<Map<String, dynamic>>()
      .map(AppIngredient.fromJson)
      .toList()
    ..sort((a, b) {
      final sa = (a.isCommonAllergen ? 2 : 0) + (a.avoidForSensitive ? 1 : 0);
      final sb = (b.isCommonAllergen ? 2 : 0) + (b.avoidForSensitive ? 1 : 0);
      return sb.compareTo(sa);
    });
});

final _wishlistProductsProvider = FutureProvider<List<Map<String, dynamic>>>((ref) async {
  try {
    final res = await ref.read(dioProvider).get('/consumer/wishlist');
    return (res.data as List).whereType<Map<String, dynamic>>().toList();
  } catch (_) {
    return [];
  }
});

final _ordersProvider = FutureProvider<List<Map<String, dynamic>>>((ref) async {
  try {
    final res = await ref.read(dioProvider).get('/consumer/orders/my');
    return (res.data as List).whereType<Map<String, dynamic>>().toList();
  } catch (_) {
    return [];
  }
});

final _progressProvider = FutureProvider<List<Map<String, dynamic>>>((ref) async {
  try {
    final res = await ref.read(dioProvider).get('/consumer/progress');
    return (res.data as List).whereType<Map<String, dynamic>>().toList();
  } catch (_) {
    return [];
  }
});

class ProfileScreen extends ConsumerStatefulWidget {
  const ProfileScreen({super.key});

  @override
  ConsumerState<ProfileScreen> createState() => _ProfileScreenState();
}

class _ProfileScreenState extends ConsumerState<ProfileScreen> {
  final Set<String> _selectedAllergies = {};
  bool _allergiesSynced = false;
  bool _savingAllergies = false;

  @override
  Widget build(BuildContext context) {
    final isAr = ref.watch(localeProvider).languageCode == 'ar';
    final user = ref.watch(authProvider).user;
    final themePrefs = ref.watch(themePrefsProvider);
    final tokens = EvalyzerTokens.of(context);
    if (user == null) return const SizedBox.shrink();

    if (!_allergiesSynced) {
      _allergiesSynced = true;
      _selectedAllergies
        ..clear()
        ..addAll(user.allergies.map((a) => a.id));
    }

    final ingredientsAsync = ref.watch(_allIngredientsProvider);
    final wishlistAsync = ref.watch(_wishlistProductsProvider);
    final ordersAsync = ref.watch(_ordersProvider);
    final progressAsync = ref.watch(_progressProvider);
    final cartCount = ref.watch(cartProvider).fold<int>(0, (sum, c) => sum + c.quantity);

    return ListView(
      padding: const EdgeInsets.fromLTRB(18, 14, 18, 120),
      children: [
        // User Identity Glass Card
        GlassCard(
          child: Column(
            children: [
              Row(
                children: [
                  Image.asset('assets/images/ai-sphere.png', width: 46, height: 46),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(user.name, style: TextStyle(fontSize: 18, fontWeight: FontWeight.w800, color: tokens.ink)),
                        Text(
                          '${user.email}${user.phone != null ? ' · ${user.phone}' : ''}',
                          style: TextStyle(fontSize: 12, color: tokens.inkMuted),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 14),
              Row(
                children: [
                  Expanded(
                    child: OutlinedButton.icon(
                      onPressed: () => ref.read(localeProvider.notifier).toggle(),
                      icon: Icon(Icons.language, size: 16, color: tokens.brandAccent),
                      label: Text(isAr ? 'English' : 'العربية'),
                    ),
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    child: OutlinedButton.icon(
                      onPressed: () => showCartCheckoutSheet(context),
                      icon: Icon(Icons.shopping_bag_outlined, size: 16, color: tokens.ink),
                      label: Text('${isAr ? 'السلة' : 'Bag'} ($cartCount)'),
                    ),
                  ),
                  const SizedBox(width: 8),
                  IconButton(
                    tooltip: isAr ? 'تسجيل الخروج' : 'Logout',
                    style: IconButton.styleFrom(backgroundColor: tokens.alertBg),
                    onPressed: () => ref.read(authProvider.notifier).logout(),
                    icon: Icon(Icons.logout, size: 18, color: tokens.alertFg),
                  ),
                ],
              ),
            ],
          ),
        ),

        const SizedBox(height: 14),

        // LIVE SIGNATURE THEMES & ADAPTIVE NAVBAR CONTROLS
        GlassCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Icon(Icons.palette_outlined, size: 19, color: tokens.brandAccent),
                  const SizedBox(width: 8),
                  Text(
                    isAr ? 'المظهر والثيمات الحية' : 'Live Appearance & Themes',
                    style: TextStyle(fontSize: 16, fontWeight: FontWeight.w800, color: tokens.ink),
                  ),
                ],
              ),
              const SizedBox(height: 12),

              // Daylight / Night Mode Toggle
              Container(
                padding: const EdgeInsets.all(4),
                decoration: BoxDecoration(
                  color: tokens.studioFrame.withValues(alpha: 0.8),
                  borderRadius: BorderRadius.circular(999),
                ),
                child: Row(
                  children: [
                    for (final m in [
                      (EvalyzerSurfaceMode.daylight, Icons.wb_sunny_outlined, isAr ? 'نهاري' : 'Daylight'),
                      (EvalyzerSurfaceMode.nightShift, Icons.nightlight_round, isAr ? 'ليلي' : 'Night'),
                    ])
                      Expanded(
                        child: GestureDetector(
                          onTap: () {
                            HapticFeedback.selectionClick();
                            ref.read(themePrefsProvider.notifier).setMode(m.$1);
                          },
                          child: AnimatedContainer(
                            duration: const Duration(milliseconds: 180),
                            padding: const EdgeInsets.symmetric(vertical: 8),
                            decoration: BoxDecoration(
                              color: themePrefs.mode == m.$1 ? tokens.navPillBg : Colors.transparent,
                              borderRadius: BorderRadius.circular(999),
                            ),
                            child: Row(
                              mainAxisAlignment: MainAxisAlignment.center,
                              children: [
                                Icon(
                                  m.$2,
                                  size: 15,
                                  color: themePrefs.mode == m.$1 ? tokens.highlight : tokens.inkMuted,
                                ),
                                const SizedBox(width: 6),
                                Text(
                                  m.$3,
                                  style: TextStyle(
                                    fontSize: 12,
                                    fontWeight: FontWeight.w700,
                                    color: themePrefs.mode == m.$1 ? tokens.navPillFg : tokens.inkMuted,
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ),
                      ),
                  ],
                ),
              ),

              const SizedBox(height: 14),

              // 4 Signature Theme Presets with Custom Swatches
              GridView.count(
                shrinkWrap: true,
                physics: const NeverScrollableScrollPhysics(),
                crossAxisCount: 2,
                mainAxisSpacing: 8,
                crossAxisSpacing: 8,
                childAspectRatio: 2.8,
                children: EvalyzerThemePreset.values.map((preset) {
                  final active = themePrefs.preset == preset;
                  return EvalyzerPressable(
                    child: InkWell(
                      borderRadius: BorderRadius.circular(16),
                      onTap: () {
                        HapticFeedback.selectionClick();
                        ref.read(themePrefsProvider.notifier).setPreset(preset);
                      },
                      child: AnimatedContainer(
                        duration: const Duration(milliseconds: 180),
                        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
                        decoration: BoxDecoration(
                          color: active
                              ? tokens.brandSoft
                              : (tokens.isNight
                                  ? tokens.studioFrame.withValues(alpha: 0.6)
                                  : Colors.white.withValues(alpha: 0.68)),
                          borderRadius: BorderRadius.circular(16),
                          border: Border.all(
                            color: active ? tokens.brandAccent : tokens.hairline,
                            width: active ? 1.6 : 1.0,
                          ),
                        ),
                        child: Row(
                          children: [
                            EvalyzerThemeSwatch(preset: preset, size: 24),
                            const SizedBox(width: 8),
                            Expanded(
                              child: Text(
                                isAr ? preset.labelAr : preset.labelEn,
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                                style: TextStyle(
                                  fontSize: 12,
                                  fontWeight: active ? FontWeight.w800 : FontWeight.w600,
                                  color: tokens.ink,
                                ),
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                  );
                }).toList(),
              ),

              const SizedBox(height: 14),
              Text(
                isAr ? 'سلوك شريط التنقل السفلي' : 'Floating NavBar Behavior',
                style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700, color: tokens.inkMuted),
              ),
              const SizedBox(height: 8),
              Wrap(
                spacing: 8,
                runSpacing: 6,
                children: [
                  for (final b in [
                    (EvalyzerNavBarBehavior.adaptive, isAr ? 'تلقائي مع التمرير' : 'Hide on scroll'),
                    (EvalyzerNavBarBehavior.expanded, isAr ? 'موسّع دائماً' : 'Always show'),
                    (EvalyzerNavBarBehavior.compact, isAr ? 'أيقونات فقط' : 'Icons only'),
                  ])
                    ChoiceChip(
                      selected: themePrefs.navBehavior == b.$1,
                      label: Text(b.$2),
                      selectedColor: tokens.navPillBg,
                      labelStyle: TextStyle(
                        fontSize: 11.5,
                        fontWeight: FontWeight.w700,
                        color: themePrefs.navBehavior == b.$1 ? tokens.navPillFg : tokens.ink,
                      ),
                      onSelected: (_) {
                        HapticFeedback.selectionClick();
                        ref.read(themePrefsProvider.notifier).setNavBehavior(b.$1);
                      },
                    ),
                ],
              ),
            ],
          ),
        ),

        const SizedBox(height: 14),

        // Allergies Manager (All 16 ingredients)
        GlassCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          isAr ? 'المكونات المستبعدة من قائمتي' : 'Ingredients to Avoid',
                          style: TextStyle(fontSize: 16, fontWeight: FontWeight.w800, color: tokens.ink),
                        ),
                        Text(
                          isAr
                              ? 'أي تعديل هنا يحدّث قائمة المنتجات الآمنة فوراً'
                              : 'Saving updates your allergen-safe product list immediately',
                          style: TextStyle(fontSize: 11.5, color: tokens.inkMuted),
                        ),
                      ],
                    ),
                  ),
                  PrimaryPillButton(
                    height: 36,
                    loading: _savingAllergies,
                    label: isAr ? 'حفظ' : 'Save',
                    onPressed: () async {
                      setState(() => _savingAllergies = true);
                      try {
                        await ref.read(authProvider.notifier).updateAllergies(_selectedAllergies.toList());
                        ref.invalidate(safeProductsProvider);
                        if (!context.mounted) return;
                        ScaffoldMessenger.of(context).showSnackBar(
                          SnackBar(content: Text(isAr ? 'تم تحديث الحساسيات وقائمة المنتجات' : 'Updated allergies & catalog')),
                        );
                      } finally {
                        if (mounted) setState(() => _savingAllergies = false);
                      }
                    },
                  ),
                ],
              ),
              const SizedBox(height: 12),
              ingredientsAsync.when(
                loading: () => const Center(child: CircularProgressIndicator()),
                error: (e, _) => Text(extractApiError(e, isAr: isAr)),
                data: (list) => Wrap(
                  spacing: 7,
                  runSpacing: 7,
                  children: list.map((ing) {
                    final active = _selectedAllergies.contains(ing.id);
                    return FilterChip(
                      selected: active,
                      label: Text(isAr ? ing.nameAr : ing.name),
                      selectedColor: tokens.alertFg,
                      checkmarkColor: tokens.isNight ? Colors.black : Colors.white,
                      backgroundColor: ing.isCommonAllergen
                          ? tokens.highlightSoft
                          : (tokens.isNight ? tokens.studioFrame : Colors.white.withValues(alpha: 0.78)),
                      labelStyle: TextStyle(
                        fontSize: 11.5,
                        fontWeight: FontWeight.w600,
                        color: active ? (tokens.isNight ? Colors.black : Colors.white) : tokens.ink,
                      ),
                      onSelected: (v) {
                        setState(() {
                          if (v) {
                            _selectedAllergies.add(ing.id);
                          } else {
                            _selectedAllergies.remove(ing.id);
                          }
                        });
                      },
                    );
                  }).toList(),
                ),
              ),
            ],
          ),
        ),

        const SizedBox(height: 14),

        // Wishlist Section
        GlassCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                isAr ? 'المفضلة المحفوظة' : 'Saved Wishlist',
                style: TextStyle(fontSize: 16, fontWeight: FontWeight.w800, color: tokens.ink),
              ),
              const SizedBox(height: 10),
              wishlistAsync.when(
                loading: () => const CircularProgressIndicator(),
                error: (_, _) => const SizedBox.shrink(),
                data: (items) {
                  if (items.isEmpty) {
                    return Text(
                      isAr ? 'لا توجد منتجات محفوظة في المفضلة بعد' : 'No wishlist items yet',
                      style: TextStyle(fontSize: 12, color: tokens.inkMuted),
                    );
                  }
                  return Column(
                    children: items
                        .map(
                          (p) => ListTile(
                            contentPadding: EdgeInsets.zero,
                            leading: ProductStudioImage(imageUrl: p['imageUrl']?.toString(), width: 48, height: 48),
                            title: Text(
                              (isAr ? p['nameAr'] : p['name'])?.toString() ?? '',
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: TextStyle(fontWeight: FontWeight.w700, fontSize: 13, color: tokens.ink),
                            ),
                            subtitle: Text('${p['priceEgp']} EGP', style: TextStyle(fontSize: 12, color: tokens.inkMuted)),
                            onTap: () => context.push('/product/${p['id']}'),
                            trailing: IconButton(
                              icon: Icon(Icons.delete_outline, color: tokens.alertFg),
                              onPressed: () async {
                                await ref.read(dioProvider).post('/consumer/wishlist/${p['id']}');
                                ref.invalidate(_wishlistProductsProvider);
                                ref.invalidate(wishlistIdsProvider);
                              },
                            ),
                          ),
                        )
                        .toList(),
                  );
                },
              ),
            ],
          ),
        ),

        const SizedBox(height: 14),

        // Progress Chart
        GlassCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                isAr ? 'متابعة تحسن البشرة والشعر' : 'Weekly Progress Tracker',
                style: TextStyle(fontSize: 16, fontWeight: FontWeight.w800, color: tokens.ink),
              ),
              const SizedBox(height: 12),
              progressAsync.when(
                loading: () => const Center(child: CircularProgressIndicator()),
                error: (_, _) => const SizedBox.shrink(),
                data: (entries) {
                  if (entries.isEmpty) {
                    return Text(
                      isAr ? 'سجّلي تقدمك الأسبوعي لمتابعة نتائج روتينك' : 'Log weekly check-ins to chart your skin progress',
                      style: TextStyle(fontSize: 12, color: tokens.inkMuted),
                    );
                  }
                  return SizedBox(
                    height: 160,
                    child: LineChart(
                      LineChartData(
                        gridData: const FlGridData(show: true),
                        titlesData: const FlTitlesData(show: false),
                        borderData: FlBorderData(show: false),
                        lineBarsData: [
                          LineChartBarData(
                            isCurved: true,
                            color: tokens.brandAccent,
                            barWidth: 3,
                            spots: [
                              for (var i = 0; i < entries.length; i++)
                                FlSpot(i.toDouble(), (entries[i]['hydrationScore'] as num?)?.toDouble() ?? 75),
                            ],
                          ),
                          LineChartBarData(
                            isCurved: true,
                            color: tokens.safeFg,
                            barWidth: 2.5,
                            spots: [
                              for (var i = 0; i < entries.length; i++)
                                FlSpot(i.toDouble(), (entries[i]['clarityScore'] as num?)?.toDouble() ?? 75),
                            ],
                          ),
                        ],
                      ),
                    ),
                  );
                },
              ),
            ],
          ),
        ),

        const SizedBox(height: 14),

        // My Orders
        GlassCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                isAr ? 'طلباتي' : 'My Orders',
                style: TextStyle(fontSize: 16, fontWeight: FontWeight.w800, color: tokens.ink),
              ),
              const SizedBox(height: 10),
              ordersAsync.when(
                loading: () => const CircularProgressIndicator(),
                error: (_, _) => const SizedBox.shrink(),
                data: (orders) {
                  if (orders.isEmpty) {
                    return Text(
                      isAr ? 'لا توجد طلبات حتى الآن' : 'No orders yet',
                      style: TextStyle(fontSize: 12, color: tokens.inkMuted),
                    );
                  }
                  return Column(
                    children: orders.map((o) {
                      final ship = (o['shippingStatus'] ?? o['status'] ?? 'PENDING').toString();
                      final canCancel = ship == 'PENDING' || ship == 'PROCESSING';
                      return Container(
                        margin: const EdgeInsets.only(bottom: 10),
                        padding: const EdgeInsets.all(12),
                        decoration: BoxDecoration(
                          color: tokens.isNight ? tokens.studioFrame.withValues(alpha: 0.72) : Colors.white.withValues(alpha: 0.78),
                          borderRadius: BorderRadius.circular(16),
                          border: Border.all(color: tokens.hairline),
                        ),
                        child: Row(
                          children: [
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text((o['orderNumber'] ?? '').toString(), style: TextStyle(fontWeight: FontWeight.w800, color: tokens.ink)),
                                  Text('$ship · ${o['totalEgp']} EGP', style: TextStyle(fontSize: 12, color: tokens.inkMuted)),
                                ],
                              ),
                            ),
                            if (canCancel)
                              TextButton(
                                onPressed: () async {
                                  await ref.read(dioProvider).post('/consumer/orders/${o['id']}/cancel');
                                  ref.invalidate(_ordersProvider);
                                },
                                child: Text(
                                  isAr ? 'إلغاء' : 'Cancel',
                                  style: TextStyle(color: tokens.alertFg, fontWeight: FontWeight.w700),
                                ),
                              ),
                          ],
                        ),
                      );
                    }).toList(),
                  );
                },
              ),
            ],
          ),
        ),
      ],
    );
  }
}
