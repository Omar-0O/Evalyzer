import 'package:flutter/foundation.dart';

class ApiConfig {
  static const String _overrideUrl = String.fromEnvironment('API_BASE_URL');

  static String get baseUrl {
    if (_overrideUrl.isNotEmpty) return _overrideUrl;
    if (kIsWeb) {
      final host = Uri.base.host;
      if (host == 'localhost' || host == '127.0.0.1') {
        return 'http://localhost:4000/api';
      }
      return '${Uri.base.origin}/api';
    }
    if (defaultTargetPlatform == TargetPlatform.android) {
      return 'http://10.0.2.2:4000/api';
    }
    return 'http://localhost:4000/api';
  }

  static String get baseOrigin => baseUrl.replaceFirst(RegExp(r'/api/?$'), '');

  /// Maps `/products/eva-sk-101.webp` to the bundled asset for instant rendering,
  /// returning null if it should be fetched over HTTP.
  static String? resolveBundledProductAsset(String? imageUrl) {
    if (imageUrl == null || imageUrl.isEmpty) return null;
    final clean = imageUrl.trim();
    if (clean.startsWith('/products/eva-')) {
      return 'assets/products/${clean.substring('/products/'.length)}';
    }
    return null;
  }

  static String resolveNetworkProductUrl(String? imageUrl) {
    if (imageUrl == null || imageUrl.isEmpty) {
      return '$baseOrigin/products/eva-sk-101.webp';
    }
    if (imageUrl.startsWith('http')) return imageUrl;
    return '$baseOrigin${imageUrl.startsWith('/') ? '' : '/'}$imageUrl';
  }
}
