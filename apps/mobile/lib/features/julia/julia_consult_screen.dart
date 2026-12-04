import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:image_picker/image_picker.dart';
import '../../core/constants/evalyzer_constants.dart';
import '../../core/l10n/app_locale.dart';
import '../../core/location/location_service.dart';
import '../../core/network/dio_client.dart';
import '../../core/theme/app_theme.dart';
import '../../core/widgets/glass_widgets.dart';
import '../auth/auth_provider.dart';
import '../products/safe_products_provider.dart';
import '../routine/home_routine_screen.dart';
import 'julia_voice_service.dart';

class JuliaConsultScreen extends ConsumerStatefulWidget {
  const JuliaConsultScreen({super.key});

  @override
  ConsumerState<JuliaConsultScreen> createState() => _JuliaConsultScreenState();
}

class _JuliaConsultScreenState extends ConsumerState<JuliaConsultScreen> {
  late final JuliaVoiceService _voice;
  final ImagePicker _picker = ImagePicker();

  int _step = 0; // 0: Welcome/Camera, 1: SkinType, 2: SkinConcerns, 3: Hair, 4: Allergies, 5: Goals & Location
  bool _loadingIngredients = true;
  bool _submitting = false;
  bool _checkingPhoto = false;
  bool _voiceMuted = false;

  String? _confirmedNotice;
  List<String> _awarenessNotes = [];

  String _skinType = 'COMBINATION';
  final Set<String> _skinConcerns = {'PORES'};
  String _hairType = 'WAVY';
  final Set<String> _hairConcerns = {'HAIR_FALL'};
  bool _isSensitive = false;
  List<AppIngredient> _ingredients = [];
  final Set<String> _avoidIngredientIds = {};
  final Set<String> _goals = {'HYDRATION', 'BRIGHTENING'};
  String _region = 'CAIRO';

  @override
  void initState() {
    super.initState();
    _voice = JuliaVoiceService(ref.read(dioProvider));
    _voice.addListener(_onVoiceChanged);

    final user = ref.read(authProvider).user;
    if (user != null) {
      _region = user.region;
      for (final a in user.allergies) {
        _avoidIngredientIds.add(a.id);
      }
      final prev = user.latestSkinProfile;
      if (prev != null) {
        _skinType = prev.skinType;
        _hairType = prev.hairType;
        _isSensitive = prev.isSensitive;
        _skinConcerns
          ..clear()
          ..addAll(prev.skinConcerns);
        _hairConcerns
          ..clear()
          ..addAll(prev.hairConcerns);
        _goals
          ..clear()
          ..addAll(prev.goals);
        _avoidIngredientIds.addAll(prev.avoidIngredientIds);
      }
    }

    _fetchIngredients();
    Future.microtask(_initVoiceAndGreet);
  }

  void _onVoiceChanged() {
    if (mounted) setState(() {});
  }

  Future<void> _initVoiceAndGreet() async {
    final isAr = ref.read(localeProvider).languageCode == 'ar';
    await _voice.connect(isAr: isAr);
    if (!mounted || _voiceMuted) return;
    await _voice.speak(S.of(isAr).juliaGreeting, isAr: isAr);
  }

  Future<void> _fetchIngredients() async {
    try {
      final res = await ref.read(dioProvider).get('/catalog/ingredients');
      final list = (res.data as List)
          .whereType<Map<String, dynamic>>()
          .map(AppIngredient.fromJson)
          .toList()
        ..sort((a, b) {
          final sa = (a.isCommonAllergen ? 2 : 0) + (a.avoidForSensitive ? 1 : 0);
          final sb = (b.isCommonAllergen ? 2 : 0) + (b.avoidForSensitive ? 1 : 0);
          return sb.compareTo(sa);
        });
      if (mounted) {
        setState(() {
          _ingredients = list;
          _loadingIngredients = false;
        });
      }
    } catch (_) {
      if (mounted) setState(() => _loadingIngredients = false);
    }
  }

  @override
  void dispose() {
    _voice.removeListener(_onVoiceChanged);
    _voice.dispose();
    super.dispose();
  }

  Future<void> _confirmAndAdvance(String summaryAr, String summaryEn, {int? nextStep}) async {
    final isAr = ref.read(localeProvider).languageCode == 'ar';
    final msg = isAr ? 'تمام، سجلت $summaryAr' : 'Got it — $summaryEn';
    setState(() {
      _confirmedNotice = isAr ? summaryAr : summaryEn;
      _step = nextStep ?? (_step + 1).clamp(0, 5);
    });
    if (!_voiceMuted) {
      await _voice.speak(msg, isAr: isAr);
    }
  }

  Future<void> _captureForAwareness({ImageSource source = ImageSource.camera}) async {
    final isAr = ref.read(localeProvider).languageCode == 'ar';
    try {
      final picked = await _picker.pickImage(source: source, maxWidth: 900, imageQuality: 80);
      if (picked == null) return;
      setState(() => _checkingPhoto = true);

      final bytes = await picked.readAsBytes();
      final base64Img = base64Encode(bytes);
      final res = await ref.read(dioProvider).post(
        '/ai/awareness-check',
        data: {'imageBase64': base64Img, 'selectedSkinType': _skinType},
      );
      final obs = (res.data['educationalObservations'] as List? ?? [])
          .whereType<Map<String, dynamic>>()
          .map((e) => (isAr ? e['observationAr'] : e['observationEn'])?.toString() ?? '')
          .where((s) => s.isNotEmpty)
          .toList();
      if (mounted) {
        setState(() {
          _awarenessNotes = obs;
          _step = 1;
        });
        if (!_voiceMuted && obs.isNotEmpty) {
          await _voice.speak(obs.first, isAr: isAr);
        }
      }
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(extractApiError(e, isAr: isAr))),
      );
    } finally {
      if (mounted) setState(() => _checkingPhoto = false);
    }
  }

  void _applyVoiceAnswer(String spoken) {
    final lower = spoken.toLowerCase();
    final isAr = ref.read(localeProvider).languageCode == 'ar';

    if (_step == 1) {
      if (lower.contains('دهن') || lower.contains('oily')) {
        _skinType = 'OILY';
        _confirmAndAdvance('إن بشرتك دهنية', 'oily skin');
      } else if (lower.contains('جاف') || lower.contains('dry')) {
        _skinType = 'DRY';
        _confirmAndAdvance('إن بشرتك جافة', 'dry skin');
      } else if (lower.contains('مختلط') || lower.contains('comb')) {
        _skinType = 'COMBINATION';
        _confirmAndAdvance('إن بشرتك مختلطة', 'combination skin');
      } else if (lower.contains('عادي') || lower.contains('normal')) {
        _skinType = 'NORMAL';
        _confirmAndAdvance('إن بشرتك عادية', 'normal skin');
      }
    } else if (_step == 4) {
      for (final ing in _ingredients) {
        if (lower.contains(ing.name.toLowerCase()) ||
            lower.contains(ing.nameAr) ||
            (lower.contains('عطر') && ing.name.contains('Fragrance')) ||
            (lower.contains('كحول') && ing.name.contains('Alcohol')) ||
            (lower.contains('سلفات') && ing.name.contains('SLS'))) {
          setState(() => _avoidIngredientIds.add(ing.id));
        }
      }
      _confirmAndAdvance(
        'تم تسجيل المكونات المستبعدة',
        'recorded avoided ingredients',
      );
    } else {
      if (!isAr || lower.contains('next') || lower.contains('التالي') || lower.contains('تمام')) {
        setState(() => _step = (_step + 1).clamp(0, 5));
      }
    }
  }

  Future<void> _submitConsultation() async {
    final isAr = ref.read(localeProvider).languageCode == 'ar';
    setState(() => _submitting = true);
    try {
      final dio = ref.read(dioProvider);

      // 1) Save permanent allergy ingredients & region on user profile
      await dio.put('/auth/profile', data: {
        'region': _region,
        'allergyIngredientIds': _avoidIngredientIds.toList(),
      });

      // 2) Save full Skin/Hair profile + personalized routine in Supabase
      final avoidNames = _ingredients
          .where((i) => _avoidIngredientIds.contains(i.id))
          .map((i) => i.name)
          .toList();

      await dio.post('/recommendations', data: {
        'gender': 'female',
        'ageGroup': '18-29',
        'region': _region,
        'skinType': _skinType,
        'skinConcerns': _skinConcerns.toList(),
        'isSensitive': _isSensitive,
        'hairType': _hairType,
        'hairConcerns': _hairConcerns.toList(),
        'goals': _goals.toList(),
        'avoidIngredientIds': _avoidIngredientIds.toList(),
        'avoidIngredientNames': avoidNames,
        'source': 'PWA',
        'saveRoutine': true,
      });

      // 3) Refresh authenticated user (`hasProfile` is now true!) & invalidate product/routine caches
      await ref.read(authProvider.notifier).refreshMe();
      ref.invalidate(safeProductsProvider);
      ref.invalidate(myRoutinesProvider);

      if (!_voiceMuted) {
        await _voice.speak(
          isAr
              ? 'جهزتلك قائمة المنتجات الآمنة تماماً لبشرتك ومعاها أقرب الصيدليات ليكي!'
              : 'Your allergen-safe product catalog and nearby pharmacies are ready!',
          isAr: isAr,
        );
      }

      if (mounted) context.go('/shell');
    } catch (e) {
      if (!mounted) return;
      final tokens = EvalyzerTokens.of(context);
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          backgroundColor: tokens.alertFg,
          content: Text(
            extractApiError(e, isAr: isAr),
            style: TextStyle(color: tokens.isNight ? const Color(0xFF181715) : Colors.white),
          ),
        ),
      );
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final isAr = ref.watch(localeProvider).languageCode == 'ar';
    final tokens = EvalyzerTokens.of(context);
    final s = S.of(isAr);
    final coordsAsync = ref.watch(locationProvider);

    return Scaffold(
      body: EditorialBackdrop(
        child: SafeArea(
          child: Column(
            children: [
              // Top Step Progress & Voice Bar (Inline, zero covering overlay)
              Padding(
                padding: const EdgeInsets.fromLTRB(16, 12, 16, 8),
                child: Column(
                  children: [
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        if (_step > 0)
                          GlassCard(
                            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 7),
                            borderRadius: BorderRadius.circular(999),
                            onTap: () => setState(() => _step--),
                            child: Row(
                              mainAxisSize: MainAxisSize.min,
                              children: [
                                const Icon(Icons.arrow_back_ios_new, size: 13),
                                const SizedBox(width: 4),
                                Text(isAr ? 'السابق' : 'Back', style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w600)),
                              ],
                            ),
                          )
                        else
                          Text(
                            'Evalyzer · Julia',
                            style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 15),
                          ),
                        Row(
                          children: [
                            // Voice Mute / Unmute Toggle
                            GlassCard(
                              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 7),
                              borderRadius: BorderRadius.circular(999),
                              fillColor: _voiceMuted ? tokens.glassFill : tokens.safeBg.withValues(alpha: 0.92),
                              onTap: () async {
                                setState(() => _voiceMuted = !_voiceMuted);
                                if (_voiceMuted) {
                                  await _voice.disconnect();
                                } else {
                                  await _voice.connect(isAr: isAr);
                                }
                              },
                              child: Row(
                                mainAxisSize: MainAxisSize.min,
                                children: [
                                  Icon(
                                    _voiceMuted ? Icons.volume_off_outlined : Icons.volume_up_outlined,
                                    size: 15,
                                    color: _voiceMuted ? tokens.inkMuted : tokens.safeFg,
                                  ),
                                  const SizedBox(width: 5),
                                  Text(
                                    _voiceMuted
                                        ? (isAr ? 'الصوت مكتوم' : 'Muted')
                                        : (_voice.liveMode == 'GEMINI_LIVE_WS' ? 'Gemini Live' : (isAr ? 'صوت جوليا' : 'Julia Audio')),
                                    style: TextStyle(
                                      fontSize: 11.5,
                                      fontWeight: FontWeight.w700,
                                      color: _voiceMuted ? tokens.inkMuted : tokens.safeFg,
                                    ),
                                  ),
                                ],
                              ),
                            ),
                            const SizedBox(width: 8),
                            // Mic Speak Answer Button
                            GlassCard(
                              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 7),
                              borderRadius: BorderRadius.circular(999),
                              fillColor: _voice.isListening ? tokens.brandSoft : tokens.glassFill,
                              onTap: () async {
                                if (_voice.isListening) {
                                  await _voice.stopListening();
                                } else {
                                  await _voice.startListening(
                                    isAr: isAr,
                                    onResult: _applyVoiceAnswer,
                                  );
                                }
                              },
                              child: Icon(
                                _voice.isListening ? Icons.mic : Icons.mic_none,
                                size: 17,
                                color: _voice.isListening ? tokens.brandAccent : tokens.ink,
                              ),
                            ),
                          ],
                        ),
                      ],
                    ),
                    const SizedBox(height: 12),
                    ClipRRect(
                      borderRadius: BorderRadius.circular(999),
                      child: LinearProgressIndicator(
                        value: (_step + 1) / 6,
                        minHeight: 5,
                        backgroundColor: tokens.hairline,
                        valueColor: AlwaysStoppedAnimation<Color>(tokens.brandAccent),
                      ),
                    ),
                  ],
                ),
              ),

              if (_confirmedNotice != null && _step > 0)
                Padding(
                  padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 4),
                  child: Container(
                    padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 7),
                    decoration: BoxDecoration(
                      color: tokens.safeBg,
                      borderRadius: BorderRadius.circular(999),
                      border: Border.all(color: tokens.safeFg.withValues(alpha: 0.35)),
                    ),
                    child: Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Icon(Icons.check_circle, size: 15, color: tokens.safeFg),
                        const SizedBox(width: 6),
                        Flexible(
                          child: Text(
                            isAr ? 'جوليا أكدت اختيارك: $_confirmedNotice' : 'Julia confirmed: $_confirmedNotice',
                            overflow: TextOverflow.ellipsis,
                            style: TextStyle(fontSize: 11.5, fontWeight: FontWeight.w700, color: tokens.safeFg),
                          ),
                        ),
                      ],
                    ),
                  ),
                ),

              // Step Body
              Expanded(
                child: SingleChildScrollView(
                  padding: const EdgeInsets.fromLTRB(20, 10, 20, 28),
                  child: _buildStepBody(context, isAr, s, coordsAsync),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildStepBody(
    BuildContext context,
    bool isAr,
    S s,
    AsyncValue<UserCoords?> coordsAsync,
  ) {
    final tokens = EvalyzerTokens.of(context);
    switch (_step) {
      case 0:
        return Column(
          children: [
            const SizedBox(height: 12),
            JuliaOrb(size: 128, isSpeaking: _voice.isSpeaking, isLoading: _voice.isLoading || _checkingPhoto),
            const SizedBox(height: 18),
            Text(
              isAr ? 'أهلاً بيك يا صديقتي' : 'Let’s personalize your care',
              style: TextStyle(fontSize: 26, fontWeight: FontWeight.w800, color: tokens.ink),
            ),
            const SizedBox(height: 10),
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 10),
              child: Text(
                s.juliaGreeting,
                textAlign: TextAlign.center,
                style: TextStyle(fontSize: 15, color: tokens.inkMuted, height: 1.6),
              ),
            ),
            const SizedBox(height: 24),
            GlassCard(
              padding: const EdgeInsets.all(20),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Row(
                    children: [
                      Container(
                        padding: const EdgeInsets.all(10),
                        decoration: BoxDecoration(
                          color: tokens.brandSoft,
                          borderRadius: BorderRadius.circular(14),
                        ),
                        child: Icon(Icons.camera_alt_outlined, color: tokens.brandAccent),
                      ),
                      const SizedBox(width: 12),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              isAr ? 'فحص سريع بالكاميرا (اختياري)' : 'Quick Camera Check (Optional)',
                              style: TextStyle(fontWeight: FontWeight.w700, fontSize: 14, color: tokens.ink),
                            ),
                            Text(
                              isAr
                                  ? 'صورة لحظية للتوعية فقط ولا يتم حفظها نهائياً'
                                  : 'Transient visual cue only — never stored on servers',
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
                          onPressed: _checkingPhoto ? null : () => _captureForAwareness(source: ImageSource.camera),
                          icon: const Icon(Icons.photo_camera_outlined, size: 18),
                          label: Text(isAr ? 'التقاط صورة' : 'Camera'),
                        ),
                      ),
                      const SizedBox(width: 10),
                      Expanded(
                        child: OutlinedButton.icon(
                          onPressed: _checkingPhoto ? null : () => _captureForAwareness(source: ImageSource.gallery),
                          icon: const Icon(Icons.photo_library_outlined, size: 18),
                          label: Text(isAr ? 'المعرض' : 'Gallery'),
                        ),
                      ),
                    ],
                  ),
                ],
              ),
            ),
            const SizedBox(height: 18),
            SizedBox(
              width: double.infinity,
              child: PrimaryPillButton(
                label: isAr ? 'ابدأ الأسئلة مباشرة' : 'Start Questions Directly',
                icon: Icons.arrow_forward_rounded,
                onPressed: () => setState(() => _step = 1),
              ),
            ),
          ],
        );

      case 1:
        return Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Center(child: JuliaOrb(size: 84, isSpeaking: _voice.isSpeaking)),
            const SizedBox(height: 14),
            Text(
              isAr ? 'إيه طبيعة بشرتك؟' : 'What is your skin type?',
              textAlign: TextAlign.center,
              style: TextStyle(fontSize: 23, fontWeight: FontWeight.w800, color: tokens.ink),
            ),
            if (_awarenessNotes.isNotEmpty) ...[
              const SizedBox(height: 10),
              GlassCard(
                fillColor: tokens.brandSoft,
                padding: const EdgeInsets.all(12),
                child: Text(
                  _awarenessNotes.first,
                  textAlign: TextAlign.center,
                  style: TextStyle(fontSize: 12.5, color: tokens.brandAccent, fontWeight: FontWeight.w600),
                ),
              ),
            ],
            const SizedBox(height: 18),
            GridView.count(
              shrinkWrap: true,
              physics: const NeverScrollableScrollPhysics(),
              crossAxisCount: 2,
              mainAxisSpacing: 12,
              crossAxisSpacing: 12,
              childAspectRatio: 1.25,
              children: kSkinTypes.map((opt) {
                final selected = _skinType == opt.code;
                return GlassCard(
                  fillColor: selected ? tokens.brandSoft : tokens.glassFill,
                  borderSide: BorderSide(
                    color: selected ? tokens.brandAccent : tokens.glassBorder,
                    width: selected ? 1.8 : 1,
                  ),
                  onTap: () {
                    setState(() => _skinType = opt.code);
                    _confirmAndAdvance('إن بشرتك ${opt.labelAr}', '${opt.labelEn} skin');
                  },
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      Text(
                        isAr ? opt.labelAr : opt.labelEn,
                        style: TextStyle(
                          fontSize: 16,
                          fontWeight: FontWeight.w800,
                          color: selected ? tokens.brandAccent : tokens.ink,
                        ),
                      ),
                      const SizedBox(height: 4),
                      Text(
                        isAr ? (opt.descAr ?? '') : (opt.descEn ?? ''),
                        style: TextStyle(fontSize: 12, color: tokens.inkMuted),
                      ),
                    ],
                  ),
                );
              }).toList(),
            ),
          ],
        );

      case 2:
        return Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Center(child: JuliaOrb(size: 80, isSpeaking: _voice.isSpeaking)),
            const SizedBox(height: 12),
            Text(
              isAr ? 'إيه المشاكل اللي حابة تعالجيها في بشرتك؟' : 'Which skin concerns would you like to target?',
              textAlign: TextAlign.center,
              style: TextStyle(fontSize: 22, fontWeight: FontWeight.w800, color: tokens.ink),
            ),
            const SizedBox(height: 16),
            Wrap(
              spacing: 10,
              runSpacing: 10,
              alignment: WrapAlignment.center,
              children: kSkinConcerns.map((c) {
                final selected = _skinConcerns.contains(c.code);
                return FilterChip(
                  selected: selected,
                  label: Text(isAr ? c.labelAr : c.labelEn),
                  selectedColor: tokens.navPillBg,
                  checkmarkColor: tokens.navPillFg,
                  backgroundColor: tokens.isNight ? tokens.studioFrame : Colors.white.withValues(alpha: 0.82),
                  side: BorderSide(color: selected ? tokens.navPillBg : tokens.hairline),
                  labelStyle: TextStyle(
                    fontWeight: FontWeight.w600,
                    color: selected ? tokens.navPillFg : tokens.ink,
                  ),
                  onSelected: (v) {
                    setState(() {
                      if (v) {
                        _skinConcerns.add(c.code);
                      } else {
                        _skinConcerns.remove(c.code);
                      }
                    });
                  },
                );
              }).toList(),
            ),
            const SizedBox(height: 26),
            PrimaryPillButton(
              label: isAr ? 'التالي' : 'Next',
              icon: Icons.arrow_forward_rounded,
              onPressed: () => _confirmAndAdvance(
                'تم تسجيل احتياجات البشرة',
                'skin concerns noted',
              ),
            ),
          ],
        );

      case 3:
        return Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Center(child: JuliaOrb(size: 76, isSpeaking: _voice.isSpeaking)),
            const SizedBox(height: 10),
            Text(
              isAr ? 'طبيعة شعرك ومشاكله' : 'Your Hair Type & Concerns',
              textAlign: TextAlign.center,
              style: TextStyle(fontSize: 22, fontWeight: FontWeight.w800, color: tokens.ink),
            ),
            const SizedBox(height: 14),
            GridView.count(
              shrinkWrap: true,
              physics: const NeverScrollableScrollPhysics(),
              crossAxisCount: 2,
              mainAxisSpacing: 10,
              crossAxisSpacing: 10,
              childAspectRatio: 2.3,
              children: kHairTypes.map((h) {
                final selected = _hairType == h.code;
                return GlassCard(
                  padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
                  fillColor: selected ? tokens.brandSoft : tokens.glassFill,
                  borderSide: BorderSide(color: selected ? tokens.brandAccent : tokens.glassBorder, width: selected ? 1.8 : 1),
                  onTap: () => setState(() => _hairType = h.code),
                  child: Center(
                    child: Text(
                      isAr ? h.labelAr : h.labelEn,
                      style: TextStyle(
                        fontWeight: FontWeight.w700,
                        color: selected ? tokens.brandAccent : tokens.ink,
                      ),
                    ),
                  ),
                );
              }).toList(),
            ),
            const SizedBox(height: 16),
            Wrap(
              spacing: 8,
              runSpacing: 8,
              alignment: WrapAlignment.center,
              children: kHairConcerns.map((hc) {
                final selected = _hairConcerns.contains(hc.code);
                return FilterChip(
                  selected: selected,
                  label: Text(isAr ? hc.labelAr : hc.labelEn),
                  selectedColor: tokens.navPillBg,
                  checkmarkColor: tokens.navPillFg,
                  backgroundColor: tokens.isNight ? tokens.studioFrame : Colors.white.withValues(alpha: 0.82),
                  side: BorderSide(color: selected ? tokens.navPillBg : tokens.hairline),
                  labelStyle: TextStyle(
                    color: selected ? tokens.navPillFg : tokens.ink,
                    fontWeight: FontWeight.w600,
                  ),
                  onSelected: (v) {
                    setState(() {
                      if (v) {
                        _hairConcerns.add(hc.code);
                      } else {
                        _hairConcerns.remove(hc.code);
                      }
                    });
                  },
                );
              }).toList(),
            ),
            const SizedBox(height: 24),
            PrimaryPillButton(
              label: isAr ? 'التالي' : 'Next',
              icon: Icons.arrow_forward_rounded,
              onPressed: () => _confirmAndAdvance('طبيعة ومشاكل شعرك', 'hair profile saved'),
            ),
          ],
        );

      case 4:
        return Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Center(child: JuliaOrb(size: 72, isSpeaking: _voice.isSpeaking)),
            const SizedBox(height: 10),
            Text(
              isAr ? 'مسببات الحساسية والمكونات المستبعدة' : 'Sensitivities & Ingredients to Avoid',
              textAlign: TextAlign.center,
              style: TextStyle(fontSize: 21, fontWeight: FontWeight.w800, color: tokens.ink),
            ),
            const SizedBox(height: 6),
            Text(
              isAr
                  ? 'أي مكون هتختاريه هنا هيتم استبعاد كل المنتجات اللي بتحتوي عليه من قائمتك فوراً'
                  : 'Products containing any selected ingredient will be strictly excluded from your catalog',
              textAlign: TextAlign.center,
              style: TextStyle(fontSize: 12.5, color: tokens.inkMuted),
            ),
            const SizedBox(height: 14),
            GlassCard(
              padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
              child: SwitchListTile.adaptive(
                contentPadding: EdgeInsets.zero,
                value: _isSensitive,
                activeTrackColor: tokens.brandAccent,
                title: Text(
                  isAr ? 'بشرتي حساسة وسريعة التهيج' : 'My skin is sensitive',
                  style: TextStyle(fontWeight: FontWeight.w700, fontSize: 14, color: tokens.ink),
                ),
                subtitle: Text(
                  isAr ? 'يستبعد العطور والكحول والتركيبات القوية تلقائياً' : 'Automatically excludes fragrance, alcohol & strong acids',
                  style: TextStyle(fontSize: 12, color: tokens.inkMuted),
                ),
                onChanged: (v) => setState(() => _isSensitive = v),
              ),
            ),
            const SizedBox(height: 14),
            if (_loadingIngredients)
              const Center(child: Padding(padding: EdgeInsets.all(24), child: CircularProgressIndicator()))
            else
              Wrap(
                spacing: 8,
                runSpacing: 8,
                children: _ingredients.map((ing) {
                  final chosen = _avoidIngredientIds.contains(ing.id);
                  return FilterChip(
                    selected: chosen,
                    avatar: ing.isCommonAllergen && !chosen
                        ? CircleAvatar(backgroundColor: tokens.highlight, radius: 4)
                        : null,
                    label: Text(isAr ? ing.nameAr : ing.name),
                    selectedColor: const Color(0xFFBE123C),
                    checkmarkColor: Colors.white,
                    backgroundColor: ing.isCommonAllergen
                        ? tokens.highlightSoft
                        : (tokens.isNight ? tokens.studioFrame : Colors.white.withValues(alpha: 0.82)),
                    side: BorderSide(color: chosen ? const Color(0xFFBE123C) : tokens.hairline),
                    labelStyle: TextStyle(
                      fontSize: 12,
                      fontWeight: FontWeight.w600,
                      color: chosen ? Colors.white : tokens.ink,
                    ),
                    onSelected: (v) {
                      setState(() {
                        if (v) {
                          _avoidIngredientIds.add(ing.id);
                        } else {
                          _avoidIngredientIds.remove(ing.id);
                        }
                      });
                    },
                  );
                }).toList(),
              ),
            const SizedBox(height: 22),
            PrimaryPillButton(
              label: isAr ? 'التالي' : 'Next',
              icon: Icons.arrow_forward_rounded,
              onPressed: () => _confirmAndAdvance(
                _isSensitive ? 'حساسية البشرة والمكونات المستبعدة' : 'قائمة المكونات المستبعدة',
                'allergy preferences',
              ),
            ),
          ],
        );

      case 5:
      default:
        final hasGps = coordsAsync.valueOrNull != null;
        return Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Center(child: JuliaOrb(size: 76, isSpeaking: _voice.isSpeaking)),
            const SizedBox(height: 10),
            Text(
              isAr ? 'أهدافك وموقعك لعرض أقرب الصيدليات' : 'Goals & Location for Nearby Pharmacies',
              textAlign: TextAlign.center,
              style: TextStyle(fontSize: 21, fontWeight: FontWeight.w800, color: tokens.ink),
            ),
            const SizedBox(height: 14),
            Wrap(
              spacing: 8,
              runSpacing: 8,
              alignment: WrapAlignment.center,
              children: kBeautyGoals.map((g) {
                final selected = _goals.contains(g.code);
                return FilterChip(
                  selected: selected,
                  label: Text(isAr ? g.labelAr : g.labelEn),
                  selectedColor: tokens.navPillBg,
                  checkmarkColor: tokens.navPillFg,
                  backgroundColor: tokens.isNight ? tokens.studioFrame : Colors.white.withValues(alpha: 0.82),
                  side: BorderSide(color: selected ? tokens.navPillBg : tokens.hairline),
                  labelStyle: TextStyle(color: selected ? tokens.navPillFg : tokens.ink, fontWeight: FontWeight.w600),
                  onSelected: (v) {
                    setState(() {
                      if (v) {
                        _goals.add(g.code);
                      } else {
                        _goals.remove(g.code);
                      }
                    });
                  },
                );
              }).toList(),
            ),
            const SizedBox(height: 18),
            GlassCard(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  DropdownButtonFormField<String>(
                    initialValue: _region,
                    dropdownColor: tokens.isNight ? tokens.studioFrame : Colors.white,
                    style: TextStyle(color: tokens.ink, fontSize: 14),
                    decoration: InputDecoration(
                      labelText: s.region,
                      prefixIcon: const Icon(Icons.map_outlined, size: 20),
                    ),
                    items: kEgyptRegions
                        .map((r) => DropdownMenuItem(value: r.code, child: Text(isAr ? r.labelAr : r.labelEn)))
                        .toList(),
                    onChanged: (v) {
                      if (v != null) setState(() => _region = v);
                    },
                  ),
                  const SizedBox(height: 12),
                  OutlinedButton.icon(
                    onPressed: () => ref.read(locationProvider.notifier).requestAndRefresh(),
                    icon: Icon(
                      hasGps ? Icons.my_location : Icons.location_searching,
                      color: hasGps ? tokens.safeFg : tokens.brandAccent,
                      size: 18,
                    ),
                    label: Text(
                      hasGps
                          ? (isAr ? 'تم تحديد موقعك بدقة عبر GPS ✓' : 'GPS Location Active ✓')
                          : (isAr ? 'تفعيل الـ GPS لإظهار أقرب الصيدليات حولي' : 'Enable GPS for Exact Pharmacy Distance'),
                      style: TextStyle(
                        color: hasGps ? tokens.safeFg : tokens.ink,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 22),
            PrimaryPillButton(
              loading: _submitting,
              icon: Icons.check_circle_outline,
              label: isAr ? 'حفظ احتياجاتي وعرض المنتجات الآمنة' : 'Save Profile & Open Safe Catalog',
              onPressed: _submitConsultation,
            ),
          ],
        );
    }
  }
}
