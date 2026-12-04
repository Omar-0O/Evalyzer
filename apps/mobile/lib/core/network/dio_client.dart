import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import '../config/api_config.dart';

class TokenStore {
  static const _accessKey = 'evalyzer_access_token';
  static const _refreshKey = 'evalyzer_refresh_token';
  static const FlutterSecureStorage _storage = FlutterSecureStorage();

  Future<String?> getAccessToken() => _storage.read(key: _accessKey);
  Future<String?> getRefreshToken() => _storage.read(key: _refreshKey);

  Future<void> saveTokens({required String accessToken, String? refreshToken}) async {
    await _storage.write(key: _accessKey, value: accessToken);
    if (refreshToken != null && refreshToken.isNotEmpty) {
      await _storage.write(key: _refreshKey, value: refreshToken);
    }
  }

  Future<void> clear() async {
    await _storage.delete(key: _accessKey);
    await _storage.delete(key: _refreshKey);
  }
}

final tokenStoreProvider = Provider<TokenStore>((ref) => TokenStore());

final dioProvider = Provider<Dio>((ref) {
  final tokens = ref.watch(tokenStoreProvider);
  final dio = Dio(
    BaseOptions(
      baseUrl: ApiConfig.baseUrl,
      connectTimeout: const Duration(seconds: 12),
      receiveTimeout: const Duration(seconds: 18),
      headers: const {'Content-Type': 'application/json'},
    ),
  );

  dio.interceptors.add(
    InterceptorsWrapper(
      onRequest: (options, handler) async {
        final access = await tokens.getAccessToken();
        if (access != null && access.isNotEmpty) {
          options.headers['Authorization'] = 'Bearer $access';
        }
        handler.next(options);
      },
      onError: (error, handler) async {
        final status = error.response?.statusCode;
        final isAuthPath = error.requestOptions.path.contains('/auth/login') ||
            error.requestOptions.path.contains('/auth/refresh');
        if (status == 401 && !isAuthPath && error.requestOptions.extra['retried'] != true) {
          final refresh = await tokens.getRefreshToken();
          if (refresh != null && refresh.isNotEmpty) {
            try {
              final refreshDio = Dio(BaseOptions(baseUrl: ApiConfig.baseUrl));
              final resp = await refreshDio.post('/auth/refresh', data: {'refreshToken': refresh});
              final newAccess = resp.data['token'] as String?;
              final newRefresh = resp.data['refreshToken'] as String?;
              if (newAccess != null && newAccess.isNotEmpty) {
                await tokens.saveTokens(accessToken: newAccess, refreshToken: newRefresh);
                error.requestOptions.headers['Authorization'] = 'Bearer $newAccess';
                error.requestOptions.extra['retried'] = true;
                final retryRes = await dio.fetch(error.requestOptions);
                handler.resolve(retryRes);
                return;
              }
            } catch (_) {
              await tokens.clear();
            }
          }
        }
        handler.next(error);
      },
    ),
  );

  return dio;
});

String extractApiError(Object error, {bool isAr = true}) {
  if (error is DioException) {
    final data = error.response?.data;
    if (data is Map && data['error'] is String && (data['error'] as String).isNotEmpty) {
      return data['error'] as String;
    }
    if (error.type == DioExceptionType.connectionTimeout ||
        error.type == DioExceptionType.connectionError) {
      return isAr ? 'تعذر الاتصال بالسيرفر، تأكد من تشغيل الـ API' : 'Unable to reach Evalyzer server';
    }
  }
  return error.toString();
}
