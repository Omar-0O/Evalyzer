import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter/material.dart';

import '../../core/l10n/app_locale.dart';
import '../../core/theme/app_theme.dart';
import '../../core/widgets/glass_widgets.dart';
import '../cart/cart_provider.dart';
import '../pharmacies/pharmacies_screen.dart';
import '../products/safe_products_screen.dart';
import '../profile/profile_screen.dart';
import '../routine/home_routine_screen.dart';

class MainShell extends ConsumerStatefulWidget {
  const MainShell({super.key});

  @override
  ConsumerState<MainShell> createState() => _MainShellState();
}

class _MainShellState extends ConsumerState<MainShell> {
  int _index = 0;

  @override
  Widget build(BuildContext context) {
    final isAr = ref.watch(localeProvider).languageCode == 'ar';
    final navBehavior = ref.watch(themePrefsProvider.select((p) => p.navBehavior));
    final cartCount = ref.watch(cartProvider).fold<int>(0, (sum, c) => sum + c.quantity);
    final tokens = EvalyzerTokens.of(context);
    final s = S.of(isAr);

    final tabs = [
      (label: s.safeCatalogTab, icon: Icons.spa_outlined, activeIcon: Icons.spa, badge: 0),
      (label: s.routineTab, icon: Icons.wb_sunny_outlined, activeIcon: Icons.wb_sunny, badge: 0),
      (label: s.pharmaciesTab, icon: Icons.storefront_outlined, activeIcon: Icons.storefront, badge: 0),
      (label: s.profileTab, icon: Icons.person_outline, activeIcon: Icons.person, badge: cartCount),
    ];

    final indexedBody = EvalyzerShellTransition(
      currentIndex: _index,
      child: IndexedStack(
        index: _index,
        children: const [
          SafeProductsScreen(),
          HomeRoutineScreen(),
          PharmaciesScreen(),
          ProfileScreen(),
        ],
      ),
    );

    return LayoutBuilder(
      builder: (context, constraints) {
        final isWide = constraints.maxWidth >= 840;

        if (isWide) {
          return Scaffold(
            body: EditorialBackdrop(
              child: SafeArea(
                child: Row(
                  children: [
                    NavigationRail(
                      backgroundColor: Colors.transparent,
                      selectedIndex: _index,
                      onDestinationSelected: (idx) {
                        HapticFeedback.selectionClick();
                        setState(() => _index = idx);
                      },
                      labelType: NavigationRailLabelType.all,
                      indicatorColor: tokens.brandSoft,
                      minWidth: 92,
                      leading: Padding(
                        padding: const EdgeInsets.symmetric(vertical: 14),
                        child: Image.asset('assets/images/ai-sphere.png', width: 40, height: 40),
                      ),
                      destinations: [
                        for (final t in tabs)
                          NavigationRailDestination(
                            icon: Badge(
                              isLabelVisible: t.badge > 0,
                              label: Text('${t.badge}'),
                              child: Icon(t.icon, color: tokens.inkMuted),
                            ),
                            selectedIcon: Badge(
                              isLabelVisible: t.badge > 0,
                              label: Text('${t.badge}'),
                              child: Icon(t.activeIcon, color: tokens.brandAccent),
                            ),
                            label: Text(t.label, style: TextStyle(fontSize: 12, color: tokens.ink)),
                          ),
                      ],
                    ),
                    VerticalDivider(width: 1, color: tokens.hairline),
                    Expanded(child: indexedBody),
                  ],
                ),
              ),
            ),
          );
        }

        return Scaffold(
          extendBody: true,
          body: EditorialBackdrop(
            child: SafeArea(
              bottom: false,
              child: EvalyzerNavScrollTracker(
                currentIndex: _index,
                behavior: navBehavior,
                builder: (context, showLabels) => Stack(
                  fit: StackFit.expand,
                  children: [
                    indexedBody,
                    Positioned(
                      left: 16,
                      right: 16,
                      bottom: 12,
                      child: SafeArea(
                        top: false,
                        child: GlassCard(
                          blurSigma: 24,
                          fillColor: tokens.glassFillStrong,
                          borderRadius: BorderRadius.circular(999),
                          padding: EdgeInsets.symmetric(
                            horizontal: 8,
                            vertical: showLabels ? 7 : 5,
                          ),
                          child: Row(
                            children: [
                              for (var i = 0; i < tabs.length; i++)
                                Expanded(
                                  child: GestureDetector(
                                    behavior: HitTestBehavior.opaque,
                                    onTap: () {
                                      HapticFeedback.selectionClick();
                                      setState(() => _index = i);
                                    },
                                    child: AnimatedContainer(
                                      duration: const Duration(milliseconds: 220),
                                      curve: Curves.easeOutBack,
                                      padding: EdgeInsets.symmetric(
                                        vertical: showLabels ? 9 : 10,
                                        horizontal: 6,
                                      ),
                                      decoration: BoxDecoration(
                                        color: _index == i ? tokens.navPillBg : Colors.transparent,
                                        borderRadius: BorderRadius.circular(999),
                                      ),
                                      child: Row(
                                        mainAxisAlignment: MainAxisAlignment.center,
                                        children: [
                                          Stack(
                                            clipBehavior: Clip.none,
                                            children: [
                                              Icon(
                                                _index == i ? tabs[i].activeIcon : tabs[i].icon,
                                                size: 19,
                                                color: _index == i
                                                    ? (tokens.isNight ? tokens.navPillFg : tokens.highlight)
                                                    : tokens.inkMuted,
                                              ),
                                              if (tabs[i].badge > 0)
                                                Positioned(
                                                  top: -4,
                                                  right: -6,
                                                  child: Container(
                                                    width: 8,
                                                    height: 8,
                                                    decoration: BoxDecoration(
                                                      color: tokens.brandAccent,
                                                      shape: BoxShape.circle,
                                                    ),
                                                  ),
                                                ),
                                            ],
                                          ),
                                          if (_index == i && showLabels) ...[
                                            const SizedBox(width: 6),
                                            Flexible(
                                              child: Text(
                                                tabs[i].label,
                                                maxLines: 1,
                                                overflow: TextOverflow.ellipsis,
                                                style: TextStyle(
                                                  color: tokens.navPillFg,
                                                  fontSize: 11.5,
                                                  fontWeight: FontWeight.w700,
                                                ),
                                              ),
                                            ),
                                          ],
                                        ],
                                      ),
                                    ),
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
            ),
          ),
        );
      },
    );
  }
}
