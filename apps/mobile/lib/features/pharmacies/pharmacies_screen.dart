import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter/material.dart';
import 'package:mobile_scanner/mobile_scanner.dart';
import 'package:qr_flutter/qr_flutter.dart';
import '../../core/l10n/app_locale.dart';
import '../../core/location/location_service.dart';
import '../../core/network/dio_client.dart';
import '../../core/theme/app_theme.dart';
import '../../core/widgets/glass_widgets.dart';
import '../auth/auth_provider.dart';
import '../products/safe_products_screen.dart';
import '../routine/home_routine_screen.dart';

final nearbyPharmaciesProvider = FutureProvider<List<Map<String, dynamic>>>((ref) async {
  final user = ref.watch(authProvider).user;
  final coords = ref.watch(locationProvider).valueOrNull;
  final res = await ref.read(dioProvider).get(
    '/catalog/pharmacies',
    queryParameters: {
      if (coords != null) 'lat': coords.lat,
      if (coords != null) 'lng': coords.lng,
      if (user?.region != null) 'region': user!.region,
    },
  );
  return (res.data as List).whereType<Map<String, dynamic>>().toList();
});

class PharmaciesScreen extends ConsumerStatefulWidget {
  const PharmaciesScreen({super.key});

  @override
  ConsumerState<PharmaciesScreen> createState() => _PharmaciesScreenState();
}

class _PharmaciesScreenState extends ConsumerState<PharmaciesScreen> {
  final _boothTokenCtrl = TextEditingController();
  String? _purchaseQrToken;
  String? _syncSuccessMsg;
  bool _scanning = false;

  @override
  void dispose() {
    _boothTokenCtrl.dispose();
    super.dispose();
  }

  Future<void> _claimBooth(String rawToken) async {
    final isAr = ref.read(localeProvider).languageCode == 'ar';
    final token = rawToken.trim();
    if (token.isEmpty) return;

    try {
      final res = await ref.read(dioProvider).post('/consumer/qr/claim-booth', data: {'token': token});
      setState(() {
        _syncSuccessMsg = (res.data['message'] ?? (isAr ? 'تمت المزامنة بنجاح' : 'Synced!')).toString();
        _scanning = false;
      });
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
    }
  }

  Future<void> _generatePurchaseQr() async {
    final isAr = ref.read(localeProvider).languageCode == 'ar';
    try {
      final routines = ref.read(myRoutinesProvider).valueOrNull ?? [];
      final routineId = routines.isNotEmpty ? routines.first['id']?.toString() : null;
      final res = await ref.read(dioProvider).post('/consumer/qr/purchase', data: {
        'routineId': ?routineId,
      });
      setState(() => _purchaseQrToken = res.data['token']?.toString());
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(extractApiError(e, isAr: isAr))),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    final isAr = ref.watch(localeProvider).languageCode == 'ar';
    final tokens = EvalyzerTokens.of(context);
    final pharmaciesAsync = ref.watch(nearbyPharmaciesProvider);

    return ListView(
      padding: const EdgeInsets.fromLTRB(18, 14, 18, 120),
      children: [
        Text(
          isAr ? 'الصيدليات القريبة ومزامنة البوث' : 'Nearby Pharmacies & Booth QR',
          style: TextStyle(fontSize: 23, fontWeight: FontWeight.w800, color: tokens.ink),
        ),
        const SizedBox(height: 4),
        Text(
          isAr
              ? 'فروع Eva المعتمدة مرتبة بالأقرب لموقعك مع مزامنة كشك الصيدلية'
              : 'Eva partner booths sorted by distance with instant in-store QR sync',
          style: TextStyle(fontSize: 12.5, color: tokens.inkMuted),
        ),
        const SizedBox(height: 16),

        // QR Booth Sync Card
        GlassCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Row(
                children: [
                  Icon(Icons.qr_code_scanner, color: tokens.brandAccent),
                  const SizedBox(width: 8),
                  Expanded(
                    child: Text(
                      isAr ? 'ربط ملفك بشاشة الصيدلية (QR Sync)' : 'Sync Profile to Pharmacy Booth',
                      style: TextStyle(fontWeight: FontWeight.w800, fontSize: 15, color: tokens.ink),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 10),
              if (_syncSuccessMsg != null) ...[
                Container(
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(color: tokens.safeBg, borderRadius: BorderRadius.circular(14)),
                  child: Text(_syncSuccessMsg!, style: TextStyle(color: tokens.safeFg, fontWeight: FontWeight.w700)),
                ),
                const SizedBox(height: 10),
              ],
              if (_scanning)
                SizedBox(
                  height: 220,
                  child: ClipRRect(
                    borderRadius: BorderRadius.circular(18),
                    child: Stack(
                      children: [
                        MobileScanner(
                          onDetect: (capture) {
                            final code = capture.barcodes.firstOrNull?.rawValue;
                            if (code != null && code.isNotEmpty) {
                              _boothTokenCtrl.text = code;
                              _claimBooth(code);
                            }
                          },
                        ),
                        Positioned(
                          top: 8,
                          right: 8,
                          child: IconButton(
                            style: IconButton.styleFrom(backgroundColor: Colors.black54, foregroundColor: Colors.white),
                            onPressed: () => setState(() => _scanning = false),
                            icon: const Icon(Icons.close),
                          ),
                        ),
                      ],
                    ),
                  ),
                )
              else
                OutlinedButton.icon(
                  onPressed: () => setState(() => _scanning = true),
                  icon: Icon(Icons.camera_alt_outlined, color: tokens.brandAccent),
                  label: Text(isAr ? 'فتح الكاميرا لمسح QR البوث' : 'Scan Pharmacy Booth QR'),
                ),
              const SizedBox(height: 10),
              Row(
                children: [
                  Expanded(
                    child: TextField(
                      controller: _boothTokenCtrl,
                      textDirection: TextDirection.ltr,
                      decoration: const InputDecoration(hintText: 'EVA-BOOTH-XXXXXX', isDense: true),
                    ),
                  ),
                  const SizedBox(width: 8),
                  PrimaryPillButton(
                    height: 44,
                    label: isAr ? 'ربط' : 'Connect',
                    onPressed: () => _claimBooth(_boothTokenCtrl.text),
                  ),
                ],
              ),
            ],
          ),
        ),

        const SizedBox(height: 14),

        // Generate Routine Purchase QR
        GlassCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text(
                isAr ? 'كود الشراء السريع للصيدلي' : 'My Routine Purchase QR',
                style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 15),
              ),
              const SizedBox(height: 4),
              Text(
                isAr
                    ? 'اعرضيه للصيدلي ليتحقق من توفر منتجات روتينك في مخزون الفرع فوراً'
                    : 'Let the pharmacist scan your routine QR for immediate stock lookup',
                style: TextStyle(fontSize: 12, color: tokens.inkMuted),
              ),
              const SizedBox(height: 12),
              if (_purchaseQrToken != null) ...[
                Center(
                  child: Container(
                    padding: const EdgeInsets.all(14),
                    decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(18)),
                    child: QrImageView(data: _purchaseQrToken!, size: 160),
                  ),
                ),
                const SizedBox(height: 8),
                Center(
                  child: Text(
                    _purchaseQrToken!,
                    style: TextStyle(fontWeight: FontWeight.w800, color: tokens.brandAccent),
                  ),
                ),
              ] else
                PrimaryPillButton(
                  icon: Icons.qr_code,
                  label: isAr ? 'توليد QR لروتيني الحالي' : 'Generate Purchase QR',
                  onPressed: _generatePurchaseQr,
                ),
            ],
          ),
        ),

        const SizedBox(height: 20),

        Text(
          isAr ? 'أقرب الصيدليات حولي' : 'Nearest Partner Pharmacies',
          style: TextStyle(fontSize: 18, fontWeight: FontWeight.w800, color: tokens.ink),
        ),
        const SizedBox(height: 10),

        pharmaciesAsync.when(
          loading: () => const Center(child: Padding(padding: EdgeInsets.all(24), child: CircularProgressIndicator())),
          error: (e, _) => GlassCard(child: Text(extractApiError(e, isAr: isAr))),
          data: (list) => Column(
            children: [
              for (final ph in list) ...[
                GlassCard(
                  padding: const EdgeInsets.all(15),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        children: [
                          Container(
                            padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 3),
                            decoration: BoxDecoration(color: tokens.highlightSoft, borderRadius: BorderRadius.circular(999)),
                            child: Text(
                              isAr ? '${ph['distanceKm']} كم' : '${ph['distanceKm']} km',
                              style: TextStyle(fontSize: 11, fontWeight: FontWeight.w700, color: tokens.ink),
                            ),
                          ),
                          const SizedBox(width: 8),
                          Text(
                            (ph['code'] ?? '').toString(),
                            style: TextStyle(fontSize: 11, fontWeight: FontWeight.w700, color: tokens.brandAccent),
                          ),
                        ],
                      ),
                      const SizedBox(height: 8),
                      Text((ph['name'] ?? '').toString(), style: TextStyle(fontWeight: FontWeight.w800, fontSize: 14.5, color: tokens.ink)),
                      Text((ph['address'] ?? '').toString(), style: TextStyle(fontSize: 12, color: tokens.inkMuted)),
                      const SizedBox(height: 10),
                      Row(
                        children: [
                          Expanded(
                            child: OutlinedButton.icon(
                              onPressed: () => openGoogleMaps(
                                (ph['latitude'] as num).toDouble(),
                                (ph['longitude'] as num).toDouble(),
                              ),
                              icon: Icon(Icons.directions_outlined, size: 16, color: tokens.brandAccent),
                              label: Text(S.of(isAr).directions),
                            ),
                          ),
                          const SizedBox(width: 8),
                          Expanded(
                            child: OutlinedButton.icon(
                              onPressed: () => callPharmacyPhone((ph['phone'] ?? '').toString()),
                              icon: Icon(Icons.phone_outlined, size: 16, color: tokens.safeFg),
                              label: Text(S.of(isAr).callPharmacy),
                            ),
                          ),
                        ],
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: 10),
              ],
            ],
          ),
        ),
      ],
    );
  }
}
