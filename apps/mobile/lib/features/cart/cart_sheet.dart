import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';
import '../../core/constants/evalyzer_constants.dart';
import '../../core/l10n/app_locale.dart';
import '../../core/network/dio_client.dart';
import '../../core/theme/app_theme.dart';
import '../../core/widgets/glass_widgets.dart';
import '../auth/auth_provider.dart';
import 'cart_provider.dart';

Future<void> showCartCheckoutSheet(BuildContext context) async {
  await showModalBottomSheet(
    context: context,
    isScrollControlled: true,
    backgroundColor: Colors.transparent,
    builder: (_) => const _CartSheet(),
  );
}

class _CartSheet extends ConsumerStatefulWidget {
  const _CartSheet();

  @override
  ConsumerState<_CartSheet> createState() => _CartSheetState();
}

class _CartSheetState extends ConsumerState<_CartSheet> {
  final _addressCtrl = TextEditingController();
  final _phoneCtrl = TextEditingController();
  String _region = 'CAIRO';
  String _paymentMethod = 'CARD';
  List<Map<String, dynamic>> _promotions = [];
  String? _selectedPromoId;
  bool _placing = false;
  Map<String, dynamic>? _completedOrder;

  @override
  void initState() {
    super.initState();
    final user = ref.read(authProvider).user;
    _addressCtrl.text = user?.address ?? 'Maadi, Cairo';
    _phoneCtrl.text = user?.phone ?? '';
    _region = user?.region ?? 'CAIRO';
    _loadPromotions();
  }

  Future<void> _loadPromotions() async {
    try {
      final res = await ref.read(dioProvider).get('/catalog/promotions', queryParameters: {'region': _region});
      final list = (res.data as List).whereType<Map<String, dynamic>>().toList();
      if (mounted) {
        setState(() {
          _promotions = list;
          _selectedPromoId ??= list.isNotEmpty ? list.first['id']?.toString() : null;
        });
      }
    } catch (_) {}
  }

  @override
  void dispose() {
    _addressCtrl.dispose();
    _phoneCtrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final isAr = ref.watch(localeProvider).languageCode == 'ar';
    final tokens = EvalyzerTokens.of(context);
    final cart = ref.watch(cartProvider);
    final subtotal = cart.fold<double>(0, (sum, item) => sum + item.priceEgp * item.quantity);

    final activePromo = _promotions.where((p) => p['id']?.toString() == _selectedPromoId).firstOrNull;
    final pct = (activePromo?['discountPct'] as num?)?.toDouble() ?? 0.0;
    final discount = double.parse(((subtotal * pct) / 100).toStringAsFixed(2));
    final total = (subtotal - discount).clamp(0, double.infinity);

    return DraggableScrollableSheet(
      initialChildSize: 0.78,
      maxChildSize: 0.94,
      minChildSize: 0.45,
      builder: (_, scrollCtrl) => GlassCard(
        fillColor: tokens.glassFillStrong,
        borderRadius: const BorderRadius.vertical(top: Radius.circular(30)),
        padding: const EdgeInsets.fromLTRB(20, 14, 20, 24),
        child: ListView(
          controller: scrollCtrl,
          children: [
            Center(
              child: Container(
                width: 42,
                height: 4,
                decoration: BoxDecoration(
                  color: tokens.ink.withValues(alpha: 0.24),
                  borderRadius: BorderRadius.circular(999),
                ),
              ),
            ),
            const SizedBox(height: 14),
            if (_completedOrder != null) ...[
              const SizedBox(height: 18),
              Icon(Icons.check_circle, size: 54, color: tokens.safeFg),
              const SizedBox(height: 10),
              Text(
                isAr ? 'تم تأكيد طلبك بنجاح' : 'Order Confirmed',
                textAlign: TextAlign.center,
                style: TextStyle(fontSize: 22, fontWeight: FontWeight.w800, color: tokens.ink),
              ),
              const SizedBox(height: 6),
              Text(
                '${_completedOrder!['order']?['orderNumber']} · ${_completedOrder!['order']?['totalEgp']} EGP',
                textAlign: TextAlign.center,
                style: TextStyle(fontWeight: FontWeight.w700, color: tokens.inkMuted),
              ),
              if (_completedOrder!['payment']?['checkoutUrl'] != null) ...[
                const SizedBox(height: 16),
                PrimaryPillButton(
                  label: isAr ? 'إكمال الدفع عبر Paymob' : 'Complete Paymob Payment',
                  icon: Icons.open_in_new,
                  onPressed: () {
                    final uri = Uri.parse(_completedOrder!['payment']['checkoutUrl'].toString());
                    launchUrl(uri, mode: LaunchMode.externalApplication);
                  },
                ),
              ],
            ] else ...[
              Text(
                isAr ? 'سلة المشتريات' : 'Shopping Bag',
                style: TextStyle(fontSize: 21, fontWeight: FontWeight.w800, color: tokens.ink),
              ),
              const SizedBox(height: 12),
              if (cart.isEmpty)
                Padding(
                  padding: const EdgeInsets.symmetric(vertical: 36),
                  child: Text(
                    isAr ? 'السلة فارغة حالياً' : 'Your shopping bag is empty',
                    textAlign: TextAlign.center,
                    style: TextStyle(color: tokens.inkMuted),
                  ),
                )
              else ...[
                for (final item in cart)
                  Padding(
                    padding: const EdgeInsets.only(bottom: 10),
                    child: Container(
                      padding: const EdgeInsets.all(12),
                      decoration: BoxDecoration(
                        color: tokens.isNight ? tokens.studioFrame.withValues(alpha: 0.85) : Colors.white.withValues(alpha: 0.82),
                        borderRadius: BorderRadius.circular(18),
                        border: Border.all(color: tokens.hairline),
                      ),
                      child: Row(
                        children: [
                          ProductStudioImage(imageUrl: item.imageUrl, width: 54, height: 54),
                          const SizedBox(width: 12),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  isAr ? item.nameAr : item.name,
                                  maxLines: 1,
                                  overflow: TextOverflow.ellipsis,
                                  style: TextStyle(fontWeight: FontWeight.w700, fontSize: 13, color: tokens.ink),
                                ),
                                Text(
                                  '${item.priceEgp.toStringAsFixed(0)} EGP',
                                  style: TextStyle(fontSize: 12, color: tokens.inkMuted),
                                ),
                              ],
                            ),
                          ),
                          IconButton(
                            onPressed: () => ref.read(cartProvider.notifier).updateQty(item.productId, item.quantity - 1),
                            icon: const Icon(Icons.remove_circle_outline, size: 20),
                          ),
                          Text('${item.quantity}', style: const TextStyle(fontWeight: FontWeight.w700)),
                          IconButton(
                            onPressed: () => ref.read(cartProvider.notifier).updateQty(item.productId, item.quantity + 1),
                            icon: const Icon(Icons.add_circle_outline, size: 20),
                          ),
                        ],
                      ),
                    ),
                  ),
                if (_promotions.isNotEmpty) ...[
                  const SizedBox(height: 6),
                  DropdownButtonFormField<String>(
                    initialValue: _selectedPromoId,
                    dropdownColor: tokens.isNight ? tokens.studioFrame : Colors.white,
                    style: TextStyle(color: tokens.ink, fontSize: 13.5),
                    decoration: InputDecoration(
                      labelText: isAr ? 'العروض والخصومات المتاحة' : 'Active Promotions',
                      prefixIcon: const Icon(Icons.local_offer_outlined, size: 18),
                    ),
                    items: [
                      DropdownMenuItem(value: '', child: Text(isAr ? 'بدون عرض' : 'No promotion')),
                      ..._promotions.map(
                        (p) => DropdownMenuItem(
                          value: p['id'].toString(),
                          child: Text('${p['title']} (-${p['discountPct']}%)', overflow: TextOverflow.ellipsis),
                        ),
                      ),
                    ],
                    onChanged: (v) => setState(() => _selectedPromoId = v),
                  ),
                ],
                const SizedBox(height: 12),
                TextField(
                  controller: _addressCtrl,
                  decoration: InputDecoration(labelText: isAr ? 'عنوان التوصيل' : 'Delivery Address'),
                ),
                const SizedBox(height: 10),
                Row(
                  children: [
                    Expanded(
                      child: TextField(
                        controller: _phoneCtrl,
                        textDirection: TextDirection.ltr,
                        keyboardType: TextInputType.phone,
                        decoration: InputDecoration(labelText: isAr ? 'رقم الموبايل' : 'Mobile'),
                      ),
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: DropdownButtonFormField<String>(
                        initialValue: _region,
                        dropdownColor: tokens.isNight ? tokens.studioFrame : Colors.white,
                        style: TextStyle(color: tokens.ink, fontSize: 13.5),
                        decoration: InputDecoration(labelText: isAr ? 'المحافظة' : 'Region'),
                        items: kEgyptRegions
                            .map((r) => DropdownMenuItem(value: r.code, child: Text(isAr ? r.labelAr : r.labelEn)))
                            .toList(),
                        onChanged: (v) {
                          if (v != null) {
                            setState(() => _region = v);
                            _loadPromotions();
                          }
                        },
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 12),
                Row(
                  children: [
                    Expanded(
                      child: ChoiceChip(
                        selected: _paymentMethod == 'CARD',
                        selectedColor: tokens.navPillBg,
                        checkmarkColor: tokens.navPillFg,
                        backgroundColor: tokens.isNight ? tokens.studioFrame : Colors.white.withValues(alpha: 0.85),
                        side: BorderSide(color: _paymentMethod == 'CARD' ? tokens.navPillBg : tokens.hairline),
                        labelStyle: TextStyle(
                          color: _paymentMethod == 'CARD' ? tokens.navPillFg : tokens.ink,
                          fontWeight: FontWeight.w700,
                        ),
                        label: Text(isAr ? 'بطاقة بنكية' : 'Bank Card'),
                        onSelected: (_) => setState(() => _paymentMethod = 'CARD'),
                      ),
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: ChoiceChip(
                        selected: _paymentMethod == 'ONLINE_CARD',
                        selectedColor: tokens.navPillBg,
                        checkmarkColor: tokens.navPillFg,
                        backgroundColor: tokens.isNight ? tokens.studioFrame : Colors.white.withValues(alpha: 0.85),
                        side: BorderSide(color: _paymentMethod == 'ONLINE_CARD' ? tokens.navPillBg : tokens.hairline),
                        labelStyle: TextStyle(
                          color: _paymentMethod == 'ONLINE_CARD' ? tokens.navPillFg : tokens.ink,
                          fontWeight: FontWeight.w700,
                        ),
                        label: const Text('Paymob'),
                        onSelected: (_) => setState(() => _paymentMethod = 'ONLINE_CARD'),
                      ),
                    ),
                  ],
                ),
                const Divider(height: 26),
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          '${total.toStringAsFixed(0)} EGP',
                          style: TextStyle(fontSize: 20, fontWeight: FontWeight.w800, color: tokens.ink),
                        ),
                        if (discount > 0)
                          Text(
                            isAr ? 'وفرّت ${discount.toStringAsFixed(0)} EGP' : 'Saved ${discount.toStringAsFixed(0)} EGP',
                            style: TextStyle(fontSize: 12, color: tokens.safeFg, fontWeight: FontWeight.w700),
                          ),
                      ],
                    ),
                    PrimaryPillButton(
                      loading: _placing,
                      label: isAr ? 'تأكيد الطلب' : 'Place Order',
                      onPressed: () async {
                        setState(() => _placing = true);
                        try {
                          final res = await ref.read(dioProvider).post('/consumer/orders', data: {
                            'items': cart.map((c) => {'productId': c.productId, 'quantity': c.quantity}).toList(),
                            'shippingAddress': _addressCtrl.text.trim(),
                            'customerPhone': _phoneCtrl.text.trim(),
                            'region': _region,
                            'paymentMethod': _paymentMethod,
                            if (_selectedPromoId != null && _selectedPromoId!.isNotEmpty) 'promotionId': _selectedPromoId,
                          });
                          ref.read(cartProvider.notifier).clear();
                          setState(() => _completedOrder = res.data as Map<String, dynamic>);
                        } catch (e) {
                          if (!context.mounted) return;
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
                          if (mounted) setState(() => _placing = false);
                        }
                      },
                    ),
                  ],
                ),
              ],
            ],
          ],
        ),
      ),
    );
  }
}
