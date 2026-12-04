import React from 'react';
import { useLocation } from 'wouter';
import { ShieldAlert, Lock, ArrowRight, ExternalLink } from 'lucide-react';
import { useApp } from '@/context/AppContext';

interface ProtectedRouteProps {
  allowedRoles?: string[];
  requiredPermission?: string;
  children: React.ReactNode;
}

export function ProtectedRoute({
  allowedRoles,
  requiredPermission,
  children,
}: ProtectedRouteProps) {
  const { user, authLoading, lang, hasRole, hasPermission } = useApp();
  const [, setLocation] = useLocation();
  const isAr = lang === 'ar';

  if (authLoading) {
    return (
      <div className="max-w-md mx-auto px-5 py-20 text-center text-sm text-zinc-500">
        {isAr ? 'جاري التحقق من الصلاحيات...' : 'Verifying session & role permissions...'}
      </div>
    );
  }

  if (!user) {
    return (
      <div className="max-w-md mx-auto px-5 py-16">
        <div className="rounded-3xl bg-white border border-zinc-200 p-8 text-center space-y-5 shadow-xs">
          <div className="w-12 h-12 rounded-2xl bg-zinc-100 text-zinc-800 flex items-center justify-center mx-auto">
            <Lock className="w-5 h-5" />
          </div>
          <div className="space-y-1.5">
            <h2 className="font-display text-2xl font-bold text-zinc-900">
              {isAr ? 'تسجيل الدخول مطلوب' : 'Authentication Required'}
            </h2>
            <p className="text-xs text-zinc-500 leading-relaxed">
              {isAr
                ? 'يرجى تسجيل الدخول برقم الموبايل أو البريد الإلكتروني للوصول إلى هذه الصفحة المحمية.'
                : 'Please sign in with your mobile phone number or email to access this protected area.'}
            </p>
          </div>
          <button
            onClick={() => setLocation('/auth')}
            className="w-full py-3.5 rounded-2xl bg-zinc-900 hover:bg-zinc-800 text-white text-sm font-medium flex items-center justify-center gap-2 cursor-pointer transition-colors"
          >
            <span>{isAr ? 'تسجيل الدخول الآن' : 'Go to Sign In'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    );
  }

  const roleAllowed = !allowedRoles || hasRole(...allowedRoles);
  const permAllowed = !requiredPermission || hasPermission(requiredPermission);

  if (!roleAllowed || !permAllowed) {
    const isStaff = ['PHARMACIST', 'DATA_TEAM', 'ADMIN'].includes(user.role);
    return (
      <div className="max-w-lg mx-auto px-5 py-16">
        <div className="rounded-3xl bg-white border border-rose-200 p-8 text-center space-y-5 shadow-xs">
          <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <div className="space-y-1.5">
            <div className="inline-block px-3 py-1 rounded-full bg-rose-50 text-rose-700 text-xs font-semibold">
              403 · {isAr ? 'غير مصرح لهذا الدور' : 'Role Authorization Denied'}
            </div>
            <h2 className="font-display text-2xl font-bold text-zinc-900 pt-1">
              {isAr ? 'هذه الصفحة مخصصة لصلاحية أخرى' : 'Insufficient Role Permissions'}
            </h2>
            <p className="text-xs text-zinc-500 leading-relaxed">
              {isAr
                ? `حسابك الحالي مسجل بدور (${user.role})، بينما تتطلب هذه الصفحة دور (${(allowedRoles || []).join(' أو ')}).`
                : `Your account has role (${user.role}), while this route requires (${(allowedRoles || []).join(' or ')}).`}
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5 justify-center pt-1">
            {isStaff && (
              <a
                href="http://localhost:5174"
                className="px-5 py-3 rounded-2xl bg-zinc-900 text-white text-xs font-medium inline-flex items-center justify-center gap-2"
              >
                <ExternalLink className="w-4 h-4" />
                <span>{isAr ? 'الانتقال لبوابة الموظفين (5174)' : 'Open Staff Portal (5174)'}</span>
              </a>
            )}
            <button
              onClick={() => setLocation('/auth')}
              className="px-5 py-3 rounded-2xl border border-zinc-200 hover:bg-zinc-50 text-zinc-800 text-xs font-medium cursor-pointer"
            >
              {isAr ? 'إدارة الحساب والصلاحيات' : 'Manage Account & Role'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
