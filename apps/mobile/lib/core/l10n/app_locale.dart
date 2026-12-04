import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:shared_preferences/shared_preferences.dart';

const _langPrefKey = 'evalyzer_mobile_lang';

class LocaleNotifier extends Notifier<Locale> {
  @override
  Locale build() {
    _loadSaved();
    return const Locale('ar');
  }

  Future<void> _loadSaved() async {
    final prefs = await SharedPreferences.getInstance();
    final saved = prefs.getString(_langPrefKey);
    if (saved == 'en' || saved == 'ar') {
      state = Locale(saved!);
    }
  }

  Future<void> setLocale(Locale locale) async {
    state = locale;
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(_langPrefKey, locale.languageCode);
  }

  Future<void> toggle() async {
    await setLocale(state.languageCode == 'ar' ? const Locale('en') : const Locale('ar'));
  }
}

final localeProvider = NotifierProvider<LocaleNotifier, Locale>(LocaleNotifier.new);

class S {
  final bool isAr;
  const S(this.isAr);

  static S of(bool isAr) => S(isAr);

  String get appTitle => 'Evalyzer';
  String get subtitle => isAr ? 'عناية شخصية من إيفا' : 'Personal Care · Eva';
  String get juliaGreeting => isAr
      ? 'انا جوليا مستشارتك الشخصية للعناية ببشرتك وشعرك وجاهزة ديماً لمساعدتك.'
      : "I'm Julia, your personal skincare and haircare advisor, always ready to help.";

  String get signIn => isAr ? 'تسجيل الدخول' : 'Sign In';
  String get createAccount => isAr ? 'حساب جديد' : 'Create Account';
  String get mobileOtp => isAr ? 'دخول بالموبايل' : 'Mobile OTP';
  String get email => isAr ? 'البريد الإلكتروني' : 'Email';
  String get password => isAr ? 'كلمة المرور' : 'Password';
  String get fullName => isAr ? 'الاسم الكامل' : 'Full Name';
  String get phone => isAr ? 'رقم الموبايل' : 'Mobile Number';
  String get region => isAr ? 'المحافظة' : 'Governorate';
  String get safeCatalogTab => isAr ? 'المنتجات' : 'Safe Shop';
  String get routineTab => isAr ? 'روتيني' : 'Routine';
  String get pharmaciesTab => isAr ? 'الصيدليات' : 'Pharmacies';
  String get profileTab => isAr ? 'حسابي' : 'Account';
  String get addToBag => isAr ? 'أضف للسلة' : 'Add to Bag';
  String get directions => isAr ? 'الاتجاهات' : 'Directions';
  String get callPharmacy => isAr ? 'اتصال' : 'Call';
}
