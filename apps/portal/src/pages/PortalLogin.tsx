import { useState } from 'react';
import { ShieldCheck, Store, BarChart3, Languages } from 'lucide-react';
import { portalFetch, setPortalRefreshToken, setPortalToken } from '@/lib/api';
import { usePortalLang } from '@/context/PortalLangContext';
import { toast } from 'sonner';

interface PortalLoginProps {
  onSuccess: (user: any) => void;
}

export default function PortalLogin({ onSuccess }: PortalLoginProps) {
  const { isAr, dir, toggleLang } = usePortalLang();
  const [email, setEmail] = useState('admin@evalyzer.com');
  const [password, setPassword] = useState('Password123!');
  const [loading, setLoading] = useState(false);

  const handleLogin = async (loginEmail: string, loginPass: string) => {
    setLoading(true);
    try {
      const res = await portalFetch<{ token: string; refreshToken?: string; user: any }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: loginEmail, password: loginPass }),
      });
      if (res.user.role === 'CONSUMER') {
        throw new Error(
          isAr
            ? '403 Forbidden: حسابات العملاء غير مصرح لها بدخول بوابة العمليات. استخدم تطبيق المستهلك (5173).'
            : '403 Forbidden: Consumer accounts cannot access the Staff Portal. Please open the Consumer app (5173).'
        );
      }
      setPortalToken(res.token);
      if (res.refreshToken) setPortalRefreshToken(res.refreshToken);
      toast.success(isAr ? `مرحباً ${res.user.name} (${res.user.role})` : `Welcome ${res.user.name} (${res.user.role})`);
      onSuccess(res.user);
    } catch (err: any) {
      toast.error(err.message || (isAr ? 'تعذر تسجيل الدخول' : 'Unable to sign in'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div dir={dir} className="min-h-screen flex items-center justify-center bg-[#FAFAFC] p-6 relative">
      <button
        type="button"
        onClick={toggleLang}
        className="fixed top-5 end-5 px-3.5 py-2 rounded-full bg-white border border-zinc-200 hover:border-zinc-400 text-xs font-semibold text-zinc-700 inline-flex items-center gap-1.5 shadow-2xs cursor-pointer"
      >
        <Languages className="w-3.5 h-3.5 text-fuchsia-600" />
        <span>{isAr ? 'English' : 'العربية'}</span>
      </button>

      <div className="w-full max-w-4xl grid grid-cols-1 md:grid-cols-2 bg-white rounded-3xl border border-zinc-200/90 shadow-sm overflow-hidden">
        {/* Clean Brand & RBAC Quick Selector Side */}
        <div className="bg-zinc-50/80 border-b md:border-b-0 md:border-e border-zinc-200 p-8 md:p-10 flex flex-col justify-between">
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-white border border-zinc-200 p-1.5 shadow-2xs">
                <img src="/ai-sphere.png" alt="Evalyzer" className="w-full h-full object-contain" />
              </div>
              <span className="px-2.5 py-1 rounded-full bg-fuchsia-50 border border-fuchsia-200/70 text-[11px] font-semibold text-fuchsia-800">
                Eva Cosmetics · v2.1
              </span>
            </div>
            <div className="space-y-2">
              <h1 className="font-display text-3xl font-bold text-zinc-900 leading-snug">
                {isAr ? 'بوابة عمليات Evalyzer' : 'Evalyzer Operations Suite'}
              </h1>
              <p className="text-sm text-zinc-600 leading-relaxed">
                {isAr
                  ? 'منصة موحدة ومؤمنة بصلاحيات الأدوار (RBAC) لصيادلة الفروع، مديري الصيدليات، فريق البيانات، وإدارة المنصة.'
                  : 'Unified RBAC-secured workspace for Branch Pharmacists, Pharmacy Admins, Data Scientists, and Platform Governance.'}
              </p>
            </div>
          </div>

          <div className="space-y-2.5 pt-8">
            <div className="text-[11px] text-zinc-400 font-semibold uppercase tracking-wider">
              {isAr ? 'حسابات الأدوار الجاهزة للتجربة' : 'Demo Role Accounts'}
            </div>

            {[
              {
                email: 'admin@evalyzer.com',
                icon: ShieldCheck,
                color: 'text-fuchsia-600',
                titleAr: 'ADMIN · أدمن المنصة الشاملة',
                titleEn: 'ADMIN · Platform Governance',
              },
              {
                email: 'maadi.admin@evalyzer.com',
                icon: Store,
                color: 'text-violet-600',
                titleAr: 'PHARMACY_ADMIN · مدير الصيدلية',
                titleEn: 'PHARMACY_ADMIN · Branch Manager',
              },
              {
                email: 'pharmacist@evalyzer.com',
                icon: Store,
                color: 'text-emerald-600',
                titleAr: 'PHARMACIST · بوابة الصيدلي (EVA-CAI-01)',
                titleEn: 'PHARMACIST · Branch Booth (EVA-CAI-01)',
              },
              {
                email: 'datateam@evalyzer.com',
                icon: BarChart3,
                color: 'text-sky-600',
                titleAr: 'DATA_TEAM · بوابة تحليلات البيانات',
                titleEn: 'DATA_TEAM · Market Analytics',
              },
            ].map((acc) => {
              const Icon = acc.icon;
              return (
                <button
                  key={acc.email}
                  type="button"
                  onClick={() => void handleLogin(acc.email, 'Password123!')}
                  className="w-full p-3.5 rounded-2xl bg-white hover:border-zinc-400 border border-zinc-200 flex items-center gap-3 text-start transition-colors cursor-pointer"
                >
                  <Icon className={`w-5 h-5 ${acc.color} shrink-0`} />
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-zinc-900 truncate">
                      {isAr ? acc.titleAr : acc.titleEn}
                    </div>
                    <div className="text-[11px] text-zinc-500 font-mono" dir="ltr">
                      {acc.email}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Form Side */}
        <div className="p-8 md:p-10 flex flex-col justify-center space-y-6 bg-white">
          <div>
            <h2 className="font-display text-3xl font-bold text-zinc-900">
              {isAr ? 'تسجيل الدخول' : 'Sign In'}
            </h2>
            <p className="text-xs text-zinc-500 mt-1.5">
              {isAr
                ? 'أدخل بيانات حساب فريق العمل للمتابعة إلى البوابة المصرح بها'
                : 'Enter your staff credentials to access your authorized workspace'}
            </p>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleLogin(email, password);
            }}
            className="space-y-4"
          >
            <div>
              <label className="block text-xs font-medium text-zinc-600 mb-1.5">
                {isAr ? 'البريد الإلكتروني' : 'Email Address'}
              </label>
              <input
                type="email"
                required
                dir="ltr"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-4 py-3 rounded-2xl border border-zinc-200 bg-zinc-50 text-sm focus:outline-none focus:border-zinc-900"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-600 mb-1.5">
                {isAr ? 'كلمة المرور' : 'Password'}
              </label>
              <input
                type="password"
                required
                dir="ltr"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-4 py-3 rounded-2xl border border-zinc-200 bg-zinc-50 text-sm focus:outline-none focus:border-zinc-900"
              />
            </div>

            <button
              disabled={loading}
              type="submit"
              className="w-full py-3.5 rounded-2xl gold-btn font-medium text-sm cursor-pointer disabled:opacity-50"
            >
              {loading ? '...' : isAr ? 'تسجيل الدخول' : 'Sign In'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
