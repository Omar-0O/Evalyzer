import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:flutter/material.dart';
import '../../core/l10n/app_locale.dart';
import '../../core/network/dio_client.dart';
import '../../core/theme/app_theme.dart';
import '../../core/widgets/glass_widgets.dart';
import '../auth/auth_provider.dart';

final _weatherProvider = FutureProvider<Map<String, dynamic>?>((ref) async {
  final region = ref.watch(authProvider).user?.region ?? 'CAIRO';
  try {
    final res = await ref.read(dioProvider).get('/catalog/weather', queryParameters: {'region': region});
    return res.data as Map<String, dynamic>;
  } catch (_) {
    return null;
  }
});

final myRoutinesProvider = FutureProvider<List<Map<String, dynamic>>>((ref) async {
  final user = ref.watch(authProvider).user;
  if (user == null) return [];
  try {
    final res = await ref.read(dioProvider).get('/recommendations/my-routines');
    return (res.data as List).whereType<Map<String, dynamic>>().toList();
  } catch (_) {
    return [];
  }
});

class HomeRoutineScreen extends ConsumerStatefulWidget {
  const HomeRoutineScreen({super.key});

  @override
  ConsumerState<HomeRoutineScreen> createState() => _HomeRoutineScreenState();
}

class _HomeRoutineScreenState extends ConsumerState<HomeRoutineScreen> {
  String _selectedSlot = 'AM'; // AM | PM | HAIR

  @override
  Widget build(BuildContext context) {
    final isAr = ref.watch(localeProvider).languageCode == 'ar';
    final user = ref.watch(authProvider).user;
    final weather = ref.watch(_weatherProvider).valueOrNull;
    final routinesAsync = ref.watch(myRoutinesProvider);
    final tokens = EvalyzerTokens.of(context);

    return ListView(
      padding: const EdgeInsets.fromLTRB(18, 14, 18, 120),
      children: [
        // Greeting & Re-Consult Julia Card
        GlassCard(
          padding: const EdgeInsets.all(18),
          child: Row(
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      isAr
                          ? 'أهلاً يا ${user?.name.split(' ').first ?? ''}'
                          : 'Hello, ${user?.name.split(' ').first ?? ''}',
                      style: TextStyle(fontSize: 22, fontWeight: FontWeight.w800, color: tokens.ink),
                    ),
                    const SizedBox(height: 4),
                    Text(
                      isAr ? 'روتينك اليومي المتوافق مع احتياجاتك' : 'Your personalized daily care schedule',
                      style: TextStyle(fontSize: 12.5, color: tokens.inkMuted),
                    ),
                    const SizedBox(height: 12),
                    PrimaryPillButton(
                      height: 42,
                      icon: Icons.chat_bubble_outline,
                      label: isAr ? 'استشارة جديدة مع جوليا' : 'Re-Consult Julia',
                      onPressed: () => context.go('/julia'),
                    ),
                  ],
                ),
              ),
              const SizedBox(width: 10),
              const JuliaOrb(size: 72),
            ],
          ),
        ),

        const SizedBox(height: 14),

        // Live OpenWeather Care Strip
        if (weather != null)
          GlassCard(
            padding: const EdgeInsets.all(14),
            child: Row(
              children: [
                Container(
                  padding: const EdgeInsets.all(10),
                  decoration: BoxDecoration(
                    color: tokens.highlightSoft,
                    borderRadius: BorderRadius.circular(14),
                  ),
                  child: Icon(Icons.wb_sunny_outlined, color: tokens.highlight),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        '${weather['city']} · ${weather['tempC']}°C · UV ${weather['uvIndex']}',
                        style: TextStyle(fontSize: 12.5, fontWeight: FontWeight.w800, color: tokens.ink),
                      ),
                      const SizedBox(height: 3),
                      Text(
                        (isAr ? weather['advisoryAr'] : weather['advisoryEn'])?.toString() ?? '',
                        style: TextStyle(fontSize: 12, color: tokens.inkMuted, height: 1.45),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),

        const SizedBox(height: 18),

        // Routine Steps
        routinesAsync.when(
          loading: () => const Center(child: Padding(padding: EdgeInsets.all(32), child: CircularProgressIndicator())),
          error: (e, _) => GlassCard(child: Text(extractApiError(e, isAr: isAr))),
          data: (routines) {
            if (routines.isEmpty) {
              return GlassCard(
                child: Column(
                  children: [
                    Text(
                      isAr ? 'لم يتم حفظ روتين بعد' : 'No saved routine yet',
                      style: const TextStyle(fontWeight: FontWeight.w700),
                    ),
                    const SizedBox(height: 10),
                    PrimaryPillButton(
                      label: isAr ? 'ابدأ الاستشارة الآن' : 'Start Consultation',
                      onPressed: () => context.go('/julia'),
                    ),
                  ],
                ),
              );
            }

            final latest = routines.first;
            final allItems = (latest['items'] as List? ?? []).whereType<Map<String, dynamic>>().toList();
            final filtered = allItems.where((it) {
              final domain = (it['domain'] ?? '').toString();
              final tod = (it['timeOfDay'] ?? '').toString();
              if (_selectedSlot == 'HAIR') return domain == 'HAIRCARE';
              if (_selectedSlot == 'AM') return domain == 'SKINCARE' && (tod == 'AM' || tod == 'BOTH');
              return domain == 'SKINCARE' && (tod == 'PM' || tod == 'BOTH');
            }).toList();

            return Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Text(
                      isAr ? 'خطوات روتينك' : 'Routine Schedule',
                      style: const TextStyle(fontSize: 19, fontWeight: FontWeight.w800),
                    ),
                    Container(
                      padding: const EdgeInsets.all(4),
                      decoration: BoxDecoration(
                        color: tokens.studioFrame,
                        borderRadius: BorderRadius.circular(999),
                      ),
                      child: Row(
                        children: [
                          for (final tab in [
                            ('AM', isAr ? 'صباحاً' : 'AM'),
                            ('PM', isAr ? 'مساءً' : 'PM'),
                            ('HAIR', isAr ? 'الشعر' : 'Hair'),
                          ])
                            GestureDetector(
                              onTap: () => setState(() => _selectedSlot = tab.$1),
                              child: Container(
                                padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                                decoration: BoxDecoration(
                                  color: _selectedSlot == tab.$1 ? tokens.navPillBg : Colors.transparent,
                                  borderRadius: BorderRadius.circular(999),
                                ),
                                child: Text(
                                  tab.$2,
                                  style: TextStyle(
                                    fontSize: 11.5,
                                    fontWeight: FontWeight.w700,
                                    color: _selectedSlot == tab.$1 ? tokens.navPillFg : tokens.inkMuted,
                                  ),
                                ),
                              ),
                            ),
                        ],
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 12),
                for (final item in filtered) ...[
                  Builder(
                    builder: (_) {
                      final product = item['product'] as Map<String, dynamic>?;
                      return Padding(
                        padding: const EdgeInsets.only(bottom: 10),
                        child: GlassCard(
                          padding: const EdgeInsets.all(14),
                          onTap: product != null
                              ? () => context.push('/product/${product['id']}')
                              : null,
                          child: Row(
                            children: [
                              if (product != null)
                                ProductStudioImage(
                                  imageUrl: product['imageUrl']?.toString(),
                                  width: 68,
                                  height: 68,
                                ),
                              const SizedBox(width: 12),
                              Expanded(
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Text(
                                      '${isAr ? item['stepTitleAr'] : item['stepTitle']} · ${item['dosage']}',
                                      style: TextStyle(fontSize: 11.5, fontWeight: FontWeight.w700, color: tokens.brandAccent),
                                    ),
                                    const SizedBox(height: 3),
                                    Text(
                                      isAr
                                          ? (product?['nameAr'] ?? '').toString()
                                          : (product?['name'] ?? '').toString(),
                                      style: TextStyle(fontWeight: FontWeight.w800, fontSize: 13.5, color: tokens.ink),
                                    ),
                                    const SizedBox(height: 3),
                                    Text(
                                      (isAr ? item['reasonAr'] : item['reason'])?.toString() ?? '',
                                      maxLines: 2,
                                      overflow: TextOverflow.ellipsis,
                                      style: TextStyle(fontSize: 11.5, color: tokens.inkMuted),
                                    ),
                                  ],
                                ),
                              ),
                              Icon(Icons.chevron_right, color: tokens.inkMuted),
                            ],
                          ),
                        ),
                      );
                    },
                  ),
                ],
              ],
            );
          },
        ),
      ],
    );
  }
}
