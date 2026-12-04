import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:flutter/material.dart';

import 'package:evalyzer_mobile/core/config/api_config.dart';
import 'package:evalyzer_mobile/core/theme/app_theme.dart';
import 'package:evalyzer_mobile/features/auth/auth_screen.dart';
import 'package:evalyzer_mobile/features/products/safe_products_provider.dart';
import 'package:evalyzer_mobile/features/splash/evalyzer_splash_overlay.dart';

void main() {
  test('ApiConfig resolves bundled Eva product assets cleanly', () {
    expect(
      ApiConfig.resolveBundledProductAsset('/products/eva-sk-101.webp'),
      'assets/products/eva-sk-101.webp',
    );
    expect(ApiConfig.resolveBundledProductAsset('/products/other.png'), isNull);
  });

  test('Live theme tokens resolve distinct Porcelain and Moon palettes', () {
    final porcelain = EvalyzerTokens.resolve(
      preset: EvalyzerThemePreset.porcelainPlum,
      mode: EvalyzerSurfaceMode.daylight,
    );
    final moonNight = EvalyzerTokens.resolve(
      preset: EvalyzerThemePreset.moon,
      mode: EvalyzerSurfaceMode.nightShift,
    );

    expect(porcelain.isMoon, isFalse);
    expect(porcelain.isNight, isFalse);
    expect(moonNight.isMoon, isTrue);
    expect(moonNight.isNight, isTrue);
    expect(moonNight.canvas, const Color(0xFF070B16));
  });

  test('SafeProductItem parses allergen-safe payload and nearby pharmacies', () {
    final item = SafeProductItem.fromJson({
      'id': 'p1',
      'sku': 'EVA-SK-101',
      'name': 'Niacinamide Gel Cleanser',
      'nameAr': 'غسول جل بالنياسيناميد',
      'category': 'SKINCARE',
      'subCategory': 'CLEANSER',
      'description': 'Gentle cleanser',
      'descriptionAr': 'غسول لطيف',
      'howToUse': 'Massage 45s',
      'howToUseAr': 'يدلك ٤٥ ثانية',
      'priceEgp': 165,
      'imageUrl': '/products/eva-sk-101.webp',
      'rating': 4.8,
      'reviewCount': 31,
      'matchScore': 94,
      'nearbyPharmaciesCount': 2,
      'nearestDistanceKm': 1.4,
      'lowestLocalPriceEgp': 165,
      'availablePharmacies': [
        {
          'pharmacyId': 'ph1',
          'name': 'Eva Clinical Booth — Zamalek',
          'code': 'EVA-CAI-02',
          'region': 'CAIRO',
          'address': '112 26th of July, Zamalek',
          'phone': '+20 2 2735 6120',
          'latitude': 30.0609,
          'longitude': 31.2197,
          'distanceKm': 1.4,
          'stockQty': 18,
          'localPriceEgp': 165,
        },
        {
          'pharmacyId': 'ph2',
          'name': 'Eva Clinical Booth — Maadi',
          'code': 'EVA-CAI-01',
          'region': 'CAIRO',
          'address': '78 Road 9, Maadi',
          'phone': '+20 2 2358 4910',
          'latitude': 29.9602,
          'longitude': 31.2569,
          'distanceKm': 9.6,
          'stockQty': 22,
          'localPriceEgp': 165,
        },
      ],
    });

    expect(item.matchScore, 94);
    expect(item.nearbyPharmaciesCount, 2);
    expect(item.availablePharmacies.first.code, 'EVA-CAI-02');
    expect(item.availablePharmacies.first.distanceKm, 1.4);
    expect(item.availablePharmacies.first.stockQty, 18);
  });

  testWidgets('EvalyzerSplashOverlay renders 3-layer splash and dismisses on tap skip', (tester) async {
    await tester.pumpWidget(
      const ProviderScope(
        child: MaterialApp(
          home: EvalyzerSplashOverlay(
            forceShowInTests: true,
            child: Scaffold(body: Text('Main App Ready')),
          ),
        ),
      ),
    );
    await tester.pump(const Duration(milliseconds: 220));
    expect(find.byKey(const ValueKey('evalyzer_splash_overlay')), findsOneWidget);

    await tester.tap(find.byKey(const ValueKey('evalyzer_splash_overlay')));
    await tester.pumpAndSettle();
    expect(find.byKey(const ValueKey('evalyzer_splash_overlay')), findsNothing);
    expect(find.text('Main App Ready'), findsOneWidget);
  });

  testWidgets('AuthScreen renders Sign In, Create Account, and Mobile OTP tabs', (tester) async {
    await tester.pumpWidget(
      const ProviderScope(
        child: MaterialApp(
          locale: Locale('ar'),
          home: AuthScreen(),
        ),
      ),
    );
    await tester.pump(const Duration(milliseconds: 200));

    expect(find.text('تسجيل الدخول'), findsWidgets);
    expect(find.text('حساب جديد'), findsOneWidget);
    expect(find.text('دخول بالموبايل'), findsOneWidget);
  });
}
