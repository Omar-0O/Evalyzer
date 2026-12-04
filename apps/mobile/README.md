# Evalyzer Mobile (`evalyzer_mobile`)

Native **Flutter Consumer Application** for the **Evalyzer (Eva Cosmetics)** personalized skincare & haircare ecosystem, built with **Riverpod**, **GoRouter**, **Dio**, and bilingual **Arabic (RTL) / English (LTR)** Clinical-Luxury UI.

## Key Flows

1. **Auth-First Gate:** Email/password login & registration, Mobile OTP verification, password reset, and secure token storage (`flutter_secure_storage`).
2. **Julia Consultation:** Guided + voice-capable bilingual assessment capturing skin type, hair profile, concerns, sensitivities, allergies to exclude, beauty goals, governorate, and GPS coordinates.
3. **Allergen-Free Catalog & Nearby Pharmacies:** Calls `GET /api/catalog/products/safe-for-me` to hide unsafe formulations and show **nearest Eva pharmacies in stock sorted by Haversine `distanceKm`** with maps & direct phone call actions.
4. **Routine, Booth QR & Bag:** AM/PM/Hair routine schedule with OpenWeather UV advisory, Pharmacy Booth QR Sync + Purchase QR code, shopping bag with Paymob checkout, and skin analytics profile (`fl_chart`).
5. **UI/UX Highlights:**
   - Kinetic 3-Layer Splash Overlay (`EvalyzerSplashOverlay`)
   - 4 Live Theme Presets (`Porcelain Plum`, `Lunar Moon`, `Rose Silk`, `Botanical Sage`) + Daylight / Night Shift modes persisted via `SharedPreferences`
   - 6-slot Staggered Wave category transitions and Adaptive Floating NavBar / desktop `NavigationRail`

## Commands

```bash
# Install dependencies
flutter pub get

# Analyze & run widget/unit tests
flutter analyze --no-fatal-infos
flutter test

# Run on Chrome / Edge (Web)
flutter run -d chrome --dart-define=API_BASE_URL=http://localhost:4000/api

# Run on a USB Android phone via ADB reverse forwarding
adb reverse tcp:4000 tcp:4000
flutter run --dart-define=API_BASE_URL=http://127.0.0.1:4000/api
```
