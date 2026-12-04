import 'dart:math' as math;
import 'dart:ui';

import 'package:flutter/material.dart';
import 'package:flutter/scheduler.dart';
import 'package:flutter/services.dart';

import '../config/api_config.dart';
import '../theme/app_theme.dart';

/// Theme-aware backdrop supporting Editorial Frosted Porcelain, Rose, Sage,
/// and the procedural Celestial Lunar Moon sky.
class EditorialBackdrop extends StatelessWidget {
  final Widget child;
  const EditorialBackdrop({super.key, required this.child});

  @override
  Widget build(BuildContext context) {
    final tokens = EvalyzerTokens.of(context);
    final iconBrightness = tokens.isNight ? Brightness.light : Brightness.dark;

    return AnnotatedRegion<SystemUiOverlayStyle>(
      value: SystemUiOverlayStyle(
        statusBarColor: Colors.transparent,
        statusBarIconBrightness: iconBrightness,
        statusBarBrightness: tokens.isNight ? Brightness.dark : Brightness.light,
        systemNavigationBarColor: Colors.transparent,
        systemNavigationBarDividerColor: Colors.transparent,
        systemNavigationBarIconBrightness: iconBrightness,
      ),
      child: ColoredBox(
        color: tokens.canvas,
        child: Stack(
          fit: StackFit.expand,
          children: [
            if (tokens.isMoon)
              Positioned.fill(
                child: RepaintBoundary(
                  child: EvalyzerMoonBackdrop(
                    key: ValueKey('moon_backdrop_${tokens.isNight}'),
                    isNight: tokens.isNight,
                  ),
                ),
              )
            else ...[
              Positioned.fill(
                child: RepaintBoundary(
                  child: CustomPaint(
                    painter: _SubtleArchitecturalPatternPainter(
                      dotColor: tokens.brandAccent.withValues(
                        alpha: tokens.isNight ? 0.065 : 0.055,
                      ),
                    ),
                  ),
                ),
              ),
              Positioned(
                top: -110,
                right: -70,
                child: _AmbientOrb(
                  size: 320,
                  color: tokens.ambientOrbA.withValues(alpha: tokens.isNight ? 0.22 : 0.42),
                ),
              ),
              Positioned(
                top: 260,
                left: -90,
                child: _AmbientOrb(
                  size: 280,
                  color: tokens.ambientOrbB.withValues(alpha: tokens.isNight ? 0.20 : 0.40),
                ),
              ),
              Positioned(
                bottom: -90,
                right: 20,
                child: _AmbientOrb(
                  size: 290,
                  color: tokens.ambientOrbC.withValues(alpha: tokens.isNight ? 0.16 : 0.34),
                ),
              ),
            ],
            Positioned.fill(child: child),
          ],
        ),
      ),
    );
  }
}

class _AmbientOrb extends StatelessWidget {
  final double size;
  final Color color;
  const _AmbientOrb({required this.size, required this.color});

  @override
  Widget build(BuildContext context) {
    return IgnorePointer(
      child: Container(
        width: size,
        height: size,
        decoration: BoxDecoration(
          shape: BoxShape.circle,
          gradient: RadialGradient(colors: [color, color.withValues(alpha: 0)]),
        ),
      ),
    );
  }
}

class _SubtleArchitecturalPatternPainter extends CustomPainter {
  const _SubtleArchitecturalPatternPainter({required this.dotColor});
  final Color dotColor;

  @override
  void paint(Canvas canvas, Size size) {
    const double step = 28.0;
    final paint = Paint()..color = dotColor;
    for (double y = step / 2; y < size.height; y += step) {
      for (double x = step / 2; x < size.width; x += step) {
        canvas.drawCircle(Offset(x, y), 1.0, paint);
      }
    }
  }

  @override
  bool shouldRepaint(covariant _SubtleArchitecturalPatternPainter oldDelegate) =>
      oldDelegate.dotColor != dotColor;
}

/// Handcrafted celestial backdrop for the signature Moon theme:
/// RTL-mirrored crescent moon, midnight gradient, starfield, constellations,
/// and 5 slowly twinkling 4-point hero stars (paused in tests / reduce motion).
class EvalyzerMoonBackdrop extends StatelessWidget {
  const EvalyzerMoonBackdrop({super.key, required this.isNight});
  final bool isNight;

  @override
  Widget build(BuildContext context) {
    final topInset = MediaQuery.paddingOf(context).top;
    final isRtl = Directionality.of(context) == TextDirection.rtl;

    return Stack(
      fit: StackFit.expand,
      children: [
        RepaintBoundary(
          child: CustomPaint(
            painter: _MoonSkyPainter(isNight: isNight, topInset: topInset, isRtl: isRtl),
          ),
        ),
        if (isNight)
          RepaintBoundary(
            child: _MoonTwinkleStarsOverlay(topInset: topInset, isRtl: isRtl),
          ),
      ],
    );
  }
}

class _MoonSkyPainter extends CustomPainter {
  const _MoonSkyPainter({
    required this.isNight,
    required this.topInset,
    required this.isRtl,
  });

  final bool isNight;
  final double topInset;
  final bool isRtl;

  static final List<({double x, double y, double r, double a, bool gold})> _stars =
      _generateStars();

  static List<({double x, double y, double r, double a, bool gold})> _generateStars() {
    final rng = math.Random(20260720);
    return List.unmodifiable(
      List.generate(60, (i) {
        final isMedium = i >= 42;
        return (
          x: rng.nextDouble(),
          y: rng.nextDouble() * 0.84,
          r: isMedium ? (1.2 + rng.nextDouble() * 0.7) : (0.65 + rng.nextDouble() * 0.6),
          a: isMedium ? (0.36 + rng.nextDouble() * 0.34) : (0.16 + rng.nextDouble() * 0.28),
          gold: isMedium && i % 5 == 0,
        );
      }),
    );
  }

  double _rx(double nx, double w) => (isRtl ? (1.0 - nx) : nx) * w;

  @override
  void paint(Canvas canvas, Size size) {
    final rect = Offset.zero & size;
    canvas.drawRect(
      rect,
      Paint()
        ..shader = LinearGradient(
          begin: Alignment.topCenter,
          end: Alignment.bottomCenter,
          stops: const [0.0, 0.36, 0.74, 1.0],
          colors: isNight
              ? const [
                  Color(0xFF040711),
                  Color(0xFF091227),
                  Color(0xFF101E3D),
                  Color(0xFF182B52),
                ]
              : const [
                  Color(0xFFE7EFFD),
                  Color(0xFFEEF3FC),
                  Color(0xFFF3F6FD),
                  Color(0xFFE5ECF9),
                ],
        ).createShader(rect),
    );

    final moonRadius = (size.shortestSide * 0.10).clamp(32.0, 48.0);
    final edge = math.min(68.0, size.width * 0.18);
    final moonCenter = Offset(
      isRtl ? edge : size.width - edge,
      topInset + 96.0,
    );

    final haloRadius = moonRadius * 3.6;
    canvas.drawCircle(
      moonCenter,
      haloRadius,
      Paint()
        ..shader = RadialGradient(
          colors: isNight
              ? const [
                  Color(0x30DCE8FF),
                  Color(0x186E95DF),
                  Color(0x083B5AA0),
                  Color(0x00070B16),
                ]
              : const [
                  Color(0x40FFFFFF),
                  Color(0x2299B5E8),
                  Color(0x0A5B7AB8),
                  Color(0x00F1F5FC),
                ],
          stops: const [0.0, 0.34, 0.66, 1.0],
        ).createShader(Rect.fromCircle(center: moonCenter, radius: haloRadius)),
    );

    for (final s in _stars) {
      final px = _rx(s.x, size.width);
      final py = s.y * size.height;
      if ((Offset(px, py) - moonCenter).distance < moonRadius * 1.45) continue;
      final base = isNight
          ? (s.gold ? const Color(0xFFF7DC88) : const Color(0xFFE4EEFF))
          : const Color(0xFF47629E);
      canvas.drawCircle(
        Offset(px, py),
        s.r,
        Paint()..color = base.withValues(alpha: isNight ? s.a : s.a * 0.24),
      );
    }

    // Gossamer constellation lines
    final linePaint = Paint()
      ..color = (isNight ? const Color(0xFFBFD4FF) : const Color(0xFF4B67A3))
          .withValues(alpha: isNight ? 0.14 : 0.08)
      ..strokeWidth = 0.8;
    final pts = [
      Offset(_rx(0.14, size.width), size.height * 0.18),
      Offset(_rx(0.24, size.width), size.height * 0.14),
      Offset(_rx(0.32, size.width), size.height * 0.22),
      Offset(_rx(0.20, size.width), size.height * 0.27),
    ];
    for (int i = 0; i < pts.length - 1; i++) {
      canvas.drawLine(pts[i], pts[i + 1], linePaint);
      canvas.drawCircle(pts[i], 1.6, Paint()..color = linePaint.color.withValues(alpha: 0.45));
    }

    // Crescent moon body via even-odd path subtraction
    final dirSign = isRtl ? -1.0 : 1.0;
    final cutCenter = Offset(
      moonCenter.dx - dirSign * moonRadius * 0.42,
      moonCenter.dy - moonRadius * 0.24,
    );
    final crescent = Path.combine(
      PathOperation.difference,
      Path()..addOval(Rect.fromCircle(center: moonCenter, radius: moonRadius)),
      Path()..addOval(Rect.fromCircle(center: cutCenter, radius: moonRadius * 0.90)),
    );
    canvas.drawPath(
      crescent,
      Paint()
        ..shader = LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: isNight
              ? const [Color(0xFFF8FBFF), Color(0xFFD5E4FF)]
              : const [Color(0xFF4A639B), Color(0xFF283A6E)],
        ).createShader(Rect.fromCircle(center: moonCenter, radius: moonRadius)),
    );
  }

  @override
  bool shouldRepaint(covariant _MoonSkyPainter oldDelegate) =>
      oldDelegate.isNight != isNight ||
      oldDelegate.topInset != topInset ||
      oldDelegate.isRtl != isRtl;
}

class _MoonTwinkleStarsOverlay extends StatefulWidget {
  const _MoonTwinkleStarsOverlay({required this.topInset, required this.isRtl});
  final double topInset;
  final bool isRtl;

  @override
  State<_MoonTwinkleStarsOverlay> createState() => _MoonTwinkleStarsOverlayState();
}

class _MoonTwinkleStarsOverlayState extends State<_MoonTwinkleStarsOverlay>
    with SingleTickerProviderStateMixin {
  late final Ticker _ticker;
  double _elapsedSec = 0.0;

  @override
  void initState() {
    super.initState();
    _ticker = createTicker((elapsed) {
      _elapsedSec = elapsed.inMilliseconds / 1000.0;
      if (mounted) setState(() {});
    });
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final disableMotion = MediaQuery.maybeDisableAnimationsOf(context) ?? false;
    final isTest = WidgetsBinding.instance.runtimeType.toString().contains('Test');
    if (disableMotion || isTest) {
      _ticker.stop();
    } else if (!_ticker.isActive) {
      _ticker.start();
    }
  }

  @override
  void dispose() {
    _ticker.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return CustomPaint(
      painter: _MoonTwinkleStarsPainter(
        elapsedSec: _elapsedSec,
        topInset: widget.topInset,
        isRtl: widget.isRtl,
      ),
    );
  }
}

class _MoonTwinkleStarsPainter extends CustomPainter {
  const _MoonTwinkleStarsPainter({
    required this.elapsedSec,
    required this.topInset,
    required this.isRtl,
  });

  final double elapsedSec;
  final double topInset;
  final bool isRtl;

  static const List<(double x, double y, double r, double phase, bool gold)> _heroStars = [
    (0.18, 0.14, 4.2, 0.0, true),
    (0.46, 0.11, 3.4, 1.4, false),
    (0.68, 0.24, 3.8, 2.7, true),
    (0.28, 0.42, 3.2, 3.9, false),
    (0.82, 0.56, 3.6, 5.1, true),
  ];

  @override
  void paint(Canvas canvas, Size size) {
    for (final (nx, ny, maxR, phase, gold) in _heroStars) {
      final px = (isRtl ? (1.0 - nx) : nx) * size.width;
      final py = topInset + ny * (size.height - topInset);
      final pulse = 0.45 + 0.55 * (0.5 + 0.5 * math.sin(elapsedSec * 1.4 + phase));
      final r = maxR * (0.75 + 0.35 * pulse);
      final path = Path()
        ..moveTo(px, py - r)
        ..quadraticBezierTo(px, py, px + r, py)
        ..quadraticBezierTo(px, py, px, py + r)
        ..quadraticBezierTo(px, py, px - r, py)
        ..quadraticBezierTo(px, py, px, py - r)
        ..close();
      final color = gold ? const Color(0xFFF7DC88) : const Color(0xFFEAF2FF);
      canvas.drawPath(path, Paint()..color = color.withValues(alpha: pulse * 0.85));
    }
  }

  @override
  bool shouldRepaint(covariant _MoonTwinkleStarsPainter oldDelegate) =>
      oldDelegate.elapsedSec != elapsedSec;
}

/// Real Frosted Glass surface powered by BackdropFilter blur & EvalyzerTokens.
class GlassCard extends StatelessWidget {
  final Widget child;
  final EdgeInsetsGeometry? padding;
  final BorderRadius? borderRadius;
  final Color? fillColor;
  final BorderSide? borderSide;
  final double blurSigma;
  final VoidCallback? onTap;

  const GlassCard({
    super.key,
    required this.child,
    this.padding,
    this.borderRadius,
    this.fillColor,
    this.borderSide,
    this.blurSigma = 20,
    this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    final tokens = EvalyzerTokens.of(context);
    final radius = borderRadius ?? BorderRadius.circular(24);
    final card = ClipRRect(
      borderRadius: radius,
      child: BackdropFilter(
        filter: ImageFilter.blur(sigmaX: blurSigma, sigmaY: blurSigma),
        child: Container(
          padding: padding ?? const EdgeInsets.all(18),
          decoration: BoxDecoration(
            color: fillColor ?? tokens.glassFill,
            borderRadius: radius,
            border: Border.fromBorderSide(
              borderSide ?? BorderSide(color: tokens.glassBorder, width: 1.05),
            ),
            boxShadow: [
              BoxShadow(
                color: Colors.black.withValues(alpha: tokens.isNight ? 0.32 : 0.06),
                blurRadius: 26,
                offset: const Offset(0, 12),
              ),
            ],
          ),
          child: child,
        ),
      ),
    );

    if (onTap == null) return card;
    return EvalyzerPressable(
      child: Material(
        color: Colors.transparent,
        child: InkWell(
          borderRadius: radius,
          onTap: onTap,
          child: card,
        ),
      ),
    );
  }
}

/// Breathing organic Julia sphere avatar with subtle speaking wave ring.
class JuliaOrb extends StatefulWidget {
  final double size;
  final bool isSpeaking;
  final bool isLoading;

  const JuliaOrb({
    super.key,
    this.size = 112,
    this.isSpeaking = false,
    this.isLoading = false,
  });

  @override
  State<JuliaOrb> createState() => _JuliaOrbState();
}

class _JuliaOrbState extends State<JuliaOrb> with SingleTickerProviderStateMixin {
  late final AnimationController _controller;

  @override
  void initState() {
    super.initState();
    _controller = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 1800),
    )..repeat(reverse: true);
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final tokens = EvalyzerTokens.of(context);
    return AnimatedBuilder(
      animation: _controller,
      builder: (context, _) {
        final t = _controller.value;
        final scale = widget.isSpeaking ? 1.0 + (t * 0.07) : 1.0 + (t * 0.025);
        return SizedBox(
          width: widget.size + 26,
          height: widget.size + 26,
          child: Stack(
            alignment: Alignment.center,
            children: [
              Container(
                width: widget.size + (widget.isSpeaking ? 22 * t : 10),
                height: widget.size + (widget.isSpeaking ? 22 * t : 10),
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  gradient: RadialGradient(
                    colors: [
                      (widget.isSpeaking ? tokens.brandAccent : tokens.highlight)
                          .withValues(alpha: widget.isSpeaking ? 0.30 : 0.20),
                      Colors.transparent,
                    ],
                  ),
                ),
              ),
              Transform.scale(
                scale: scale,
                child: Image.asset(
                  'assets/images/ai-sphere.png',
                  width: widget.size,
                  height: widget.size,
                  fit: BoxFit.contain,
                ),
              ),
              if (widget.isLoading)
                SizedBox(
                  width: widget.size + 10,
                  height: widget.size + 10,
                  child: CircularProgressIndicator(
                    strokeWidth: 2,
                    color: tokens.brandAccent,
                  ),
                ),
            ],
          ),
        );
      },
    );
  }
}

/// Studio product photo widget using bundled official Eva assets.
class ProductStudioImage extends StatelessWidget {
  final String? imageUrl;
  final double height;
  final double? width;
  final BorderRadius? borderRadius;

  const ProductStudioImage({
    super.key,
    required this.imageUrl,
    this.height = 140,
    this.width,
    this.borderRadius,
  });

  @override
  Widget build(BuildContext context) {
    final tokens = EvalyzerTokens.of(context);
    final bundled = ApiConfig.resolveBundledProductAsset(imageUrl);
    final radius = borderRadius ?? BorderRadius.circular(18);
    return Container(
      height: height,
      width: width,
      decoration: BoxDecoration(
        borderRadius: radius,
        gradient: LinearGradient(
          begin: Alignment.topCenter,
          end: Alignment.bottomCenter,
          colors: [
            tokens.studioFrame.withValues(alpha: 0.85),
            tokens.isNight ? tokens.canvas.withValues(alpha: 0.9) : Colors.white.withValues(alpha: 0.92),
          ],
        ),
      ),
      padding: const EdgeInsets.all(10),
      child: bundled != null
          ? Image.asset(bundled, fit: BoxFit.contain)
          : Image.network(
              ApiConfig.resolveNetworkProductUrl(imageUrl),
              fit: BoxFit.contain,
              errorBuilder: (_, _, _) => Icon(
                Icons.spa_outlined,
                size: 40,
                color: tokens.brandAccent,
              ),
            ),
    );
  }
}

class PrimaryPillButton extends StatelessWidget {
  final String label;
  final IconData? icon;
  final VoidCallback? onPressed;
  final bool loading;
  final double height;

  const PrimaryPillButton({
    super.key,
    required this.label,
    this.icon,
    this.onPressed,
    this.loading = false,
    this.height = 50,
  });

  @override
  Widget build(BuildContext context) {
    final tokens = EvalyzerTokens.of(context);
    return EvalyzerPressable(
      child: SizedBox(
        height: height,
        child: ElevatedButton(
          onPressed: loading ? null : onPressed,
          style: ElevatedButton.styleFrom(
            backgroundColor: tokens.navPillBg,
            foregroundColor: tokens.navPillFg,
            disabledBackgroundColor: tokens.navPillBg.withValues(alpha: 0.45),
            elevation: 0,
            shape: const StadiumBorder(),
            padding: const EdgeInsets.symmetric(horizontal: 22),
          ),
          child: loading
              ? SizedBox(
                  width: 18,
                  height: 18,
                  child: CircularProgressIndicator(strokeWidth: 2, color: tokens.navPillFg),
                )
              : Row(
                  mainAxisSize: MainAxisSize.min,
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    if (icon != null) ...[
                      Icon(
                        icon,
                        size: 18,
                        color: tokens.isNight ? tokens.navPillFg : tokens.highlight,
                      ),
                      const SizedBox(width: 8),
                    ],
                    Flexible(
                      child: Text(
                        label,
                        overflow: TextOverflow.ellipsis,
                        style: TextStyle(
                          fontWeight: FontWeight.w700,
                          fontSize: 13.5,
                          color: tokens.navPillFg,
                        ),
                      ),
                    ),
                  ],
                ),
        ),
      ),
    );
  }
}

/// Tactile press scale micro-interaction that never blocks child taps.
class EvalyzerPressable extends StatefulWidget {
  const EvalyzerPressable({super.key, required this.child, this.pressedScale = 0.975});

  final Widget child;
  final double pressedScale;

  @override
  State<EvalyzerPressable> createState() => _EvalyzerPressableState();
}

class _EvalyzerPressableState extends State<EvalyzerPressable> {
  bool _pressed = false;

  @override
  Widget build(BuildContext context) {
    final disableMotion = MediaQuery.maybeDisableAnimationsOf(context) ?? false;
    if (disableMotion) return widget.child;

    return Listener(
      onPointerDown: (_) => setState(() => _pressed = true),
      onPointerUp: (_) => setState(() => _pressed = false),
      onPointerCancel: (_) => setState(() => _pressed = false),
      child: AnimatedScale(
        scale: _pressed ? widget.pressedScale : 1.0,
        duration: const Duration(milliseconds: 110),
        curve: Curves.easeOutCubic,
        child: widget.child,
      ),
    );
  }
}

/// Staggered fade + upward entrance animation inside a RepaintBoundary.
class EvalyzerReveal extends StatefulWidget {
  const EvalyzerReveal({super.key, required this.child, this.index = 0, this.offsetY = 10});

  final Widget child;
  final int index;
  final double offsetY;

  @override
  State<EvalyzerReveal> createState() => _EvalyzerRevealState();
}

class _EvalyzerRevealState extends State<EvalyzerReveal> with SingleTickerProviderStateMixin {
  late final AnimationController _ctrl;
  late final CurvedAnimation _curved;

  @override
  void initState() {
    super.initState();
    final clamped = math.min(widget.index, 7);
    _ctrl = AnimationController(
      vsync: this,
      duration: Duration(milliseconds: 190 + clamped * 28),
    );
    _curved = CurvedAnimation(parent: _ctrl, curve: Curves.easeOutCubic);
    _ctrl.forward();
  }

  @override
  void dispose() {
    _curved.dispose();
    _ctrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final disableMotion = MediaQuery.maybeDisableAnimationsOf(context) ?? false;
    if (disableMotion) return widget.child;

    return RepaintBoundary(
      child: FadeTransition(
        opacity: _curved,
        child: AnimatedBuilder(
          animation: _curved,
          child: widget.child,
          builder: (context, inner) {
            final dy = (1.0 - _curved.value) * widget.offsetY;
            return Transform.translate(offset: Offset(0, dy), child: inner);
          },
        ),
      ),
    );
  }
}

/// Directional smooth tab-switch transition preserving IndexedStack state.
class EvalyzerShellTransition extends StatefulWidget {
  const EvalyzerShellTransition({
    super.key,
    required this.currentIndex,
    required this.child,
  });

  final int currentIndex;
  final Widget child;

  @override
  State<EvalyzerShellTransition> createState() => _EvalyzerShellTransitionState();
}

class _EvalyzerShellTransitionState extends State<EvalyzerShellTransition>
    with SingleTickerProviderStateMixin {
  late final AnimationController _ctrl = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 185),
    value: 1.0,
  );
  late final CurvedAnimation _curved = CurvedAnimation(
    parent: _ctrl,
    curve: Curves.easeOutCubic,
  );
  late final Animation<double> _opacity = Tween<double>(begin: 0.45, end: 1.0).animate(_curved);
  double _slideDir = 1.0;

  @override
  void didUpdateWidget(covariant EvalyzerShellTransition oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.currentIndex != widget.currentIndex) {
      final disableMotion = MediaQuery.maybeDisableAnimationsOf(context) ?? false;
      if (!disableMotion) {
        _slideDir = widget.currentIndex > oldWidget.currentIndex ? 1.0 : -1.0;
        _ctrl.forward(from: 0.0);
      }
    }
  }

  @override
  void dispose() {
    _curved.dispose();
    _ctrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return RepaintBoundary(
      child: FadeTransition(
        opacity: _opacity,
        child: AnimatedBuilder(
          animation: _curved,
          child: widget.child,
          builder: (context, child) {
            final dx = (1.0 - _curved.value) * 9.0 * _slideDir;
            return Transform.translate(offset: Offset(dx, 0), child: child);
          },
        ),
      ),
    );
  }
}

/// Tracks vertical scroll direction to adapt floating bottom dock labels.
class EvalyzerNavScrollTracker extends StatefulWidget {
  const EvalyzerNavScrollTracker({
    super.key,
    required this.currentIndex,
    required this.behavior,
    required this.builder,
  });

  final int currentIndex;
  final EvalyzerNavBarBehavior behavior;
  final Widget Function(BuildContext context, bool showLabels) builder;

  @override
  State<EvalyzerNavScrollTracker> createState() => _EvalyzerNavScrollTrackerState();
}

class _EvalyzerNavScrollTrackerState extends State<EvalyzerNavScrollTracker> {
  static const double _collapseThreshold = 34.0;
  static const double _expandThreshold = 22.0;

  bool _collapsedByScroll = false;
  double _accumulatedDelta = 0.0;

  @override
  void didUpdateWidget(covariant EvalyzerNavScrollTracker oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.currentIndex != widget.currentIndex ||
        oldWidget.behavior != widget.behavior) {
      _collapsedByScroll = false;
      _accumulatedDelta = 0.0;
    }
  }

  bool _onScrollNotification(ScrollNotification notification) {
    if (widget.behavior != EvalyzerNavBarBehavior.adaptive) return false;
    if (notification.metrics.axis != Axis.vertical) return false;

    final pixels = notification.metrics.pixels;
    final maxExtent = notification.metrics.maxScrollExtent;

    if (pixels <= 14.0) {
      _accumulatedDelta = 0.0;
      if (_collapsedByScroll) setState(() => _collapsedByScroll = false);
      return false;
    }

    if (notification is ScrollUpdateNotification) {
      final delta = notification.scrollDelta ?? 0.0;
      if (delta == 0.0 || pixels < 0.0 || (maxExtent > 0.0 && pixels > maxExtent)) {
        return false;
      }
      _accumulatedDelta = (delta > 0 && _accumulatedDelta < 0) || (delta < 0 && _accumulatedDelta > 0)
          ? delta
          : _accumulatedDelta + delta;

      if (_accumulatedDelta > _collapseThreshold && pixels > 28.0 && !_collapsedByScroll) {
        _accumulatedDelta = 0.0;
        setState(() => _collapsedByScroll = true);
      } else if (_accumulatedDelta < -_expandThreshold && _collapsedByScroll) {
        _accumulatedDelta = 0.0;
        setState(() => _collapsedByScroll = false);
      }
    }
    return false;
  }

  @override
  Widget build(BuildContext context) {
    final bool showLabels = switch (widget.behavior) {
      EvalyzerNavBarBehavior.expanded => true,
      EvalyzerNavBarBehavior.compact => false,
      EvalyzerNavBarBehavior.adaptive => !_collapsedByScroll,
    };
    return NotificationListener<ScrollNotification>(
      onNotification: _onScrollNotification,
      child: widget.builder(context, showLabels),
    );
  }
}

/// Bespoke theme preview swatch (135° split disc or Moon crescent disc).
class EvalyzerThemeSwatch extends StatelessWidget {
  const EvalyzerThemeSwatch({
    super.key,
    required this.preset,
    this.size = 28,
  });

  final EvalyzerThemePreset preset;
  final double size;

  @override
  Widget build(BuildContext context) {
    if (preset == EvalyzerThemePreset.moon) {
      return SizedBox(
        width: size,
        height: size,
        child: CustomPaint(painter: _MoonSwatchPainter()),
      );
    }
    return Container(
      width: size,
      height: size,
      decoration: BoxDecoration(
        shape: BoxShape.circle,
        gradient: LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          stops: const [0.49, 0.51],
          colors: [preset.swatchStart, preset.swatchEnd],
        ),
        border: Border.all(color: Colors.black.withValues(alpha: 0.14), width: 1.0),
      ),
    );
  }
}

class _MoonSwatchPainter extends CustomPainter {
  @override
  void paint(Canvas canvas, Size size) {
    final center = Offset(size.width / 2, size.height / 2);
    final r = size.shortestSide / 2;
    canvas.drawCircle(
      center,
      r,
      Paint()
        ..shader = const LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [Color(0xFF0A1124), Color(0xFF1D2F59)],
        ).createShader(Rect.fromCircle(center: center, radius: r)),
    );
    final cRadius = r * 0.48;
    final mCenter = Offset(center.dx + r * 0.04, center.dy + r * 0.04);
    final crescent = Path.combine(
      PathOperation.difference,
      Path()..addOval(Rect.fromCircle(center: mCenter, radius: cRadius)),
      Path()
        ..addOval(
          Rect.fromCircle(
            center: Offset(mCenter.dx - cRadius * 0.42, mCenter.dy - cRadius * 0.25),
            radius: cRadius * 0.88,
          ),
        ),
    );
    canvas.drawPath(crescent, Paint()..color = const Color(0xFFEAF1FF));
    canvas.drawCircle(
      Offset(center.dx - r * 0.36, center.dy - r * 0.34),
      1.6,
      Paint()..color = const Color(0xFFF5B951),
    );
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}
