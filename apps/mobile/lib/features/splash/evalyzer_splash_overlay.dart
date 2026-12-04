import 'dart:async';
import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/theme/app_theme.dart';

/// Pure visual, zero-text Kinetic 3-Layer Splash Overlay:
/// - Phase 1 (0.00 -> 0.45): Orbital halo ripple & sweeping satin arc (-22deg -> +3deg -> 0deg)
/// - Phase 2 (0.18 -> 0.58): Julia Sphere spring overshoot pop & upward lift
/// - Phase 3 (0.35 -> 0.78): Orbital champagne crest lock, starbursts & diagonal specular sheen
/// - Phase 4 (0.80 -> 1.00): Seamless forward zoom & fade-out handoff into [child]
///
/// Tap anywhere to skip briskly. Respects Reduce Motion and skips automatically in
/// widget tests unless [forceShowInTests] is set to true.
class EvalyzerSplashOverlay extends ConsumerStatefulWidget {
  const EvalyzerSplashOverlay({
    super.key,
    required this.child,
    this.forceShowInTests = false,
  });

  final Widget child;
  final bool forceShowInTests;

  static const Duration totalDuration = Duration(milliseconds: 1300);
  static const Duration skipDuration = Duration(milliseconds: 200);
  static const Duration precacheTimeout = Duration(milliseconds: 150);

  @override
  ConsumerState<EvalyzerSplashOverlay> createState() =>
      _EvalyzerSplashOverlayState();
}

class _EvalyzerSplashOverlayState extends ConsumerState<EvalyzerSplashOverlay>
    with SingleTickerProviderStateMixin {
  late final Animatable<double> _swooshRotation = TweenSequence<double>([
    TweenSequenceItem(
      tween: Tween<double>(
        begin: -22.0 * math.pi / 180.0,
        end: 3.0 * math.pi / 180.0,
      ).chain(CurveTween(curve: Curves.easeOutCubic)),
      weight: 68,
    ),
    TweenSequenceItem(
      tween: Tween<double>(
        begin: 3.0 * math.pi / 180.0,
        end: 0.0,
      ).chain(CurveTween(curve: Curves.easeInOutSine)),
      weight: 32,
    ),
  ]);

  late final Animatable<double> _swooshScale = TweenSequence<double>([
    TweenSequenceItem(
      tween: Tween<double>(begin: 0.56, end: 1.045)
          .chain(CurveTween(curve: Curves.easeOutCubic)),
      weight: 70,
    ),
    TweenSequenceItem(
      tween: Tween<double>(begin: 1.045, end: 1.0)
          .chain(CurveTween(curve: Curves.easeInOutSine)),
      weight: 30,
    ),
  ]);

  AnimationController? _ctrl;
  Timer? _precacheFallbackTimer;
  bool _initialized = false;
  bool _dismissed = false;
  bool _isSkipping = false;
  int _cachePx = 512;

  bool get _isWidgetTestBinding {
    try {
      return WidgetsBinding.instance.runtimeType.toString().contains('Test');
    } catch (_) {
      return false;
    }
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (_initialized) return;
    _initialized = true;

    final disableMotion = MediaQuery.maybeDisableAnimationsOf(context) ?? false;
    final skipForTest = _isWidgetTestBinding && !widget.forceShowInTests;

    if (disableMotion || skipForTest) {
      _dismissed = true;
      return;
    }

    final size = MediaQuery.sizeOf(context);
    final dpr = MediaQuery.devicePixelRatioOf(context);
    final logoSize = (size.shortestSide * 0.42).clamp(136.0, 210.0);
    _cachePx = (logoSize * dpr).round().clamp(256, 768);

    final ctrl = AnimationController(
      vsync: this,
      duration: EvalyzerSplashOverlay.totalDuration,
    );
    ctrl.addStatusListener(_onAnimationStatus);
    _ctrl = ctrl;

    unawaited(_precacheAndStart(ctrl));
  }

  void _startAnimation(AnimationController ctrl) {
    _precacheFallbackTimer?.cancel();
    _precacheFallbackTimer = null;
    if (!mounted || _dismissed || _isSkipping || _ctrl != ctrl) return;
    if (!ctrl.isAnimating && ctrl.value == 0.0) {
      unawaited(ctrl.forward());
    }
  }

  Future<void> _precacheAndStart(AnimationController ctrl) async {
    _precacheFallbackTimer = Timer(
      EvalyzerSplashOverlay.precacheTimeout,
      () => _startAnimation(ctrl),
    );
    try {
      await precacheImage(
        ResizeImage(const AssetImage('assets/images/ai-sphere.png'), width: _cachePx),
        context,
      ).catchError((_) {});
    } catch (_) {}
    _startAnimation(ctrl);
  }

  void _onAnimationStatus(AnimationStatus status) {
    if (status == AnimationStatus.completed && mounted && !_dismissed) {
      _precacheFallbackTimer?.cancel();
      _precacheFallbackTimer = null;
      final ctrl = _ctrl;
      _ctrl = null;
      ctrl?.removeStatusListener(_onAnimationStatus);
      ctrl?.dispose();
      setState(() => _dismissed = true);
    }
  }

  void _handleSkipTap() {
    final ctrl = _ctrl;
    if (_dismissed || _isSkipping || ctrl == null) return;
    _isSkipping = true;
    _precacheFallbackTimer?.cancel();
    _precacheFallbackTimer = null;
    final start = math.max(ctrl.value, 0.80);
    ctrl.value = start;
    unawaited(
      ctrl.animateTo(
        1.0,
        duration: EvalyzerSplashOverlay.skipDuration,
        curve: Curves.easeOutCubic,
      ),
    );
  }

  @override
  void dispose() {
    _precacheFallbackTimer?.cancel();
    _precacheFallbackTimer = null;
    final ctrl = _ctrl;
    _ctrl = null;
    ctrl?.removeStatusListener(_onAnimationStatus);
    ctrl?.dispose();
    super.dispose();
  }

  double _interval(double t, double start, double end, [Curve curve = Curves.linear]) {
    if (t <= start) return 0.0;
    if (t >= end) return 1.0;
    return curve.transform(((t - start) / (end - start)).clamp(0.0, 1.0));
  }

  @override
  Widget build(BuildContext context) {
    if (_dismissed || _ctrl == null) {
      return widget.child;
    }

    final tokens = EvalyzerTokens.of(context);
    final ctrl = _ctrl!;
    final viewport = MediaQuery.sizeOf(context);
    final logoSize = (viewport.shortestSide * 0.42).clamp(136.0, 210.0);

    return Stack(
      fit: StackFit.expand,
      children: [
        widget.child,
        AnimatedBuilder(
          animation: ctrl,
          builder: (context, _) {
            final t = ctrl.value;
            final isExiting = _isSkipping || t >= 0.80;

            // Phase 4 (0.80 -> 1.00): Seamless forward zoom & fade-out handoff
            final exitT = _interval(t, 0.80, 1.0, Curves.easeInOutCubic);
            final overlayOpacity = (1.0 - exitT).clamp(0.0, 1.0);
            final exitScale = 1.0 + 0.07 * Curves.easeInCubic.transform(exitT);

            // Phase 1 (0.00 -> 0.45): Orbital swoosh sweep & halo ripple
            final p1 = _interval(t, 0.0, 0.45);
            final swooshOpacity = _interval(t, 0.0, 0.16, Curves.easeOut);
            final swooshAngle = _swooshRotation.transform(p1);
            final swooshScale = _swooshScale.transform(p1);
            final haloProgress = _interval(t, 0.04, 0.56, Curves.easeOutCubic);

            // Phase 2 (0.18 -> 0.58): Julia Sphere pop with spring overshoot
            final fillSpring = _interval(t, 0.18, 0.58, Curves.easeOutBack);
            final fillOpacity = _interval(t, 0.18, 0.34, Curves.easeOut);
            final fillScale = 0.70 + 0.30 * fillSpring;
            final fillLiftY =
                16.0 * (1.0 - _interval(t, 0.18, 0.52, Curves.easeOutCubic));

            // Phase 3 (0.35 -> 0.78): Crisp crest lock + starburst + diagonal sheen
            final crestOpacity = _interval(t, 0.35, 0.54, Curves.easeOut);
            final crestScale =
                0.90 + 0.10 * _interval(t, 0.35, 0.56, Curves.easeOutBack);
            final starsProgress = _interval(t, 0.36, 0.82);
            final sheenProgress = _interval(t, 0.46, 0.78, Curves.easeInOutSine);

            final stripeSlide = _interval(t, 0.0, 0.52, Curves.easeOutCubic);
            final glowBreath = 0.90 + 0.14 * math.sin(t * math.pi);

            final assembledEmblem = SizedBox(
              width: logoSize * 1.35,
              height: logoSize * 1.35,
              child: Stack(
                alignment: Alignment.center,
                children: [
                  // Layer 1: Orbital satin arc sweep
                  Opacity(
                    opacity: swooshOpacity,
                    child: Transform.rotate(
                      angle: swooshAngle,
                      child: Transform.scale(
                        scale: swooshScale,
                        child: CustomPaint(
                          size: Size.square(logoSize * 1.3),
                          painter: _OrbitalSwooshPainter(
                            primaryColor: tokens.brandAccent,
                            accentColor: tokens.highlight,
                          ),
                        ),
                      ),
                    ),
                  ),
                  // Layer 2: Rising Eva Sphere with spring overshoot
                  Opacity(
                    opacity: fillOpacity,
                    child: Transform.translate(
                      offset: Offset(0, fillLiftY),
                      child: Transform.scale(
                        scale: fillScale,
                        child: Image.asset(
                          'assets/images/ai-sphere.png',
                          width: logoSize,
                          height: logoSize,
                          fit: BoxFit.contain,
                          cacheWidth: _cachePx,
                          gaplessPlayback: true,
                          errorBuilder: (_, _, _) => Container(
                            width: logoSize,
                            height: logoSize,
                            decoration: BoxDecoration(
                              shape: BoxShape.circle,
                              color: tokens.brandSoft,
                            ),
                          ),
                        ),
                      ),
                    ),
                  ),
                  // Layer 3: Precision halo crest lock
                  Opacity(
                    opacity: crestOpacity,
                    child: Transform.scale(
                      scale: crestScale,
                      child: CustomPaint(
                        size: Size.square(logoSize * 1.15),
                        painter: _PrecisionCrestPainter(
                          ringColor: tokens.highlight,
                          dotColor: tokens.brandAccent,
                        ),
                      ),
                    ),
                  ),
                ],
              ),
            );

            // Diagonal specular sheen sweeping cleanly across assembled layers
            final Widget heroEmblem = sheenProgress > 0.0 && sheenProgress < 1.0
                ? ShaderMask(
                    blendMode: BlendMode.srcATop,
                    shaderCallback: (bounds) {
                      final sweep = -0.55 + sheenProgress * 2.10;
                      return LinearGradient(
                        begin: Alignment(-1.0 + sweep, -0.8),
                        end: Alignment(-0.2 + sweep, 0.8),
                        colors: [
                          Colors.white.withValues(alpha: 0.0),
                          Colors.white.withValues(alpha: 0.42),
                          Colors.white.withValues(alpha: 0.0),
                        ],
                        stops: const [0.0, 0.5, 1.0],
                      ).createShader(bounds);
                    },
                    child: assembledEmblem,
                  )
                : assembledEmblem;

            return IgnorePointer(
              ignoring: isExiting,
              child: GestureDetector(
                key: const ValueKey('evalyzer_splash_overlay'),
                behavior: HitTestBehavior.opaque,
                onTap: _handleSkipTap,
                child: Opacity(
                  opacity: overlayOpacity,
                  child: RepaintBoundary(
                    child: ColoredBox(
                      color: tokens.canvas,
                      child: Stack(
                        fit: StackFit.expand,
                        children: [
                          CustomPaint(
                            painter: _EvalyzerSplashBackdropPainter(
                              brandAccent: tokens.brandAccent,
                              highlight: tokens.highlight,
                              orbColor: tokens.ambientOrbA,
                              isNight: tokens.isNight,
                              isMoon: tokens.isMoon,
                              stripeSlide: stripeSlide,
                              glowBreath: glowBreath,
                            ),
                          ),
                          Center(
                            child: Transform.scale(
                              scale: exitScale,
                              child: SizedBox(
                                width: logoSize * 1.5,
                                height: logoSize * 1.5,
                                child: Stack(
                                  alignment: Alignment.center,
                                  children: [
                                    CustomPaint(
                                      size: Size.square(logoSize * 1.5),
                                      painter: _EvalyzerSplashEffectsPainter(
                                        brandAccent: tokens.brandAccent,
                                        highlight: tokens.highlight,
                                        isNight: tokens.isNight,
                                        haloProgress: haloProgress,
                                        starsProgress: starsProgress,
                                      ),
                                    ),
                                    heroEmblem,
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
              ),
            );
          },
        ),
      ],
    );
  }
}

class _OrbitalSwooshPainter extends CustomPainter {
  const _OrbitalSwooshPainter({
    required this.primaryColor,
    required this.accentColor,
  });

  final Color primaryColor;
  final Color accentColor;

  @override
  void paint(Canvas canvas, Size size) {
    final rect = Rect.fromCircle(
      center: Offset(size.width * 0.5, size.height * 0.5),
      radius: size.shortestSide * 0.45,
    );
    final arcPaint = Paint()
      ..style = PaintingStyle.stroke
      ..strokeWidth = 3.2
      ..strokeCap = StrokeCap.round
      ..shader = SweepGradient(
        colors: [
          accentColor.withValues(alpha: 0.0),
          accentColor.withValues(alpha: 0.82),
          primaryColor.withValues(alpha: 0.85),
          primaryColor.withValues(alpha: 0.0),
        ],
      ).createShader(rect);
    canvas.drawArc(rect, -0.4, 2.35, false, arcPaint);
    canvas.drawArc(rect, 2.75, 2.0, false, arcPaint);
  }

  @override
  bool shouldRepaint(covariant _OrbitalSwooshPainter oldDelegate) =>
      oldDelegate.primaryColor != primaryColor ||
      oldDelegate.accentColor != accentColor;
}

class _PrecisionCrestPainter extends CustomPainter {
  const _PrecisionCrestPainter({
    required this.ringColor,
    required this.dotColor,
  });

  final Color ringColor;
  final Color dotColor;

  @override
  void paint(Canvas canvas, Size size) {
    final center = Offset(size.width * 0.5, size.height * 0.5);
    final r = size.shortestSide * 0.46;
    canvas.drawCircle(
      center,
      r,
      Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = 1.15
        ..color = ringColor.withValues(alpha: 0.42),
    );
    canvas.drawCircle(
      Offset(center.dx + r * math.cos(-0.6), center.dy + r * math.sin(-0.6)),
      3.5,
      Paint()..color = dotColor.withValues(alpha: 0.85),
    );
    canvas.drawCircle(
      Offset(center.dx + r * math.cos(2.55), center.dy + r * math.sin(2.55)),
      2.6,
      Paint()..color = ringColor.withValues(alpha: 0.9),
    );
  }

  @override
  bool shouldRepaint(covariant _PrecisionCrestPainter oldDelegate) =>
      oldDelegate.ringColor != ringColor || oldDelegate.dotColor != dotColor;
}

class _EvalyzerSplashBackdropPainter extends CustomPainter {
  const _EvalyzerSplashBackdropPainter({
    required this.brandAccent,
    required this.highlight,
    required this.orbColor,
    required this.isNight,
    required this.isMoon,
    required this.stripeSlide,
    required this.glowBreath,
  });

  final Color brandAccent;
  final Color highlight;
  final Color orbColor;
  final bool isNight;
  final bool isMoon;
  final double stripeSlide;
  final double glowBreath;

  static final List<({double x, double y, double r, double a, bool gold})>
      _splashStars = _buildStars();

  static List<({double x, double y, double r, double a, bool gold})>
      _buildStars() {
    final rng = math.Random(20260721);
    return List.unmodifiable(
      List.generate(38, (i) {
        final hero = i >= 26;
        return (
          x: rng.nextDouble(),
          y: rng.nextDouble(),
          r: hero ? (1.3 + rng.nextDouble() * 0.8) : (0.7 + rng.nextDouble() * 0.6),
          a: hero ? (0.42 + rng.nextDouble() * 0.4) : (0.18 + rng.nextDouble() * 0.28),
          gold: hero && i % 3 == 0,
        );
      }),
    );
  }

  @override
  void paint(Canvas canvas, Size size) {
    final center = Offset(size.width * 0.5, size.height * 0.5);
    final shortest = size.shortestSide;

    if (isMoon) {
      final rect = Offset.zero & size;
      canvas.drawRect(
        rect,
        Paint()
          ..shader = LinearGradient(
            begin: Alignment.topCenter,
            end: Alignment.bottomCenter,
            colors: isNight
                ? const [Color(0xFF040711), Color(0xFF091227), Color(0xFF152546)]
                : const [Color(0xFFE7EFFD), Color(0xFFF0F4FC), Color(0xFFE3EBF8)],
          ).createShader(rect),
      );
      final starAlpha = (0.35 + 0.65 * stripeSlide).clamp(0.0, 1.0);
      for (final s in _splashStars) {
        final pos = Offset(s.x * size.width, s.y * size.height);
        if ((pos - center).distance < shortest * 0.16) continue;
        final c = isNight
            ? (s.gold ? const Color(0xFFF7DC88) : const Color(0xFFE6F0FF))
            : const Color(0xFF47629E);
        final a = (isNight ? s.a : s.a * 0.25) * starAlpha;
        canvas.drawCircle(pos, s.r, Paint()..color = c.withValues(alpha: a));
      }
    }

    // Soft breathing radial glow behind the emblem
    final glowRadius = shortest * 0.56 * glowBreath;
    canvas.drawCircle(
      center,
      glowRadius,
      Paint()
        ..shader = RadialGradient(
          colors: [
            orbColor.withValues(alpha: isNight ? 0.24 : 0.34),
            highlight.withValues(alpha: isNight ? 0.10 : 0.16),
            orbColor.withValues(alpha: 0.0),
          ],
          stops: const [0.0, 0.48, 1.0],
        ).createShader(Rect.fromCircle(center: center, radius: glowRadius)),
    );

    if (!isMoon) {
      // Subtle diagonal botanical silk ribbons echoing luxury cosmetic packaging
      final ribbonWidth = (shortest * 0.072).clamp(22.0, 40.0);
      final gap = ribbonWidth * 1.18;
      final baseAlpha = isNight ? 0.08 : 0.11;
      final slideOffset = (1.0 - stripeSlide) * 42.0;
      final clusterColors = [brandAccent, highlight, orbColor];

      void drawCluster(Offset origin, double sign) {
        canvas.save();
        canvas.translate(
          origin.dx + slideOffset * sign,
          origin.dy - slideOffset * sign,
        );
        canvas.rotate(-0.46);
        for (int i = 0; i < clusterColors.length; i++) {
          final paint = Paint()
            ..color = clusterColors[i].withValues(alpha: baseAlpha * stripeSlide);
          canvas.drawRRect(
            RRect.fromRectAndRadius(
              Rect.fromCenter(
                center: Offset((i - 1) * gap, 0),
                width: ribbonWidth,
                height: shortest * 0.82,
              ),
              Radius.circular(ribbonWidth * 0.5),
            ),
            paint,
          );
        }
        canvas.restore();
      }

      drawCluster(Offset(size.width * 0.08, size.height * 0.10), -1.0);
      drawCluster(Offset(size.width * 0.92, size.height * 0.90), 1.0);
    }
  }

  @override
  bool shouldRepaint(covariant _EvalyzerSplashBackdropPainter oldDelegate) =>
      oldDelegate.stripeSlide != stripeSlide ||
      oldDelegate.glowBreath != glowBreath ||
      oldDelegate.isMoon != isMoon ||
      oldDelegate.isNight != isNight;
}

class _EvalyzerSplashEffectsPainter extends CustomPainter {
  const _EvalyzerSplashEffectsPainter({
    required this.brandAccent,
    required this.highlight,
    required this.isNight,
    required this.haloProgress,
    required this.starsProgress,
  });

  final Color brandAccent;
  final Color highlight;
  final bool isNight;
  final double haloProgress;
  final double starsProgress;

  static const List<(double, double, double, double)> _kStars = [
    (-2.38, 0.41, 12.0, 0.00),
    (-0.74, 0.43, 10.5, 0.08),
    (0.46, 0.42, 13.0, 0.14),
    (2.58, 0.40, 9.5, 0.18),
  ];

  @override
  void paint(Canvas canvas, Size size) {
    final center = Offset(size.width * 0.5, size.height * 0.5);
    final shortest = size.shortestSide;

    // Expanding halo ripple
    if (haloProgress > 0.0 && haloProgress < 1.0) {
      final haloRadius = shortest * (0.28 + 0.19 * haloProgress);
      final haloOpacity = (1.0 - haloProgress) * (isNight ? 0.34 : 0.28);
      canvas.drawCircle(
        center,
        haloRadius,
        Paint()
          ..style = PaintingStyle.stroke
          ..strokeWidth = 2.0 * (1.0 - haloProgress) + 0.6
          ..color = highlight.withValues(alpha: haloOpacity.clamp(0.0, 1.0)),
      );
    }

    // 4-point subtle starburst gleams
    if (starsProgress > 0.0 && starsProgress < 1.0) {
      for (int i = 0; i < _kStars.length; i++) {
        final (angle, rFactor, maxRadius, delay) = _kStars[i];
        final local = ((starsProgress - delay) / (1.0 - delay)).clamp(0.0, 1.0);
        if (local <= 0.0 || local >= 1.0) continue;
        final pulse = math.sin(local * math.pi);
        final starCenter = Offset(
          center.dx + math.cos(angle) * shortest * rFactor,
          center.dy + math.sin(angle) * shortest * rFactor,
        );
        final r = maxRadius * pulse;
        final path = Path()
          ..moveTo(starCenter.dx, starCenter.dy - r)
          ..quadraticBezierTo(starCenter.dx, starCenter.dy, starCenter.dx + r, starCenter.dy)
          ..quadraticBezierTo(starCenter.dx, starCenter.dy, starCenter.dx, starCenter.dy + r)
          ..quadraticBezierTo(starCenter.dx, starCenter.dy, starCenter.dx - r, starCenter.dy)
          ..quadraticBezierTo(starCenter.dx, starCenter.dy, starCenter.dx, starCenter.dy - r)
          ..close();
        final color = i.isEven ? highlight : brandAccent;
        canvas.drawPath(
          path,
          Paint()..color = color.withValues(alpha: (0.82 * pulse).clamp(0.0, 1.0)),
        );
      }
    }
  }

  @override
  bool shouldRepaint(covariant _EvalyzerSplashEffectsPainter oldDelegate) =>
      oldDelegate.haloProgress != haloProgress ||
      oldDelegate.starsProgress != starsProgress;
}
