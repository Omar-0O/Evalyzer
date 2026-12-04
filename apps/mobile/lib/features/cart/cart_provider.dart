import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../core/network/dio_client.dart';

class CartLine {
  final String productId;
  final String name;
  final String nameAr;
  final double priceEgp;
  final String imageUrl;
  final int quantity;

  const CartLine({
    required this.productId,
    required this.name,
    required this.nameAr,
    required this.priceEgp,
    required this.imageUrl,
    this.quantity = 1,
  });

  CartLine copyWith({int? quantity}) => CartLine(
        productId: productId,
        name: name,
        nameAr: nameAr,
        priceEgp: priceEgp,
        imageUrl: imageUrl,
        quantity: quantity ?? this.quantity,
      );
}

class CartNotifier extends Notifier<List<CartLine>> {
  @override
  List<CartLine> build() => [];

  void addItem(CartLine item) {
    final idx = state.indexWhere((e) => e.productId == item.productId);
    if (idx >= 0) {
      final updated = [...state];
      updated[idx] = updated[idx].copyWith(quantity: updated[idx].quantity + item.quantity);
      state = updated;
    } else {
      state = [...state, item];
    }
  }

  void updateQty(String productId, int qty) {
    if (qty <= 0) {
      state = state.where((e) => e.productId != productId).toList();
    } else {
      state = [
        for (final item in state)
          if (item.productId == productId) item.copyWith(quantity: qty) else item,
      ];
    }
  }

  void remove(String productId) {
    state = state.where((e) => e.productId != productId).toList();
  }

  void clear() => state = [];
}

final cartProvider = NotifierProvider<CartNotifier, List<CartLine>>(CartNotifier.new);

final wishlistIdsProvider = FutureProvider<Set<String>>((ref) async {
  try {
    final res = await ref.read(dioProvider).get('/consumer/wishlist');
    return (res.data as List)
        .whereType<Map<String, dynamic>>()
        .map((e) => (e['id'] ?? '').toString())
        .where((id) => id.isNotEmpty)
        .toSet();
  } catch (_) {
    return {};
  }
});
