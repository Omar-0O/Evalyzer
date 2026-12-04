import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:shared_preferences/shared_preferences.dart';

enum EvalyzerSurfaceMode { daylight, nightShift }

enum EvalyzerNavBarBehavior {
  adaptive,
  expanded,
  compact;

  static EvalyzerNavBarBehavior fromName(String? raw) =>
      EvalyzerNavBarBehavior.values.firstWhere(
        (e) => e.name == raw,
        orElse: () => EvalyzerNavBarBehavior.adaptive,
      );
}

enum EvalyzerThemePreset {
  porcelainPlum(
    labelAr: 'إيفا بورسلين',
    labelEn: 'Porcelain Plum',
    daylightAccent: Color(0xFF6B2D45),
    nightAccent: Color(0xFFE3A6BA),
    swatchStart: Color(0xFFF6F4F0),
    swatchEnd: Color(0xFF6B2D45),
  ),
  moon(
    labelAr: 'القمر الليلي',
    labelEn: 'Lunar Moon',
    daylightAccent: Color(0xFF283A6E),
    nightAccent: Color(0xFFDCE8FF),
    swatchStart: Color(0xFF0A1124),
    swatchEnd: Color(0xFFDCE8FF),
  ),
  roseSilk(
    labelAr: 'وردي حريري',
    labelEn: 'Rose Silk',
    daylightAccent: Color(0xFF9D174D),
    nightAccent: Color(0xFFF9A8D4),
    swatchStart: Color(0xFFFDF6F7),
    swatchEnd: Color(0xFF9D174D),
  ),
  botanicalSage(
    labelAr: 'أخضر نباتي',
    labelEn: 'Botanical Sage',
    daylightAccent: Color(0xFF1B5E4A),
    nightAccent: Color(0xFF6EE7B7),
    swatchStart: Color(0xFFF2F6F4),
    swatchEnd: Color(0xFF1B5E4A),
  );

  const EvalyzerThemePreset({
    required this.labelAr,
    required this.labelEn,
    required this.daylightAccent,
    required this.nightAccent,
    required this.swatchStart,
    required this.swatchEnd,
  });

  final String labelAr;
  final String labelEn;
  final Color daylightAccent;
  final Color nightAccent;
  final Color swatchStart;
  final Color swatchEnd;

  static EvalyzerThemePreset fromName(String? raw) =>
      EvalyzerThemePreset.values.firstWhere(
        (e) => e.name == raw,
        orElse: () => EvalyzerThemePreset.porcelainPlum,
      );
}

/// Static clinical-luxury fallback palette kept for simple semantic colors.
class AppColors {
  AppColors._();

  static const Color canvas = Color(0xFFF6F4F0);
  static const Color canvasSecondary = Color(0xFFEFECE6);
  static const Color studioFrame = Color(0xFFEFECE6);
  static const Color ink = Color(0xFF181715);
  static const Color inkMuted = Color(0xFF66615B);
  static const Color inkSoft = Color(0xFF8C857D);
  static const Color brandPlum = Color(0xFF6B2D45);
  static const Color brandPlumSoft = Color(0xFFF3E8EE);
  static const Color champagneSand = Color(0xFFC9A97E);
  static const Color champagneSoft = Color(0xFFF4EAD9);
  static const Color botanicalSage = Color(0xFF2F6B55);
  static const Color sageSoft = Color(0xFFE8F3EE);
  static const Color allergenCrimson = Color(0xFFBE123C);
  static const Color crimsonSoft = Color(0xFFFFF1F2);
  static const Color cautionAmber = Color(0xFFB45309);
  static const Color amberSoft = Color(0xFFFFFBEB);
  static const Color glassFill = Color(0xB5FFFFFF);
  static const Color glassFillStrong = Color(0xDCFFFFFF);
  static const Color glassBorder = Color(0xD8FFFFFF);
  static const Color hairline = Color(0x14181715);
}

@immutable
class EvalyzerTokens extends ThemeExtension<EvalyzerTokens> {
  const EvalyzerTokens({
    required this.preset,
    required this.isNight,
    required this.isMoon,
    required this.canvas,
    required this.studioFrame,
    required this.glassFill,
    required this.glassFillStrong,
    required this.glassBorder,
    required this.hairline,
    required this.ink,
    required this.inkMuted,
    required this.brandAccent,
    required this.brandSoft,
    required this.highlight,
    required this.highlightSoft,
    required this.safeFg,
    required this.safeBg,
    required this.alertFg,
    required this.alertBg,
    required this.navPillBg,
    required this.navPillFg,
    required this.onBrand,
    required this.ambientOrbA,
    required this.ambientOrbB,
    required this.ambientOrbC,
  });

  final EvalyzerThemePreset preset;
  final bool isNight;
  final bool isMoon;
  final Color canvas;
  final Color studioFrame;
  final Color glassFill;
  final Color glassFillStrong;
  final Color glassBorder;
  final Color hairline;
  final Color ink;
  final Color inkMuted;
  final Color brandAccent;
  final Color brandSoft;
  final Color highlight;
  final Color highlightSoft;
  final Color safeFg;
  final Color safeBg;
  final Color alertFg;
  final Color alertBg;
  final Color navPillBg;
  final Color navPillFg;
  final Color onBrand;
  final Color ambientOrbA;
  final Color ambientOrbB;
  final Color ambientOrbC;

  static EvalyzerTokens of(BuildContext context) {
    return Theme.of(context).extension<EvalyzerTokens>() ??
        EvalyzerTokens.resolve(
          preset: EvalyzerThemePreset.porcelainPlum,
          mode: EvalyzerSurfaceMode.daylight,
        );
  }

  factory EvalyzerTokens.resolve({
    required EvalyzerThemePreset preset,
    required EvalyzerSurfaceMode mode,
  }) {
    final isNight = mode == EvalyzerSurfaceMode.nightShift;

    // Celestial Moon theme (Signature Nocturnal Obsidian + Lunar Mist Daylight fallback)
    if (preset == EvalyzerThemePreset.moon) {
      if (isNight) {
        return const EvalyzerTokens(
          preset: EvalyzerThemePreset.moon,
          isNight: true,
          isMoon: true,
          canvas: Color(0xFF070B16),
          studioFrame: Color(0xFF141E35),
          glassFill: Color(0xD80D1528),
          glassFillStrong: Color(0xF2121C33),
          glassBorder: Color(0xFF394E78),
          hairline: Color(0x28DCE8FF),
          ink: Color(0xFFF8FAFF),
          inkMuted: Color(0xFFC5D5F0),
          brandAccent: Color(0xFFDCE8FF),
          brandSoft: Color(0x26DCE8FF),
          highlight: Color(0xFFF5B951),
          highlightSoft: Color(0xFF332610),
          safeFg: Color(0xFF5EEAD4),
          safeBg: Color(0xFF0A3327),
          alertFg: Color(0xFFFCA5A5),
          alertBg: Color(0xFF3B1520),
          navPillBg: Color(0xFFDCE8FF),
          navPillFg: Color(0xFF091124),
          onBrand: Color(0xFF091124),
          ambientOrbA: Color(0xFF283A6E),
          ambientOrbB: Color(0xFF1A2950),
          ambientOrbC: Color(0xFFF5B951),
        );
      }
      return const EvalyzerTokens(
        preset: EvalyzerThemePreset.moon,
        isNight: false,
        isMoon: true,
        canvas: Color(0xFFF1F5FC),
        studioFrame: Color(0xFFE4ECFA),
        glassFill: Color(0xCEFFFFFF),
        glassFillStrong: Color(0xECFFFFFF),
        glassBorder: Color(0xFFB5C4E0),
        hairline: Color(0x18152242),
        ink: Color(0xFF152242),
        inkMuted: Color(0xFF4D618A),
        brandAccent: Color(0xFF283A6E),
        brandSoft: Color(0xFFE6EEFC),
        highlight: Color(0xFFD97706),
        highlightSoft: Color(0xFFFEF3C7),
        safeFg: Color(0xFF047857),
        safeBg: Color(0xFFD1FAE5),
        alertFg: Color(0xFFB91C1C),
        alertBg: Color(0xFFFEE2E2),
        navPillBg: Color(0xFF152242),
        navPillFg: Color(0xFFFFFFFF),
        onBrand: Color(0xFFFFFFFF),
        ambientOrbA: Color(0xFF9AB4E8),
        ambientOrbB: Color(0xFFC5D8FA),
        ambientOrbC: Color(0xFFFDE68A),
      );
    }

    if (isNight) {
      final accent = preset.nightAccent;
      return EvalyzerTokens(
        preset: preset,
        isNight: true,
        isMoon: false,
        canvas: const Color(0xFF0F1012),
        studioFrame: const Color(0xFF1D1E22),
        glassFill: const Color(0xD815171C),
        glassFillStrong: const Color(0xF21B1E24),
        glassBorder: const Color(0x28FFFFFF),
        hairline: const Color(0x1EFFFFFF),
        ink: const Color(0xFFFAF8F4),
        inkMuted: const Color(0xFFCDC8BF),
        brandAccent: accent,
        brandSoft: accent.withValues(alpha: 0.18),
        highlight: const Color(0xFFC9A97E),
        highlightSoft: const Color(0xFF2C2418),
        safeFg: const Color(0xFF6EE7B7),
        safeBg: const Color(0xFF0E3427),
        alertFg: const Color(0xFFFCA5A5),
        alertBg: const Color(0xFF3E1621),
        navPillBg: const Color(0xFFF7F5F0),
        navPillFg: const Color(0xFF181715),
        onBrand: const Color(0xFF181715),
        ambientOrbA: accent,
        ambientOrbB: const Color(0xFF2F6B55),
        ambientOrbC: const Color(0xFFC9A97E),
      );
    }

    return switch (preset) {
      EvalyzerThemePreset.roseSilk => const EvalyzerTokens(
          preset: EvalyzerThemePreset.roseSilk,
          isNight: false,
          isMoon: false,
          canvas: Color(0xFFFDF6F7),
          studioFrame: Color(0xFFF7E9EC),
          glassFill: Color(0xBAFFFFFF),
          glassFillStrong: Color(0xE0FFFFFF),
          glassBorder: Color(0xE2FFFFFF),
          hairline: Color(0x142B121B),
          ink: Color(0xFF231419),
          inkMuted: Color(0xFF705860),
          brandAccent: Color(0xFF9D174D),
          brandSoft: Color(0xFFFCE7F3),
          highlight: Color(0xFFD4A373),
          highlightSoft: Color(0xFFFAF0E4),
          safeFg: Color(0xFF2F6B55),
          safeBg: Color(0xFFE8F3EE),
          alertFg: Color(0xFFBE123C),
          alertBg: Color(0xFFFFF1F2),
          navPillBg: Color(0xFF231419),
          navPillFg: Color(0xFFFAF8F4),
          onBrand: Color(0xFFFAF8F4),
          ambientOrbA: Color(0xFFF5B8CC),
          ambientOrbB: Color(0xFFF3D5B5),
          ambientOrbC: Color(0xFFE2C9D4),
        ),
      EvalyzerThemePreset.botanicalSage => const EvalyzerTokens(
          preset: EvalyzerThemePreset.botanicalSage,
          isNight: false,
          isMoon: false,
          canvas: Color(0xFFF2F6F4),
          studioFrame: Color(0xFFE5EEE9),
          glassFill: Color(0xBAFFFFFF),
          glassFillStrong: Color(0xE0FFFFFF),
          glassBorder: Color(0xE2FFFFFF),
          hairline: Color(0x1413261F),
          ink: Color(0xFF13221C),
          inkMuted: Color(0xFF556B62),
          brandAccent: Color(0xFF1B5E4A),
          brandSoft: Color(0xFFDDF1E9),
          highlight: Color(0xFFC9A97E),
          highlightSoft: Color(0xFFF4EAD9),
          safeFg: Color(0xFF1B5E4A),
          safeBg: Color(0xFFDDF1E9),
          alertFg: Color(0xFFBE123C),
          alertBg: Color(0xFFFFF1F2),
          navPillBg: Color(0xFF13221C),
          navPillFg: Color(0xFFF7FAF8),
          onBrand: Color(0xFFF7FAF8),
          ambientOrbA: Color(0xFF9FD4C0),
          ambientOrbB: Color(0xFFE8D6BC),
          ambientOrbC: Color(0xFFCCE3DA),
        ),
      _ => const EvalyzerTokens(
          preset: EvalyzerThemePreset.porcelainPlum,
          isNight: false,
          isMoon: false,
          canvas: Color(0xFFF6F4F0),
          studioFrame: Color(0xFFEFECE6),
          glassFill: Color(0xB8FFFFFF),
          glassFillStrong: Color(0xDCFFFFFF),
          glassBorder: Color(0xDDFFFFFF),
          hairline: Color(0x14181715),
          ink: Color(0xFF181715),
          inkMuted: Color(0xFF66615B),
          brandAccent: Color(0xFF6B2D45),
          brandSoft: Color(0xFFF3E8EE),
          highlight: Color(0xFFC9A97E),
          highlightSoft: Color(0xFFF4EAD9),
          safeFg: Color(0xFF2F6B55),
          safeBg: Color(0xFFE8F3EE),
          alertFg: Color(0xFFBE123C),
          alertBg: Color(0xFFFFF1F2),
          navPillBg: Color(0xFF181715),
          navPillFg: Color(0xFFFAF8F4),
          onBrand: Color(0xFFFAF8F4),
          ambientOrbA: Color(0xFFE2BDB0),
          ambientOrbB: Color(0xFFCBDCD5),
          ambientOrbC: Color(0xFFE8D6BC),
        ),
    };
  }

  @override
  EvalyzerTokens copyWith({
    EvalyzerThemePreset? preset,
    bool? isNight,
    bool? isMoon,
    Color? canvas,
    Color? studioFrame,
    Color? glassFill,
    Color? glassFillStrong,
    Color? glassBorder,
    Color? hairline,
    Color? ink,
    Color? inkMuted,
    Color? brandAccent,
    Color? brandSoft,
    Color? highlight,
    Color? highlightSoft,
    Color? safeFg,
    Color? safeBg,
    Color? alertFg,
    Color? alertBg,
    Color? navPillBg,
    Color? navPillFg,
    Color? onBrand,
    Color? ambientOrbA,
    Color? ambientOrbB,
    Color? ambientOrbC,
  }) {
    return EvalyzerTokens(
      preset: preset ?? this.preset,
      isNight: isNight ?? this.isNight,
      isMoon: isMoon ?? this.isMoon,
      canvas: canvas ?? this.canvas,
      studioFrame: studioFrame ?? this.studioFrame,
      glassFill: glassFill ?? this.glassFill,
      glassFillStrong: glassFillStrong ?? this.glassFillStrong,
      glassBorder: glassBorder ?? this.glassBorder,
      hairline: hairline ?? this.hairline,
      ink: ink ?? this.ink,
      inkMuted: inkMuted ?? this.inkMuted,
      brandAccent: brandAccent ?? this.brandAccent,
      brandSoft: brandSoft ?? this.brandSoft,
      highlight: highlight ?? this.highlight,
      highlightSoft: highlightSoft ?? this.highlightSoft,
      safeFg: safeFg ?? this.safeFg,
      safeBg: safeBg ?? this.safeBg,
      alertFg: alertFg ?? this.alertFg,
      alertBg: alertBg ?? this.alertBg,
      navPillBg: navPillBg ?? this.navPillBg,
      navPillFg: navPillFg ?? this.navPillFg,
      onBrand: onBrand ?? this.onBrand,
      ambientOrbA: ambientOrbA ?? this.ambientOrbA,
      ambientOrbB: ambientOrbB ?? this.ambientOrbB,
      ambientOrbC: ambientOrbC ?? this.ambientOrbC,
    );
  }

  @override
  EvalyzerTokens lerp(ThemeExtension<EvalyzerTokens>? other, double t) {
    if (other is! EvalyzerTokens) return this;
    return EvalyzerTokens(
      preset: t < 0.5 ? preset : other.preset,
      isNight: t < 0.5 ? isNight : other.isNight,
      isMoon: t < 0.5 ? isMoon : other.isMoon,
      canvas: Color.lerp(canvas, other.canvas, t)!,
      studioFrame: Color.lerp(studioFrame, other.studioFrame, t)!,
      glassFill: Color.lerp(glassFill, other.glassFill, t)!,
      glassFillStrong: Color.lerp(glassFillStrong, other.glassFillStrong, t)!,
      glassBorder: Color.lerp(glassBorder, other.glassBorder, t)!,
      hairline: Color.lerp(hairline, other.hairline, t)!,
      ink: Color.lerp(ink, other.ink, t)!,
      inkMuted: Color.lerp(inkMuted, other.inkMuted, t)!,
      brandAccent: Color.lerp(brandAccent, other.brandAccent, t)!,
      brandSoft: Color.lerp(brandSoft, other.brandSoft, t)!,
      highlight: Color.lerp(highlight, other.highlight, t)!,
      highlightSoft: Color.lerp(highlightSoft, other.highlightSoft, t)!,
      safeFg: Color.lerp(safeFg, other.safeFg, t)!,
      safeBg: Color.lerp(safeBg, other.safeBg, t)!,
      alertFg: Color.lerp(alertFg, other.alertFg, t)!,
      alertBg: Color.lerp(alertBg, other.alertBg, t)!,
      navPillBg: Color.lerp(navPillBg, other.navPillBg, t)!,
      navPillFg: Color.lerp(navPillFg, other.navPillFg, t)!,
      onBrand: Color.lerp(onBrand, other.onBrand, t)!,
      ambientOrbA: Color.lerp(ambientOrbA, other.ambientOrbA, t)!,
      ambientOrbB: Color.lerp(ambientOrbB, other.ambientOrbB, t)!,
      ambientOrbC: Color.lerp(ambientOrbC, other.ambientOrbC, t)!,
    );
  }
}

class ThemePrefs {
  final EvalyzerThemePreset preset;
  final EvalyzerSurfaceMode mode;
  final EvalyzerNavBarBehavior navBehavior;

  const ThemePrefs({
    this.preset = EvalyzerThemePreset.porcelainPlum,
    this.mode = EvalyzerSurfaceMode.daylight,
    this.navBehavior = EvalyzerNavBarBehavior.adaptive,
  });

  EvalyzerTokens resolve() => EvalyzerTokens.resolve(preset: preset, mode: mode);

  ThemePrefs copyWith({
    EvalyzerThemePreset? preset,
    EvalyzerSurfaceMode? mode,
    EvalyzerNavBarBehavior? navBehavior,
  }) =>
      ThemePrefs(
        preset: preset ?? this.preset,
        mode: mode ?? this.mode,
        navBehavior: navBehavior ?? this.navBehavior,
      );
}

class ThemePrefsNotifier extends Notifier<ThemePrefs> {
  static const _kPreset = 'evalyzer_theme_preset';
  static const _kMode = 'evalyzer_theme_mode';
  static const _kNav = 'evalyzer_nav_behavior';

  @override
  ThemePrefs build() {
    _restore();
    return const ThemePrefs();
  }

  Future<void> _restore() async {
    final prefs = await SharedPreferences.getInstance();
    final p = EvalyzerThemePreset.fromName(prefs.getString(_kPreset));
    final mRaw = prefs.getString(_kMode);
    final m = mRaw == EvalyzerSurfaceMode.nightShift.name
        ? EvalyzerSurfaceMode.nightShift
        : EvalyzerSurfaceMode.daylight;
    final n = EvalyzerNavBarBehavior.fromName(prefs.getString(_kNav));
    state = ThemePrefs(preset: p, mode: m, navBehavior: n);
  }

  Future<void> setPreset(EvalyzerThemePreset preset) async {
    final nextMode = preset == EvalyzerThemePreset.moon
        ? EvalyzerSurfaceMode.nightShift
        : (state.preset == EvalyzerThemePreset.moon
            ? EvalyzerSurfaceMode.daylight
            : state.mode);
    state = state.copyWith(preset: preset, mode: nextMode);
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(_kPreset, preset.name);
    await prefs.setString(_kMode, nextMode.name);
  }

  Future<void> setMode(EvalyzerSurfaceMode mode) async {
    state = state.copyWith(mode: mode);
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(_kMode, mode.name);
  }

  Future<void> setNavBehavior(EvalyzerNavBarBehavior behavior) async {
    state = state.copyWith(navBehavior: behavior);
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(_kNav, behavior.name);
  }

  Future<void> toggleQuickMoon() async {
    if (state.preset == EvalyzerThemePreset.moon && state.mode == EvalyzerSurfaceMode.nightShift) {
      await setPreset(EvalyzerThemePreset.porcelainPlum);
    } else {
      await setPreset(EvalyzerThemePreset.moon);
    }
  }
}

final themePrefsProvider = NotifierProvider<ThemePrefsNotifier, ThemePrefs>(ThemePrefsNotifier.new);

class AppTheme {
  static ThemeData build(bool isAr, [ThemePrefs prefs = const ThemePrefs()]) {
    final tokens = prefs.resolve();
    final brightness = tokens.isNight ? Brightness.dark : Brightness.light;
    final base = ThemeData(
      useMaterial3: true,
      brightness: brightness,
      scaffoldBackgroundColor: tokens.canvas,
      colorScheme: ColorScheme(
        brightness: brightness,
        primary: tokens.navPillBg,
        onPrimary: tokens.navPillFg,
        secondary: tokens.brandAccent,
        onSecondary: tokens.onBrand,
        error: tokens.alertFg,
        onError: Colors.white,
        surface: tokens.isNight ? tokens.studioFrame : Colors.white,
        onSurface: tokens.ink,
      ),
    );

    final textTheme = isAr
        ? GoogleFonts.cairoTextTheme(base.textTheme)
        : GoogleFonts.outfitTextTheme(base.textTheme);

    return base.copyWith(
      canvasColor: tokens.isNight ? tokens.studioFrame : Colors.white,
      extensions: [tokens],
      textTheme: textTheme.apply(
        bodyColor: tokens.ink,
        displayColor: tokens.ink,
      ),
      textSelectionTheme: TextSelectionThemeData(
        cursorColor: tokens.brandAccent,
        selectionColor: tokens.brandAccent.withValues(alpha: 0.28),
        selectionHandleColor: tokens.brandAccent,
      ),
      textButtonTheme: TextButtonThemeData(
        style: TextButton.styleFrom(foregroundColor: tokens.brandAccent),
      ),
      chipTheme: base.chipTheme.copyWith(
        backgroundColor: tokens.isNight ? tokens.studioFrame : Colors.white.withValues(alpha: 0.85),
        selectedColor: tokens.navPillBg,
        secondarySelectedColor: tokens.navPillBg,
        labelStyle: TextStyle(color: tokens.ink, fontWeight: FontWeight.w600),
        secondaryLabelStyle: TextStyle(color: tokens.navPillFg, fontWeight: FontWeight.w600),
        side: BorderSide(color: tokens.hairline),
      ),
      iconTheme: IconThemeData(color: tokens.ink),
      appBarTheme: AppBarTheme(
        backgroundColor: Colors.transparent,
        elevation: 0,
        scrolledUnderElevation: 0,
        foregroundColor: tokens.ink,
        centerTitle: false,
      ),
      outlinedButtonTheme: OutlinedButtonThemeData(
        style: OutlinedButton.styleFrom(
          foregroundColor: tokens.ink,
          side: BorderSide(color: tokens.hairline),
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
        ),
      ),
      inputDecorationTheme: InputDecorationTheme(
        filled: true,
        fillColor: tokens.isNight
            ? tokens.studioFrame.withValues(alpha: 0.88)
            : Colors.white.withValues(alpha: 0.80),
        hintStyle: TextStyle(color: tokens.inkMuted, fontSize: 13),
        labelStyle: TextStyle(color: tokens.inkMuted, fontSize: 13),
        floatingLabelStyle: TextStyle(color: tokens.brandAccent, fontWeight: FontWeight.w600),
        prefixIconColor: tokens.inkMuted,
        suffixIconColor: tokens.inkMuted,
        contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
        border: OutlineInputBorder(
          borderRadius: BorderRadius.circular(18),
          borderSide: BorderSide(color: tokens.isNight ? tokens.glassBorder : tokens.hairline),
        ),
        enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(18),
          borderSide: BorderSide(color: tokens.isNight ? tokens.glassBorder : tokens.hairline),
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(18),
          borderSide: BorderSide(color: tokens.brandAccent, width: 1.4),
        ),
      ),
    );
  }
}
