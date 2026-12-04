import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../core/location/location_service.dart';
import '../../core/network/dio_client.dart';
import '../auth/auth_provider.dart';

class PharmacyStockLocation {
  final String pharmacyId;
  final String name;
  final String code;
  final String region;
  final String address;
  final String phone;
  final double latitude;
  final double longitude;
  final double distanceKm;
  final int stockQty;
  final double localPriceEgp;

  const PharmacyStockLocation({
    required this.pharmacyId,
    required this.name,
    required this.code,
    required this.region,
    required this.address,
    required this.phone,
    required this.latitude,
    required this.longitude,
    required this.distanceKm,
    required this.stockQty,
    required this.localPriceEgp,
  });

  factory PharmacyStockLocation.fromJson(Map<String, dynamic> j) => PharmacyStockLocation(
        pharmacyId: (j['pharmacyId'] ?? j['id'] ?? '').toString(),
        name: (j['name'] ?? '').toString(),
        code: (j['code'] ?? '').toString(),
        region: (j['region'] ?? 'CAIRO').toString(),
        address: (j['address'] ?? '').toString(),
        phone: (j['phone'] ?? '').toString(),
        latitude: (j['latitude'] as num?)?.toDouble() ?? 30.0444,
        longitude: (j['longitude'] as num?)?.toDouble() ?? 31.2357,
        distanceKm: (j['distanceKm'] as num?)?.toDouble() ?? 0.0,
        stockQty: (j['stockQty'] as num?)?.toInt() ?? 0,
        localPriceEgp: (j['localPriceEgp'] as num?)?.toDouble() ?? 0.0,
      );
}

class SafeProductItem {
  final String id;
  final String sku;
  final String name;
  final String nameAr;
  final String brand;
  final String category;
  final String subCategory;
  final String description;
  final String descriptionAr;
  final String howToUse;
  final String howToUseAr;
  final double priceEgp;
  final String imageUrl;
  final double rating;
  final int reviewCount;
  final int matchScore;
  final List<String> suitableSkinTypes;
  final List<String> suitableHairTypes;
  final List<AppIngredient> ingredients;
  final int nearbyPharmaciesCount;
  final double? nearestDistanceKm;
  final double lowestLocalPriceEgp;
  final List<PharmacyStockLocation> availablePharmacies;

  const SafeProductItem({
    required this.id,
    required this.sku,
    required this.name,
    required this.nameAr,
    required this.brand,
    required this.category,
    required this.subCategory,
    required this.description,
    required this.descriptionAr,
    required this.howToUse,
    required this.howToUseAr,
    required this.priceEgp,
    required this.imageUrl,
    required this.rating,
    required this.reviewCount,
    required this.matchScore,
    required this.suitableSkinTypes,
    required this.suitableHairTypes,
    required this.ingredients,
    required this.nearbyPharmaciesCount,
    this.nearestDistanceKm,
    required this.lowestLocalPriceEgp,
    required this.availablePharmacies,
  });

  factory SafeProductItem.fromJson(Map<String, dynamic> j) => SafeProductItem(
        id: (j['id'] ?? '').toString(),
        sku: (j['sku'] ?? '').toString(),
        name: (j['name'] ?? '').toString(),
        nameAr: (j['nameAr'] ?? j['name'] ?? '').toString(),
        brand: (j['brand'] ?? 'Eva Cosmetics').toString(),
        category: (j['category'] ?? 'SKINCARE').toString(),
        subCategory: (j['subCategory'] ?? 'SERUM').toString(),
        description: (j['description'] ?? '').toString(),
        descriptionAr: (j['descriptionAr'] ?? j['description'] ?? '').toString(),
        howToUse: (j['howToUse'] ?? '').toString(),
        howToUseAr: (j['howToUseAr'] ?? j['howToUse'] ?? '').toString(),
        priceEgp: (j['priceEgp'] as num?)?.toDouble() ?? 0.0,
        imageUrl: (j['imageUrl'] ?? '').toString(),
        rating: (j['rating'] as num?)?.toDouble() ?? 4.7,
        reviewCount: (j['reviewCount'] as num?)?.toInt() ?? 0,
        matchScore: (j['matchScore'] as num?)?.toInt() ?? 80,
        suitableSkinTypes: (j['suitableSkinTypes'] as List? ?? []).map((e) => e.toString()).toList(),
        suitableHairTypes: (j['suitableHairTypes'] as List? ?? []).map((e) => e.toString()).toList(),
        ingredients: (j['ingredients'] as List? ?? [])
            .whereType<Map<String, dynamic>>()
            .map(AppIngredient.fromJson)
            .toList(),
        nearbyPharmaciesCount: (j['nearbyPharmaciesCount'] as num?)?.toInt() ??
            (j['availablePharmacies'] as List? ?? []).length,
        nearestDistanceKm: (j['nearestDistanceKm'] as num?)?.toDouble(),
        lowestLocalPriceEgp:
            (j['lowestLocalPriceEgp'] as num?)?.toDouble() ?? ((j['priceEgp'] as num?)?.toDouble() ?? 0.0),
        availablePharmacies: (j['availablePharmacies'] as List? ?? [])
            .whereType<Map<String, dynamic>>()
            .map(PharmacyStockLocation.fromJson)
            .toList(),
      );
}

class SafeCatalogResponse {
  final int excludedCount;
  final List<String> excludedIngredientNames;
  final SkinProfileSummary? profileSummary;
  final List<SafeProductItem> products;

  const SafeCatalogResponse({
    required this.excludedCount,
    required this.excludedIngredientNames,
    this.profileSummary,
    required this.products,
  });
}

class CatalogFilter {
  final String category; // '' | 'SKINCARE' | 'HAIRCARE'
  final String search;

  const CatalogFilter({this.category = '', this.search = ''});

  CatalogFilter copyWith({String? category, String? search}) => CatalogFilter(
        category: category ?? this.category,
        search: search ?? this.search,
      );
}

class CatalogFilterNotifier extends Notifier<CatalogFilter> {
  @override
  CatalogFilter build() => const CatalogFilter();

  void setCategory(String category) => state = state.copyWith(category: category);
  void setSearch(String search) => state = state.copyWith(search: search);
}

final catalogFilterProvider =
    NotifierProvider<CatalogFilterNotifier, CatalogFilter>(CatalogFilterNotifier.new);

final safeProductsProvider = FutureProvider<SafeCatalogResponse>((ref) async {
  final user = ref.watch(authProvider).user;
  if (user == null) {
    return const SafeCatalogResponse(excludedCount: 0, excludedIngredientNames: [], products: []);
  }
  final filter = ref.watch(catalogFilterProvider);
  final coords = ref.watch(locationProvider).valueOrNull;

  final res = await ref.read(dioProvider).get(
    '/catalog/products/safe-for-me',
    queryParameters: {
      if (filter.category.isNotEmpty) 'category': filter.category,
      if (filter.search.trim().isNotEmpty) 'search': filter.search.trim(),
      if (coords != null) 'lat': coords.lat,
      if (coords != null) 'lng': coords.lng,
    },
  );
  final data = res.data as Map<String, dynamic>;
  return SafeCatalogResponse(
    excludedCount: (data['excludedCount'] as num?)?.toInt() ?? 0,
    excludedIngredientNames:
        (data['excludedIngredientNames'] as List? ?? []).map((e) => e.toString()).toList(),
    profileSummary: data['profileSummary'] is Map<String, dynamic>
        ? SkinProfileSummary.fromJson(data['profileSummary'] as Map<String, dynamic>)
        : null,
    products: (data['products'] as List? ?? [])
        .whereType<Map<String, dynamic>>()
        .map(SafeProductItem.fromJson)
        .toList(),
  );
});

final productDetailProvider = FutureProvider.family<Map<String, dynamic>, String>((ref, id) async {
  final user = ref.watch(authProvider).user;
  final coords = ref.watch(locationProvider).valueOrNull;
  final res = await ref.read(dioProvider).get(
    '/catalog/products/$id',
    queryParameters: {
      if (coords != null) 'lat': coords.lat,
      if (coords != null) 'lng': coords.lng,
      if (user?.region != null) 'region': user!.region,
    },
  );
  return res.data as Map<String, dynamic>;
});
