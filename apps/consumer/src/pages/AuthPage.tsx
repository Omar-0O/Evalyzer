import React, { useState } from 'react';
import { useLocation } from 'wouter';
import { EGYPT_REGIONS } from '@evalyzer/shared';
import {
  Phone,
  Mail,
  ShieldCheck,
  KeyRound,
  LogOut,
  ExternalLink,
  Store,
  UserCheck,
  CheckCircle2,
} from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { apiFetch } from '@/lib/api';
import { toast } from 'sonner';

const ROLE_LABELS: Record<string, { ar: string; en: string; badge: string }> = {
  GUEST: { ar: 'زائر عام (Guest)', en: 'Public Guest', badge: 'bg-[#EFECE6] text-[#55504A]' },
  CONSUMER: { ar: 'عميل (Consumer)', en: 'Consumer', badge: 'bg-[#F3E8EE] text-[#6B2D45]' },
  PHARMACIST: { ar: 'صيدلي فرع (Pharmacist)', en: 'Pharmacist', badge: 'bg-emerald-50 text-emerald-700' },
  PHARMACY_ADMIN: { ar: 'أدمن الصيدلية (Pharmacy Admin)', en: 'Pharmacy Admin', badge: 'bg-amber-50 text-amber-800' },
  DATA_TEAM: { ar: 'محلل بيانات (Data Team)', en: 'Data Team Analyst', badge: 'bg-sky-50 text-sky-700' },
  ADMIN: { ar: 'مدير النظام (System Admin)', en: 'System Admin', badge: 'bg-violet-50 text-violet-700' },
};

export default function AuthPage() {
  const [, setLocation] = useLocation();
  const { user, lang, login, requestPhoneOtp, loginWithPhone, register, changePassword, logout } = useApp();
  const isAr = lang === 'ar';

  const [tab, setTab] = useState<'PHONE' | 'EMAIL' | 'REGISTER'>('PHONE');
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [devOtpHint, setDevOtpHint] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [region, setRegion] = useState('CAIRO');
  const [loading, setLoading] = useState(false);

  // Forgot/Reset Password state
  const [showForgot, setShowForgot] = useState(false);
  const [resetCode, setResetCode] = useState('');
  const [resetRequested, setResetRequested] = useState(false);
  const [devResetHint, setDevResetHint] = useState<string | null>(null);

  // Password update form for logged-in users
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [updatingPass, setUpdatingPass] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      if (tab === 'PHONE') {
        if (!otpSent) {
          const otpRes = await requestPhoneOtp(phone);
          setOtpSent(true);
          setDevOtpHint(otpRes.devOtp || null);
          toast.success(
            otpRes.devOtp
              ? isAr
                ? `تم إرسال كود التحقق (${otpRes.devOtp})`
                : `OTP sent (Demo code: ${otpRes.devOtp})`
              : isAr
              ? 'تم إرسال كود التحقق إلى رقمك'
              : 'Verification OTP sent to your phone'
          );
          return;
        }
        await loginWithPhone({ phone, otp, name: name || undefined, region });
        toast.success(isAr ? 'تم تسجيل الدخول برقم الموبايل!' : 'Signed in via mobile phone!');
        setLocation('/profile');
      } else if (tab === 'EMAIL') {
        if (showForgot) {
          if (!resetRequested) {
            const res = await apiFetch<{ message: string; devResetCode?: string }>('/auth/forgot-password', {
              method: 'POST',
              body: JSON.stringify({ email }),
            });
            setResetRequested(true);
            setDevResetHint(res.devResetCode || null);
            toast.success(res.message);
            return;
          }
          await apiFetch('/auth/reset-password', {
            method: 'POST',
            body: JSON.stringify({ email, code: resetCode, newPassword: password }),
          });
          setShowForgot(false);
          setResetRequested(false);
          setResetCode('');
          setDevResetHint(null);
          toast.success(isAr ? 'تم تغيير كلمة المرور، يمكنك الدخول الآن' : 'Password reset! You can sign in now.');
          return;
        }
        const loggedUser = await login(email, password);
        toast.success(isAr ? `مرحباً بعودتك ${loggedUser.name}` : `Welcome back, ${loggedUser.name}`);
        if (loggedUser.role === 'CONSUMER') {
          setLocation('/profile');
        }
      } else {
        await register({ name, email, password, phone: phone || undefined, region });
        toast.success(isAr ? 'تم إنشاء حسابك بنجاح!' : 'Account created!');
        setLocation('/profile');
      }
    } catch (err: any) {
      toast.error(err.message || (isAr ? 'تعذر تسجيل الدخول' : 'Authentication failed'));
    } finally {
      setLoading(false);
    }
  };

  const quickDemoLogin = async (demoEmail: string) => {
    setLoading(true);
    try {
      const loggedUser = await login(demoEmail, 'Password123!');
      toast.success(`${loggedUser.name} (${loggedUser.role})`);
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setUpdatingPass(true);
    try {
      await changePassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      toast.success(isAr ? 'تم تحديث كلمة المرور بنجاح' : 'Password updated');
    } catch (err: any) {
      toast.error(err.message || 'Failed to update password');
    } finally {
      setUpdatingPass(false);
    }
  };

  if (user) {
    const roleMeta = ROLE_LABELS[user.role] || ROLE_LABELS.CONSUMER;
    const isStaff = ['PHARMACIST', 'PHARMACY_ADMIN', 'DATA_TEAM', 'ADMIN'].includes(user.role);

    return (
      <div className="max-w-3xl mx-auto px-5 py-10 space-y-6">
        <div className="rounded-3xl glass-surface p-7 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-zinc-100 pb-5">
            <div className="flex items-center gap-4">
              <img src="/ai-sphere.png" alt="Evalyzer" className="w-12 h-12 object-contain" />
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h1 className="font-display text-2xl font-bold text-zinc-900">{user.name}</h1>
                  <span className={`px-3 py-1 rounded-full text-xs font-semibold ${roleMeta.badge}`}>
                    {isAr ? roleMeta.ar : roleMeta.en}
                  </span>
                </div>
                <p className="text-xs text-zinc-500 mt-1">
                  {user.email} {user.phone ? `· ${user.phone}` : ''} · {user.region}
                </p>
              </div>
            </div>

            <button
              onClick={logout}
              className="px-4 py-2.5 rounded-2xl border border-zinc-200 hover:bg-zinc-50 text-zinc-700 text-xs font-medium flex items-center gap-1.5 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>{isAr ? 'تسجيل الخروج' : 'Sign Out'}</span>
            </button>
          </div>

          {/* Authorized Destinations for Current Role */}
          <div className="space-y-3">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
              {isAr ? 'الواجهات المصرح بها لدورك الحالي' : 'Authorized Portals for Your Role'}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {(user.role === 'CONSUMER' || user.role === 'ADMIN') && (
                <button
                  onClick={() => setLocation('/profile')}
                  className="p-4 rounded-2xl border border-zinc-200 hover:border-fuchsia-300 bg-zinc-50/60 text-start flex items-center justify-between cursor-pointer transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <UserCheck className="w-5 h-5 text-fuchsia-600" />
                    <div>
                      <div className="text-sm font-semibold text-zinc-900">
                        {isAr ? 'ملفي الشخصي وروتيناتي' : 'Consumer Profile & Routines'}
                      </div>
                      <div className="text-xs text-zinc-500">/profile</div>
                    </div>
                  </div>
                </button>
              )}

              {user.pharmacyCode && (
                <button
                  onClick={() => setLocation(`/kiosk/${user.pharmacyCode}`)}
                  className="p-4 rounded-2xl border border-zinc-200 hover:border-emerald-300 bg-zinc-50/60 text-start flex items-center justify-between cursor-pointer transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <Store className="w-5 h-5 text-emerald-600" />
                    <div>
                      <div className="text-sm font-semibold text-zinc-900">
                        {isAr ? `كشك صيدلية الفرع (${user.pharmacyCode})` : `Branch Kiosk (${user.pharmacyCode})`}
                      </div>
                      <div className="text-xs text-zinc-500">/kiosk/{user.pharmacyCode}</div>
                    </div>
                  </div>
                </button>
              )}

              {isStaff && (
                <a
                  href={`http://localhost:5174/${
                    user.role === 'PHARMACIST'
                      ? 'pharmacy'
                      : user.role === 'PHARMACY_ADMIN'
                      ? 'pharmacy-admin'
                      : user.role === 'DATA_TEAM'
                      ? 'data-team'
                      : 'admin'
                  }`}
                  className="p-4 rounded-2xl border border-zinc-200 hover:border-violet-300 bg-zinc-50/60 text-start flex items-center justify-between transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <ShieldCheck className="w-5 h-5 text-violet-600" />
                    <div>
                      <div className="text-sm font-semibold text-zinc-900">
                        {isAr ? 'بوابة العمليات والإدارة' : 'Operations & Role Portal'}
                      </div>
                      <div className="text-xs text-zinc-500">http://localhost:5174</div>
                    </div>
                  </div>
                  <ExternalLink className="w-4 h-4 text-zinc-400" />
                </a>
              )}
            </div>
          </div>

          {/* Active RBAC Permissions Matrix */}
          {user.permissions && user.permissions.length > 0 && (
            <div className="space-y-2.5 pt-2">
              <div className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                {isAr ? 'الصلاحيات الممنوحة (RBAC Permissions)' : 'Granted RBAC Permissions'}
              </div>
              <div className="flex flex-wrap gap-2">
                {user.permissions.map((perm) => (
                  <span
                    key={perm}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-zinc-100 text-zinc-700 text-xs font-mono"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                    {perm}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Password Change Card */}
        <div className="rounded-3xl bg-white border border-zinc-200 p-7 space-y-4 shadow-xs">
          <div className="flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-zinc-700" />
            <h2 className="font-display text-lg font-bold text-zinc-900">
              {isAr ? 'تغيير كلمة المرور' : 'Change Password'}
            </h2>
          </div>
          <form onSubmit={handlePasswordChange} className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder={isAr ? 'كلمة المرور الحالية' : 'Current password'}
              className="px-4 py-3 rounded-2xl border border-zinc-200 bg-zinc-50 text-sm focus:outline-none focus:border-zinc-900"
            />
            <input
              type="password"
              required
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder={isAr ? 'كلمة المرور الجديدة (8+ أحرف)' : 'New password (min 8 chars)'}
              className="px-4 py-3 rounded-2xl border border-zinc-200 bg-zinc-50 text-sm focus:outline-none focus:border-zinc-900"
            />
            <button
              disabled={updatingPass}
              type="submit"
              className="py-3 px-5 rounded-2xl bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-medium cursor-pointer disabled:opacity-50"
            >
              {updatingPass ? '...' : isAr ? 'تحديث كلمة المرور' : 'Update Password'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-5 py-10">
      <div className="grid grid-cols-1 md:grid-cols-12 rounded-3xl bg-white border border-zinc-200 shadow-xs overflow-hidden">
        {/* Form Side */}
        <div className="md:col-span-7 p-7 md:p-9 space-y-6">
          <div className="flex items-center gap-3">
            <img src="/ai-sphere.png" alt="Evalyzer" className="w-11 h-11 object-contain" />
            <div>
              <h1 className="font-display text-2xl font-bold text-zinc-900">
                {isAr ? 'تسجيل الدخول وإنشاء الحساب' : 'Sign In & Account Access'}
              </h1>
              <p className="text-xs text-zinc-500">
                {isAr
                  ? 'نظام تحقق وصلاحيات موحد للعملاء، الصيادلة، فريق البيانات، والإدارة'
                  : 'Unified Authentication & RBAC across Consumer, Pharmacy, Data Team & Admin'}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-zinc-100">
            <button
              type="button"
              onClick={() => setTab('PHONE')}
              className={`py-2.5 rounded-xl text-xs font-medium cursor-pointer transition-colors ${
                tab === 'PHONE' ? 'bg-white text-zinc-900 shadow-2xs' : 'text-zinc-600'
              }`}
            >
              {isAr ? 'برقم الموبايل' : 'Mobile Phone'}
            </button>
            <button
              type="button"
              onClick={() => setTab('EMAIL')}
              className={`py-2.5 rounded-xl text-xs font-medium cursor-pointer transition-colors ${
                tab === 'EMAIL' ? 'bg-white text-zinc-900 shadow-2xs' : 'text-zinc-600'
              }`}
            >
              {isAr ? 'البريد الإلكتروني' : 'Email Login'}
            </button>
            <button
              type="button"
              onClick={() => setTab('REGISTER')}
              className={`py-2.5 rounded-xl text-xs font-medium cursor-pointer transition-colors ${
                tab === 'REGISTER' ? 'bg-white text-zinc-900 shadow-2xs' : 'text-zinc-600'
              }`}
            >
              {isAr ? 'حساب جديد' : 'Register'}
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {tab === 'PHONE' && (
              <>
                <div>
                  <label className="block text-xs font-medium text-zinc-600 mb-1.5">
                    {isAr ? 'رقم الموبايل المصري' : 'Mobile Phone Number'}
                  </label>
                  <input
                    required
                    type="tel"
                    dir="ltr"
                    value={phone}
                    onChange={(e) => {
                      setPhone(e.target.value);
                      setOtpSent(false);
                      setOtp('');
                    }}
                    placeholder="010 9555 6677"
                    className="w-full px-4 py-3 rounded-2xl border border-zinc-200 bg-zinc-50 text-sm focus:outline-none focus:border-zinc-900"
                  />
                </div>
                {otpSent && (
                  <div>
                    <label className="block text-xs font-medium text-zinc-600 mb-1.5">
                      {isAr ? 'كود التحقق (OTP)' : 'Verification Code (OTP)'}
                    </label>
                    <input
                      required
                      type="text"
                      dir="ltr"
                      maxLength={6}
                      value={otp}
                      onChange={(e) => setOtp(e.target.value)}
                      placeholder="6-digit OTP"
                      className="w-full px-4 py-3 rounded-2xl border border-fuchsia-300 bg-fuchsia-50/40 text-sm font-mono tracking-widest focus:outline-none focus:border-zinc-900"
                    />
                    {devOtpHint && (
                      <p className="text-[11px] text-fuchsia-700 mt-1 font-mono">
                        {isAr ? `كود التجربة (Simulation): ${devOtpHint}` : `Demo OTP: ${devOtpHint}`}
                      </p>
                    )}
                  </div>
                )}
                <div>
                  <label className="block text-xs font-medium text-zinc-600 mb-1.5">
                    {isAr ? 'الاسم (عند أول زيارة)' : 'Name (for first visit)'}
                  </label>
                  <input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder={isAr ? 'سارة أحمد' : 'Sara Ahmed'}
                    className="w-full px-4 py-3 rounded-2xl border border-zinc-200 bg-zinc-50 text-sm focus:outline-none focus:border-zinc-900"
                  />
                </div>
              </>
            )}

            {tab === 'EMAIL' && (
              <>
                <div>
                  <label className="block text-xs font-medium text-zinc-600 mb-1.5">Email</label>
                  <input
                    required
                    type="email"
                    dir="ltr"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="sara@evalyzer.com"
                    className="w-full px-4 py-3 rounded-2xl border border-zinc-200 bg-zinc-50 text-sm focus:outline-none focus:border-zinc-900"
                  />
                </div>
                {showForgot && resetRequested && (
                  <div>
                    <label className="block text-xs font-medium text-zinc-600 mb-1.5">
                      {isAr ? 'كود الاستعادة' : 'Reset Code'}
                    </label>
                    <input
                      required
                      type="text"
                      dir="ltr"
                      value={resetCode}
                      onChange={(e) => setResetCode(e.target.value)}
                      placeholder="6-digit code"
                      className="w-full px-4 py-3 rounded-2xl border border-fuchsia-300 bg-fuchsia-50/40 text-sm font-mono"
                    />
                    {devResetHint && (
                      <p className="text-[11px] text-fuchsia-700 mt-1 font-mono">
                        {isAr ? `كود التجربة: ${devResetHint}` : `Demo Reset Code: ${devResetHint}`}
                      </p>
                    )}
                  </div>
                )}
                {(!showForgot || resetRequested) && (
                  <div>
                    <label className="block text-xs font-medium text-zinc-600 mb-1.5">
                      {showForgot ? (isAr ? 'كلمة المرور الجديدة (8+ أحرف)' : 'New Password (8+ chars)') : 'Password'}
                    </label>
                    <input
                      required
                      type="password"
                      minLength={showForgot ? 8 : undefined}
                      dir="ltr"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full px-4 py-3 rounded-2xl border border-zinc-200 bg-zinc-50 text-sm focus:outline-none focus:border-zinc-900"
                    />
                  </div>
                )}
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      setShowForgot((v) => !v);
                      setResetRequested(false);
                      setResetCode('');
                      setDevResetHint(null);
                    }}
                    className="text-xs text-fuchsia-700 hover:underline cursor-pointer"
                  >
                    {showForgot
                      ? isAr
                        ? 'العودة لتسجيل الدخول'
                        : 'Back to Sign In'
                      : isAr
                      ? 'نسيت كلمة المرور؟'
                      : 'Forgot password?'}
                  </button>
                </div>
              </>
            )}

            {tab === 'REGISTER' && (
              <>
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={isAr ? 'الاسم الكامل' : 'Full name'}
                  className="w-full px-4 py-3 rounded-2xl border border-zinc-200 bg-zinc-50 text-sm focus:outline-none focus:border-zinc-900"
                />
                <input
                  required
                  type="email"
                  dir="ltr"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="w-full px-4 py-3 rounded-2xl border border-zinc-200 bg-zinc-50 text-sm focus:outline-none focus:border-zinc-900"
                />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="tel"
                    dir="ltr"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="010 1234 5678"
                    className="w-full px-4 py-3 rounded-2xl border border-zinc-200 bg-zinc-50 text-sm focus:outline-none focus:border-zinc-900"
                  />
                  <select
                    value={region}
                    onChange={(e) => setRegion(e.target.value)}
                    className="w-full px-4 py-3 rounded-2xl border border-zinc-200 bg-zinc-50 text-sm focus:outline-none focus:border-zinc-900"
                  >
                    {EGYPT_REGIONS.map((r) => (
                      <option key={r.code} value={r.code}>
                        {isAr ? r.nameAr : r.nameEn}
                      </option>
                    ))}
                  </select>
                </div>
                <input
                  required
                  type="password"
                  minLength={8}
                  dir="ltr"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={isAr ? 'كلمة المرور (8+ أحرف)' : 'Password (min 8 chars)'}
                  className="w-full px-4 py-3 rounded-2xl border border-zinc-200 bg-zinc-50 text-sm focus:outline-none focus:border-zinc-900"
                />
              </>
            )}

            <button
              disabled={loading}
              type="submit"
              className="w-full py-3.5 rounded-2xl bg-zinc-900 hover:bg-zinc-800 text-white font-medium text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 transition-colors"
            >
              {tab === 'PHONE' ? <Phone className="w-4 h-4" /> : <Mail className="w-4 h-4" />}
              <span>
                {loading
                  ? '...'
                  : tab === 'PHONE' && !otpSent
                  ? isAr
                    ? 'إرسال كود التحقق (OTP)'
                    : 'Send Verification OTP'
                  : tab === 'EMAIL' && showForgot
                  ? resetRequested
                    ? isAr
                      ? 'تعيين كلمة المرور الجديدة'
                      : 'Reset Password'
                    : isAr
                    ? 'إرسال كود الاستعادة'
                    : 'Send Reset Code'
                  : tab === 'REGISTER'
                  ? isAr
                    ? 'إنشاء الحساب'
                    : 'Create Account'
                  : isAr
                  ? 'دخول'
                  : 'Sign In'}
              </span>
            </button>
          </form>
        </div>

        {/* Role Quick Test & Kiosk Directory Side */}
        <div className="md:col-span-5 bg-zinc-50 border-t md:border-t-0 md:border-s border-zinc-200 p-7 flex flex-col justify-between space-y-6">
          <div className="space-y-3">
            <div className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
              {isAr ? 'تجربة الأدوار والصلاحيات (RBAC)' : 'Quick Role RBAC Accounts'}
            </div>
            {[
              { role: 'CONSUMER', email: 'sara@evalyzer.com', labelAr: 'عميل (Consumer)', labelEn: 'Consumer Account' },
              { role: 'PHARMACIST', email: 'pharmacist@evalyzer.com', labelAr: 'صيدلي فرع المعادي (EVA-CAI-01)', labelEn: 'Pharmacist (EVA-CAI-01)' },
              { role: 'DATA_TEAM', email: 'datateam@evalyzer.com', labelAr: 'فريق البيانات (Data Team)', labelEn: 'Data Team Analyst' },
              { role: 'ADMIN', email: 'admin@evalyzer.com', labelAr: 'مدير النظام (Admin)', labelEn: 'System Admin' },
            ].map((acc) => (
              <button
                key={acc.email}
                type="button"
                onClick={() => quickDemoLogin(acc.email)}
                className="w-full p-3 rounded-2xl bg-white border border-zinc-200 hover:border-zinc-400 text-start transition-colors cursor-pointer"
              >
                <div className="text-xs font-semibold text-zinc-900">
                  {isAr ? acc.labelAr : acc.labelEn}
                </div>
                <div className="text-[11px] text-zinc-500 font-mono">{acc.email}</div>
              </button>
            ))}
          </div>

          <div className="pt-4 border-t border-zinc-200 space-y-2">
            <div className="text-xs font-semibold text-zinc-700">
              {isAr ? 'روابط أكشاك الصيدليات العامة (بدون AppBar)' : 'Public Pharmacy Kiosk Links'}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {['EVA-CAI-01', 'EVA-ALX-01', 'EVA-GIZ-01'].map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => setLocation(`/kiosk/${code}`)}
                  className="px-3 py-1.5 rounded-xl bg-white border border-zinc-200 hover:border-fuchsia-400 text-xs font-mono text-zinc-700 cursor-pointer"
                >
                  /kiosk/{code}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
