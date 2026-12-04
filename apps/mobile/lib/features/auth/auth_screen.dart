import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../core/constants/evalyzer_constants.dart';
import '../../core/l10n/app_locale.dart';
import '../../core/network/dio_client.dart';
import '../../core/theme/app_theme.dart';
import '../../core/widgets/glass_widgets.dart';
import 'auth_provider.dart';

enum _AuthTab { login, register, phone }

class AuthScreen extends ConsumerStatefulWidget {
  const AuthScreen({super.key});

  @override
  ConsumerState<AuthScreen> createState() => _AuthScreenState();
}

class _AuthScreenState extends ConsumerState<AuthScreen> {
  _AuthTab _tab = _AuthTab.login;
  bool _submitting = false;
  bool _otpSent = false;
  String? _devOtpHint;

  final _nameCtrl = TextEditingController();
  final _emailCtrl = TextEditingController();
  final _passwordCtrl = TextEditingController();
  final _phoneCtrl = TextEditingController();
  final _otpCtrl = TextEditingController();
  String _region = 'CAIRO';

  @override
  void dispose() {
    _nameCtrl.dispose();
    _emailCtrl.dispose();
    _passwordCtrl.dispose();
    _phoneCtrl.dispose();
    _otpCtrl.dispose();
    super.dispose();
  }

  void _showSnack(String message, {bool isError = false}) {
    if (!mounted) return;
    final tokens = EvalyzerTokens.of(context);
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        behavior: SnackBarBehavior.floating,
        backgroundColor: isError ? tokens.alertFg : tokens.navPillBg,
        content: Text(
          message,
          style: TextStyle(
            color: isError ? (tokens.isNight ? const Color(0xFF181715) : Colors.white) : tokens.navPillFg,
            fontWeight: FontWeight.w600,
          ),
        ),
      ),
    );
  }

  Future<void> _submit() async {
    final isAr = ref.read(localeProvider).languageCode == 'ar';
    setState(() => _submitting = true);
    try {
      final auth = ref.read(authProvider.notifier);
      if (_tab == _AuthTab.login) {
        await auth.login(
          email: _emailCtrl.text.trim(),
          password: _passwordCtrl.text,
        );
      } else if (_tab == _AuthTab.register) {
        await auth.register(
          name: _nameCtrl.text.trim(),
          email: _emailCtrl.text.trim(),
          password: _passwordCtrl.text,
          phone: _phoneCtrl.text.trim(),
          region: _region,
        );
      } else {
        if (!_otpSent) {
          final hint = await auth.requestPhoneOtp(_phoneCtrl.text.trim());
          setState(() {
            _otpSent = true;
            _devOtpHint = hint;
          });
          _showSnack(
            hint != null
                ? (isAr ? 'تم إرسال الكود ($hint)' : 'OTP sent ($hint)')
                : (isAr ? 'تم إرسال كود التحقق' : 'Verification OTP sent'),
          );
          return;
        }
        await auth.loginWithPhone(
          phone: _phoneCtrl.text.trim(),
          otp: _otpCtrl.text.trim(),
          name: _nameCtrl.text.trim(),
        );
      }
    } catch (e) {
      _showSnack(extractApiError(e, isAr: isAr), isError: true);
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  Future<void> _openForgotPassword() async {
    final isAr = ref.read(localeProvider).languageCode == 'ar';
    final emailCtrl = TextEditingController(text: _emailCtrl.text.trim());
    final codeCtrl = TextEditingController();
    final newPassCtrl = TextEditingController();
    bool requested = false;
    String? devHint;

    await showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (ctx) {
        final modalTokens = EvalyzerTokens.of(ctx);
        return StatefulBuilder(
          builder: (ctx, setModalState) => Padding(
            padding: EdgeInsets.only(
              bottom: MediaQuery.of(ctx).viewInsets.bottom + 16,
              left: 16,
              right: 16,
            ),
            child: GlassCard(
              fillColor: modalTokens.glassFillStrong,
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Text(
                    isAr ? 'استعادة كلمة المرور' : 'Reset Password',
                    style: TextStyle(fontSize: 18, fontWeight: FontWeight.w800, color: modalTokens.ink),
                  ),
                  const SizedBox(height: 12),
                  TextField(
                    controller: emailCtrl,
                    keyboardType: TextInputType.emailAddress,
                    decoration: InputDecoration(labelText: isAr ? 'البريد الإلكتروني' : 'Email'),
                  ),
                  if (requested) ...[
                    if (devHint != null) ...[
                      const SizedBox(height: 8),
                      Container(
                        padding: const EdgeInsets.all(10),
                        decoration: BoxDecoration(
                          color: modalTokens.highlightSoft,
                          borderRadius: BorderRadius.circular(12),
                        ),
                        child: Text(
                          isAr ? 'كود التجربة: $devHint' : 'Demo reset code: $devHint',
                          style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700, color: modalTokens.ink),
                        ),
                      ),
                    ],
                  const SizedBox(height: 10),
                  TextField(
                    controller: codeCtrl,
                    decoration: InputDecoration(labelText: isAr ? 'كود الاستعادة' : 'Reset Code'),
                  ),
                  const SizedBox(height: 10),
                  TextField(
                    controller: newPassCtrl,
                    obscureText: true,
                    decoration: InputDecoration(labelText: isAr ? 'كلمة المرور الجديدة' : 'New Password'),
                  ),
                ],
                const SizedBox(height: 16),
                PrimaryPillButton(
                  label: requested
                      ? (isAr ? 'حفظ كلمة المرور' : 'Update Password')
                      : (isAr ? 'إرسال كود الاستعادة' : 'Send Reset Code'),
                  onPressed: () async {
                    try {
                      final auth = ref.read(authProvider.notifier);
                      if (!requested) {
                        final hint = await auth.forgotPassword(emailCtrl.text.trim());
                        setModalState(() {
                          requested = true;
                          devHint = hint;
                        });
                      } else {
                        await auth.resetPassword(
                          email: emailCtrl.text.trim(),
                          resetCode: codeCtrl.text.trim(),
                          newPassword: newPassCtrl.text,
                        );
                        if (ctx.mounted) Navigator.pop(ctx);
                        _showSnack(isAr ? 'تم تحديث كلمة المرور بنجاح' : 'Password updated');
                      }
                    } catch (e) {
                      _showSnack(extractApiError(e, isAr: isAr), isError: true);
                    }
                  },
                ),
              ],
            ),
          ),
        ),
      );
      },
    );
  }

  @override
  Widget build(BuildContext context) {
    final isAr = ref.watch(localeProvider).languageCode == 'ar';
    final tokens = EvalyzerTokens.of(context);
    final s = S.of(isAr);

    return Scaffold(
      body: EditorialBackdrop(
        child: SafeArea(
          child: SingleChildScrollView(
            padding: const EdgeInsets.fromLTRB(20, 14, 20, 28),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                // Top Bar with Language Toggle
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Row(
                      children: [
                        Image.asset('assets/images/ai-sphere.png', width: 34, height: 34),
                        const SizedBox(width: 10),
                        Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(s.appTitle, style: TextStyle(fontWeight: FontWeight.w800, fontSize: 17, color: tokens.ink)),
                            Text(s.subtitle, style: TextStyle(fontSize: 11, color: tokens.inkMuted)),
                          ],
                        ),
                      ],
                    ),
                    Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        GlassCard(
                          padding: const EdgeInsets.all(8),
                          borderRadius: BorderRadius.circular(999),
                          blurSigma: 12,
                          onTap: () => ref.read(themePrefsProvider.notifier).toggleQuickMoon(),
                          child: Icon(
                            EvalyzerTokens.of(context).isMoon && EvalyzerTokens.of(context).isNight
                                ? Icons.wb_sunny_outlined
                                : Icons.nightlight_round,
                            size: 16,
                            color: EvalyzerTokens.of(context).highlight,
                          ),
                        ),
                        const SizedBox(width: 8),
                        GlassCard(
                          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
                          borderRadius: BorderRadius.circular(999),
                          blurSigma: 12,
                          onTap: () => ref.read(localeProvider.notifier).toggle(),
                          child: Row(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              Icon(Icons.language, size: 15, color: EvalyzerTokens.of(context).brandAccent),
                              const SizedBox(width: 6),
                              Text(
                                isAr ? 'English' : 'العربية',
                                style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w600),
                              ),
                            ],
                          ),
                        ),
                      ],
                    ),
                  ],
                ),

                const SizedBox(height: 22),

                // Warm Editorial Intro
                Center(
                  child: Column(
                    children: [
                      const JuliaOrb(size: 86),
                      const SizedBox(height: 10),
                      Text(
                        isAr ? 'أهلاً بكِ في إيفالايزر' : 'Welcome to Evalyzer',
                        style: const TextStyle(fontSize: 28, fontWeight: FontWeight.w800),
                      ),
                      const SizedBox(height: 6),
                      Text(
                        isAr
                            ? 'سجّل الدخول أو أنشئ حسابك لتبدأ استشارتك مع جوليا وتظهر لك المنتجات الآمنة والصيدليات القريبة.'
                            : 'Sign in or create your account to consult Julia and unlock allergen-safe formulations near you.',
                        textAlign: TextAlign.center,
                        style: TextStyle(fontSize: 13.5, color: tokens.inkMuted, height: 1.5),
                      ),
                    ],
                  ),
                ),

                const SizedBox(height: 22),

                // Frosted Auth Card
                GlassCard(
                  padding: const EdgeInsets.all(20),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      // Segmented Pill Switcher
                      Container(
                        padding: const EdgeInsets.all(4),
                        decoration: BoxDecoration(
                          color: tokens.studioFrame.withValues(alpha: tokens.isNight ? 0.94 : 0.85),
                          borderRadius: BorderRadius.circular(999),
                          border: Border.all(color: tokens.hairline),
                        ),
                        child: Row(
                          children: [
                            _SegmentChip(
                              label: s.signIn,
                              active: _tab == _AuthTab.login,
                              onTap: () => setState(() => _tab = _AuthTab.login),
                            ),
                            _SegmentChip(
                              label: s.createAccount,
                              active: _tab == _AuthTab.register,
                              onTap: () => setState(() => _tab = _AuthTab.register),
                            ),
                            _SegmentChip(
                              label: s.mobileOtp,
                              active: _tab == _AuthTab.phone,
                              onTap: () => setState(() {
                                _tab = _AuthTab.phone;
                                _otpSent = false;
                              }),
                            ),
                          ],
                        ),
                      ),

                      const SizedBox(height: 18),

                      if (_tab == _AuthTab.register || _tab == _AuthTab.phone) ...[
                        TextField(
                          controller: _nameCtrl,
                          decoration: InputDecoration(
                            labelText: _tab == _AuthTab.phone
                                ? (isAr ? 'الاسم (للحسابات الجديدة)' : 'Name (for new accounts)')
                                : s.fullName,
                            prefixIcon: const Icon(Icons.person_outline, size: 20),
                          ),
                        ),
                        const SizedBox(height: 12),
                      ],

                      if (_tab == _AuthTab.phone) ...[
                        TextField(
                          controller: _phoneCtrl,
                          keyboardType: TextInputType.phone,
                          textDirection: TextDirection.ltr,
                          onChanged: (_) => setState(() => _otpSent = false),
                          decoration: InputDecoration(
                            labelText: s.phone,
                            hintText: '010 1234 5678',
                            prefixIcon: const Icon(Icons.phone_outlined, size: 20),
                          ),
                        ),
                        if (_otpSent) ...[
                          const SizedBox(height: 12),
                          if (_devOtpHint != null)
                            Padding(
                              padding: const EdgeInsets.only(bottom: 10),
                              child: Container(
                                padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 9),
                                decoration: BoxDecoration(
                                  color: tokens.highlightSoft,
                                  borderRadius: BorderRadius.circular(14),
                                ),
                                child: Text(
                                  isAr ? 'كود التحقق التجريبي: $_devOtpHint' : 'Demo OTP: $_devOtpHint',
                                  style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700, color: tokens.ink),
                                ),
                              ),
                            ),
                          TextField(
                            controller: _otpCtrl,
                            keyboardType: TextInputType.number,
                            textDirection: TextDirection.ltr,
                            decoration: InputDecoration(
                              labelText: isAr ? 'كود التحقق (6 أرقام)' : '6-Digit OTP',
                              prefixIcon: const Icon(Icons.verified_user_outlined, size: 20),
                            ),
                          ),
                        ],
                      ] else ...[
                        TextField(
                          controller: _emailCtrl,
                          keyboardType: TextInputType.emailAddress,
                          textDirection: TextDirection.ltr,
                          decoration: InputDecoration(
                            labelText: s.email,
                            hintText: 'sara@evalyzer.com',
                            prefixIcon: const Icon(Icons.mail_outline, size: 20),
                          ),
                        ),
                        const SizedBox(height: 12),
                        TextField(
                          controller: _passwordCtrl,
                          obscureText: true,
                          decoration: InputDecoration(
                            labelText: s.password,
                            prefixIcon: const Icon(Icons.lock_outline, size: 20),
                          ),
                        ),
                      ],

                      if (_tab == _AuthTab.register) ...[
                        const SizedBox(height: 12),
                        TextField(
                          controller: _phoneCtrl,
                          keyboardType: TextInputType.phone,
                          textDirection: TextDirection.ltr,
                          decoration: InputDecoration(
                            labelText: isAr ? 'رقم الموبايل (اختياري)' : 'Phone (Optional)',
                            prefixIcon: const Icon(Icons.phone_outlined, size: 20),
                          ),
                        ),
                        const SizedBox(height: 12),
                        DropdownButtonFormField<String>(
                          initialValue: _region,
                          dropdownColor: tokens.isNight ? tokens.studioFrame : Colors.white,
                          style: TextStyle(color: tokens.ink, fontSize: 14),
                          decoration: InputDecoration(
                            labelText: s.region,
                            prefixIcon: const Icon(Icons.location_on_outlined, size: 20),
                          ),
                          items: kEgyptRegions
                              .map(
                                (r) => DropdownMenuItem(
                                  value: r.code,
                                  child: Text(isAr ? r.labelAr : r.labelEn),
                                ),
                              )
                              .toList(),
                          onChanged: (v) {
                            if (v != null) setState(() => _region = v);
                          },
                        ),
                      ],

                      if (_tab == _AuthTab.login) ...[
                        const SizedBox(height: 8),
                        Align(
                          alignment: AlignmentDirectional.centerEnd,
                          child: TextButton(
                            onPressed: _openForgotPassword,
                            child: Text(
                              isAr ? 'نسيت كلمة المرور؟' : 'Forgot password?',
                              style: TextStyle(color: tokens.brandAccent, fontSize: 12.5, fontWeight: FontWeight.w600),
                            ),
                          ),
                        ),
                      ] else
                        const SizedBox(height: 18),

                      PrimaryPillButton(
                        loading: _submitting,
                        icon: Icons.arrow_forward_rounded,
                        label: _tab == _AuthTab.login
                            ? s.signIn
                            : _tab == _AuthTab.register
                                ? (isAr ? 'إنشاء الحساب والانتقال لجوليا' : 'Create Account & Meet Julia')
                                : (_otpSent
                                    ? (isAr ? 'تأكيد الدخول' : 'Verify & Sign In')
                                    : (isAr ? 'إرسال كود التحقق' : 'Send OTP Code')),
                        onPressed: _submit,
                      ),
                    ],
                  ),
                ),

                const SizedBox(height: 16),

                // Quick Demo Account Helper
                GlassCard(
                  padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
                  child: Row(
                    children: [
                      Icon(Icons.info_outline, size: 18, color: tokens.brandAccent),
                      const SizedBox(width: 10),
                      Expanded(
                        child: Text(
                          isAr
                              ? 'حساب تجريبي جاهز: sara@evalyzer.com / Password123!'
                              : 'Demo account: sara@evalyzer.com / Password123!',
                          style: TextStyle(fontSize: 12, color: tokens.inkMuted),
                        ),
                      ),
                      TextButton(
                        onPressed: () {
                          setState(() {
                            _tab = _AuthTab.login;
                            _emailCtrl.text = 'sara@evalyzer.com';
                            _passwordCtrl.text = 'Password123!';
                          });
                        },
                        child: Text(
                          isAr ? 'تعبئة' : 'Fill',
                          style: TextStyle(color: tokens.brandAccent, fontWeight: FontWeight.w700, fontSize: 12),
                        ),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _SegmentChip extends StatelessWidget {
  final String label;
  final bool active;
  final VoidCallback onTap;

  const _SegmentChip({required this.label, required this.active, required this.onTap});

  @override
  Widget build(BuildContext context) {
    final tokens = EvalyzerTokens.of(context);
    return Expanded(
      child: GestureDetector(
        onTap: onTap,
        child: AnimatedContainer(
          duration: const Duration(milliseconds: 180),
          padding: const EdgeInsets.symmetric(vertical: 10),
          decoration: BoxDecoration(
            color: active ? tokens.navPillBg : Colors.transparent,
            borderRadius: BorderRadius.circular(999),
          ),
          child: Text(
            label,
            textAlign: TextAlign.center,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: TextStyle(
              fontSize: 12,
              fontWeight: FontWeight.w700,
              color: active ? tokens.navPillFg : tokens.inkMuted,
            ),
          ),
        ),
      ),
    );
  }
}
