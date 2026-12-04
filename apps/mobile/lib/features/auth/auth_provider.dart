import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../core/network/dio_client.dart';

class AppIngredient {
  final String id;
  final String name;
  final String nameAr;
  final String functionDesc;
  final bool isCommonAllergen;
  final bool avoidForSensitive;
  final bool isKeyIngredient;

  const AppIngredient({
    required this.id,
    required this.name,
    required this.nameAr,
    this.functionDesc = '',
    this.isCommonAllergen = false,
    this.avoidForSensitive = false,
    this.isKeyIngredient = false,
  });

  factory AppIngredient.fromJson(Map<String, dynamic> j) => AppIngredient(
        id: (j['id'] ?? '').toString(),
        name: (j['name'] ?? '').toString(),
        nameAr: (j['nameAr'] ?? j['name'] ?? '').toString(),
        functionDesc: (j['functionDesc'] ?? '').toString(),
        isCommonAllergen: j['isCommonAllergen'] == true,
        avoidForSensitive: j['avoidForSensitive'] == true,
        isKeyIngredient: j['isKeyIngredient'] == true,
      );
}

class SkinProfileSummary {
  final String skinType;
  final String hairType;
  final bool isSensitive;
  final String region;
  final List<String> skinConcerns;
  final List<String> hairConcerns;
  final List<String> goals;
  final List<String> avoidIngredientIds;

  const SkinProfileSummary({
    required this.skinType,
    required this.hairType,
    required this.isSensitive,
    required this.region,
    required this.skinConcerns,
    required this.hairConcerns,
    required this.goals,
    required this.avoidIngredientIds,
  });

  factory SkinProfileSummary.fromJson(Map<String, dynamic> j) => SkinProfileSummary(
        skinType: (j['skinType'] ?? 'COMBINATION').toString(),
        hairType: (j['hairType'] ?? 'WAVY').toString(),
        isSensitive: j['isSensitive'] == true,
        region: (j['region'] ?? 'CAIRO').toString(),
        skinConcerns: (j['skinConcerns'] as List? ?? []).map((e) => e.toString()).toList(),
        hairConcerns: (j['hairConcerns'] as List? ?? []).map((e) => e.toString()).toList(),
        goals: (j['goals'] as List? ?? []).map((e) => e.toString()).toList(),
        avoidIngredientIds:
            (j['avoidIngredientIds'] as List? ?? []).map((e) => e.toString()).toList(),
      );
}

class AuthUser {
  final String id;
  final String name;
  final String email;
  final String role;
  final String region;
  final String? phone;
  final String? address;
  final String? gender;
  final bool hasProfile;
  final List<AppIngredient> allergies;
  final SkinProfileSummary? latestSkinProfile;

  const AuthUser({
    required this.id,
    required this.name,
    required this.email,
    required this.role,
    required this.region,
    this.phone,
    this.address,
    this.gender,
    this.hasProfile = false,
    this.allergies = const [],
    this.latestSkinProfile,
  });

  factory AuthUser.fromJson(Map<String, dynamic> j) => AuthUser(
        id: (j['id'] ?? '').toString(),
        name: (j['name'] ?? '').toString(),
        email: (j['email'] ?? '').toString(),
        role: (j['role'] ?? 'CONSUMER').toString(),
        region: (j['region'] ?? 'CAIRO').toString(),
        phone: j['phone']?.toString(),
        address: j['address']?.toString(),
        gender: j['gender']?.toString(),
        hasProfile: j['hasProfile'] == true || j['latestSkinProfile'] != null,
        allergies: (j['allergies'] as List? ?? [])
            .whereType<Map<String, dynamic>>()
            .map(AppIngredient.fromJson)
            .toList(),
        latestSkinProfile: j['latestSkinProfile'] is Map<String, dynamic>
            ? SkinProfileSummary.fromJson(j['latestSkinProfile'] as Map<String, dynamic>)
            : null,
      );
}

class AuthState {
  final bool initialized;
  final AuthUser? user;
  final bool loading;

  const AuthState({
    this.initialized = false,
    this.user,
    this.loading = false,
  });

  bool get isAuthenticated => user != null;

  AuthState copyWith({
    bool? initialized,
    AuthUser? user,
    bool clearUser = false,
    bool? loading,
  }) {
    return AuthState(
      initialized: initialized ?? this.initialized,
      user: clearUser ? null : (user ?? this.user),
      loading: loading ?? this.loading,
    );
  }
}

class AuthNotifier extends Notifier<AuthState> {
  Dio get _dio => ref.read(dioProvider);
  TokenStore get _tokens => ref.read(tokenStoreProvider);

  @override
  AuthState build() {
    Future.microtask(restoreSession);
    return const AuthState(initialized: false);
  }

  Future<void> restoreSession() async {
    final token = await _tokens.getAccessToken();
    if (token == null || token.isEmpty) {
      state = const AuthState(initialized: true, user: null);
      return;
    }
    try {
      final me = await _dio.get('/auth/me');
      state = AuthState(
        initialized: true,
        user: AuthUser.fromJson(me.data as Map<String, dynamic>),
      );
    } catch (_) {
      await _tokens.clear();
      state = const AuthState(initialized: true, user: null);
    }
  }

  Future<void> refreshMe() async {
    final me = await _dio.get('/auth/me');
    state = state.copyWith(
      initialized: true,
      user: AuthUser.fromJson(me.data as Map<String, dynamic>),
    );
  }

  Future<void> login({required String email, required String password}) async {
    state = state.copyWith(loading: true);
    try {
      final res = await _dio.post('/auth/login', data: {'email': email, 'password': password});
      final data = res.data as Map<String, dynamic>;
      await _tokens.saveTokens(
        accessToken: data['token'] as String,
        refreshToken: data['refreshToken'] as String?,
      );
      await refreshMe();
    } finally {
      state = state.copyWith(loading: false);
    }
  }

  Future<void> register({
    required String name,
    required String email,
    required String password,
    String? phone,
    String region = 'CAIRO',
  }) async {
    state = state.copyWith(loading: true);
    try {
      final res = await _dio.post(
        '/auth/register',
        data: {
          'name': name,
          'email': email,
          'password': password,
          if (phone != null && phone.trim().isNotEmpty) 'phone': phone.trim(),
          'region': region,
        },
      );
      final data = res.data as Map<String, dynamic>;
      await _tokens.saveTokens(
        accessToken: data['token'] as String,
        refreshToken: data['refreshToken'] as String?,
      );
      await refreshMe();
    } finally {
      state = state.copyWith(loading: false);
    }
  }

  Future<String?> requestPhoneOtp(String phone) async {
    final res = await _dio.post('/auth/phone-otp/request', data: {'phone': phone});
    final data = res.data as Map<String, dynamic>;
    return data['devOtp']?.toString();
  }

  Future<void> loginWithPhone({
    required String phone,
    required String otp,
    String? name,
  }) async {
    state = state.copyWith(loading: true);
    try {
      final res = await _dio.post(
        '/auth/phone-login',
        data: {
          'phone': phone,
          'otp': otp,
          if (name != null && name.trim().isNotEmpty) 'name': name.trim(),
        },
      );
      final data = res.data as Map<String, dynamic>;
      await _tokens.saveTokens(
        accessToken: data['token'] as String,
        refreshToken: data['refreshToken'] as String?,
      );
      await refreshMe();
    } finally {
      state = state.copyWith(loading: false);
    }
  }

  Future<String?> forgotPassword(String email) async {
    final res = await _dio.post('/auth/forgot-password', data: {'email': email});
    final data = res.data as Map<String, dynamic>;
    return data['devResetCode']?.toString();
  }

  Future<void> resetPassword({
    required String email,
    required String resetCode,
    required String newPassword,
  }) async {
    await _dio.post(
      '/auth/reset-password',
      data: {'email': email, 'resetCode': resetCode, 'newPassword': newPassword},
    );
  }

  Future<void> updateAllergies(List<String> ingredientIds) async {
    await _dio.put('/auth/profile', data: {'allergyIngredientIds': ingredientIds});
    await refreshMe();
  }

  Future<void> logout() async {
    try {
      final refresh = await _tokens.getRefreshToken();
      await _dio.post('/auth/logout', data: {'refreshToken': refresh});
    } catch (_) {}
    await _tokens.clear();
    state = const AuthState(initialized: true, user: null);
  }
}

final authProvider = NotifierProvider<AuthNotifier, AuthState>(AuthNotifier.new);
