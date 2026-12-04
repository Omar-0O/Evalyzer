import React, { useEffect, useState } from 'react';
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
  useNavigate,
  useLocation,
} from 'react-router-dom';
import { Toaster, toast } from 'sonner';
import { ShieldAlert, KeyRound, Languages, X } from 'lucide-react';
import {
  getPortalRefreshToken,
  getPortalToken,
  portalFetch,
  setPortalRefreshToken,
  setPortalToken,
} from './lib/api';
import { PortalLangProvider, usePortalLang } from './context/PortalLangContext';
import PortalLogin from './pages/PortalLogin';
import PharmacyPortal from './pages/PharmacyPortal';
import PharmacyAdminPortal from './pages/PharmacyAdminPortal';
import AdminPortal from './pages/AdminPortal';
import DataTeamPortal from './pages/DataTeamPortal';

function defaultPathForRole(role?: string) {
  if (role === 'PHARMACIST') return '/pharmacy';
  if (role === 'PHARMACY_ADMIN') return '/pharmacy-admin';
  if (role === 'DATA_TEAM') return '/data-team';
  if (role === 'ADMIN') return '/admin';
  return '/login';
}

function RequireRole({
  user,
  allowedRoles,
  children,
}: {
  user: any | null;
  allowedRoles: string[];
  children: React.ReactNode;
}) {
  const navigate = useNavigate();
  const { isAr } = usePortalLang();

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (!allowedRoles.includes(user.role)) {
    return (
      <div className="min-h-screen bg-[#FAFAFC] flex items-center justify-center p-6">
        <div className="max-w-lg w-full rounded-3xl bg-white border border-rose-200 p-8 text-center space-y-5 shadow-xs">
          <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <div className="space-y-1.5">
            <span className="inline-block px-3 py-1 rounded-full bg-rose-50 text-rose-700 text-xs font-semibold">
              {isAr ? '403 · غير مصرح لهذا الدور' : '403 · Role Authorization Denied'}
            </span>
            <h1 className="font-display text-2xl font-bold text-zinc-900 pt-1">
              {isAr ? 'لا تملك صلاحية الوصول إلى هذه البوابة' : 'Access Restricted for Your Role'}
            </h1>
            <p className="text-xs text-zinc-500 leading-relaxed">
              {isAr ? (
                <>
                  حسابك الحالي يعمل بدور <strong>({user.role})</strong>، بينما تتطلب هذه الصفحة دور{' '}
                  <strong>({allowedRoles.join(' أو ')})</strong>.
                </>
              ) : (
                <>
                  Your account operates under <strong>({user.role})</strong>, while this workspace requires{' '}
                  <strong>({allowedRoles.join(' or ')})</strong>.
                </>
              )}
            </p>
          </div>

          {user.permissions && (
            <div className="flex flex-wrap justify-center gap-1.5 pt-1">
              {user.permissions.map((perm: string) => (
                <span
                  key={perm}
                  className="px-2.5 py-0.5 rounded-full bg-zinc-100 text-zinc-600 font-mono text-[11px]"
                >
                  {perm}
                </span>
              ))}
            </div>
          )}

          <button
            onClick={() => navigate(defaultPathForRole(user.role))}
            className="px-6 py-3 rounded-2xl bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-medium cursor-pointer"
          >
            {isAr
              ? `العودة إلى البوابة المصرح بها (${defaultPathForRole(user.role)})`
              : `Return to Authorized Portal (${defaultPathForRole(user.role)})`}
          </button>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}

function PortalWorkspace({
  user,
  setUser,
}: {
  user: any | null;
  setUser: (u: any | null) => void;
}) {
  const navigate = useNavigate();
  const location = useLocation();
  const { isAr, dir, toggleLang } = usePortalLang();
  const [showPassModal, setShowPassModal] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [savingPass, setSavingPass] = useState(false);

  const handleLogout = () => {
    const refreshToken = getPortalRefreshToken();
    void portalFetch('/auth/logout', {
      method: 'POST',
      body: JSON.stringify({ refreshToken }),
    }).catch(() => {});
    setPortalToken(null);
    setPortalRefreshToken(null);
    setUser(null);
    navigate('/login');
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPass(true);
    try {
      await portalFetch('/auth/change-password', {
        method: 'PUT',
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      setCurrentPassword('');
      setNewPassword('');
      setShowPassModal(false);
      toast.success(isAr ? 'تم تحديث كلمة المرور بنجاح' : 'Password updated successfully');
    } catch (err: any) {
      toast.error(err.message || (isAr ? 'تعذر تحديث كلمة المرور' : 'Failed to update password'));
    } finally {
      setSavingPass(false);
    }
  };

  const portalNavItems = [
    { path: '/admin', labelAr: 'إدارة المنصة', labelEn: 'Admin Portal' },
    { path: '/pharmacy-admin', labelAr: 'مدير الفرع', labelEn: 'Pharmacy Admin' },
    { path: '/pharmacy', labelAr: 'بوابة الصيدلي', labelEn: 'Pharmacy Doctor' },
    { path: '/data-team', labelAr: 'فريق البيانات', labelEn: 'Data Team Portal' },
  ];

  return (
    <div dir={dir} className="min-h-screen bg-[#FAFAFC]">
      {/* Unified RBAC Role Bar & Super-Admin Portal Switcher */}
      {user && (
        <div className="bg-zinc-950 text-zinc-200 px-4 sm:px-6 py-2 text-[11px] flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800">
          <div className="flex items-center gap-2.5 flex-wrap">
            <span className="px-2 py-0.5 rounded-md bg-zinc-800 text-fuchsia-300 font-mono font-semibold">
              {user.role}
            </span>
            <span className="text-zinc-400" dir="ltr">
              {user.email}
            </span>
            {user.pharmacyCode && (
              <span className="text-zinc-400">
                · {isAr ? `الفرع: ${user.pharmacyCode}` : `Branch: ${user.pharmacyCode}`}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {user.role === 'ADMIN' && (
              <div className="flex items-center gap-1 me-1 flex-wrap">
                {portalNavItems.map((item) => (
                  <button
                    key={item.path}
                    onClick={() => navigate(item.path)}
                    className={`px-2.5 py-1 rounded-md font-semibold cursor-pointer transition-colors ${
                      location.pathname === item.path
                        ? 'bg-white text-zinc-950'
                        : 'hover:bg-zinc-800 text-zinc-300'
                    }`}
                  >
                    {isAr ? item.labelAr : item.labelEn}
                  </button>
                ))}
              </div>
            )}

            <button
              onClick={toggleLang}
              className="px-2.5 py-1 rounded-md bg-zinc-800 hover:bg-zinc-700 text-zinc-100 inline-flex items-center gap-1.5 cursor-pointer font-semibold"
              title={isAr ? 'Switch to English' : 'التبديل للعربية'}
            >
              <Languages className="w-3.5 h-3.5 text-fuchsia-300" />
              <span>{isAr ? 'EN' : 'عربي'}</span>
            </button>

            <button
              onClick={() => setShowPassModal(true)}
              className="px-2.5 py-1 rounded-md bg-zinc-800 hover:bg-zinc-700 text-zinc-200 inline-flex items-center gap-1 cursor-pointer"
            >
              <KeyRound className="w-3 h-3" />
              <span>{isAr ? 'تغيير كلمة المرور' : 'Password'}</span>
            </button>
          </div>
        </div>
      )}

      <Routes>
        <Route
          path="/login"
          element={
            user ? (
              <Navigate to={defaultPathForRole(user.role)} replace />
            ) : (
              <PortalLogin
                onSuccess={(loggedUser) => {
                  setUser(loggedUser);
                  navigate(defaultPathForRole(loggedUser.role), { replace: true });
                }}
              />
            )
          }
        />

        <Route
          path="/pharmacy"
          element={
            <RequireRole user={user} allowedRoles={['PHARMACIST', 'ADMIN']}>
              <PharmacyPortal user={user} onLogout={handleLogout} />
            </RequireRole>
          }
        />

        <Route
          path="/pharmacy-admin"
          element={
            <RequireRole user={user} allowedRoles={['PHARMACY_ADMIN', 'ADMIN']}>
              <PharmacyAdminPortal user={user} onLogout={handleLogout} />
            </RequireRole>
          }
        />

        <Route
          path="/data-team"
          element={
            <RequireRole user={user} allowedRoles={['DATA_TEAM', 'ADMIN']}>
              <DataTeamPortal user={user} onLogout={handleLogout} />
            </RequireRole>
          }
        />

        <Route
          path="/admin"
          element={
            <RequireRole user={user} allowedRoles={['ADMIN']}>
              <AdminPortal user={user} onLogout={handleLogout} />
            </RequireRole>
          }
        />

        <Route
          path="*"
          element={<Navigate to={user ? defaultPathForRole(user.role) : '/login'} replace />}
        />
      </Routes>

      {showPassModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-zinc-200 rounded-3xl max-w-md w-full p-6 space-y-4 relative shadow-xl">
            <button
              onClick={() => setShowPassModal(false)}
              className="absolute top-4 end-4 w-8 h-8 rounded-full bg-zinc-100 hover:bg-zinc-200 flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
            <h2 className="font-display text-xl font-bold text-zinc-900">
              {isAr ? 'تغيير كلمة المرور' : 'Change Password'}
            </h2>
            <form onSubmit={handlePasswordChange} className="space-y-3">
              <input
                type="password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder={isAr ? 'كلمة المرور الحالية' : 'Current Password'}
                className="w-full px-4 py-3 rounded-2xl border border-zinc-200 bg-zinc-50 text-sm"
              />
              <input
                type="password"
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder={isAr ? 'كلمة المرور الجديدة (8+ أحرف)' : 'New Password (8+ characters)'}
                className="w-full px-4 py-3 rounded-2xl border border-zinc-200 bg-zinc-50 text-sm"
              />
              <button
                disabled={savingPass}
                type="submit"
                className="w-full py-3 rounded-2xl gold-btn text-xs font-medium cursor-pointer disabled:opacity-50"
              >
                {savingPass ? '...' : isAr ? 'حفظ كلمة المرور الجديدة' : 'Save New Password'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

function AppRoot() {
  const [user, setUser] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const { isAr } = usePortalLang();

  useEffect(() => {
    if (!getPortalToken()) {
      setLoading(false);
      return;
    }
    portalFetch('/auth/me')
      .then((me) => {
        if (me.role === 'CONSUMER') {
          setPortalToken(null);
          setPortalRefreshToken(null);
          setUser(null);
        } else {
          setUser(me);
        }
      })
      .catch(() => {
        setPortalToken(null);
        setPortalRefreshToken(null);
        setUser(null);
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#FAFAFC] flex items-center justify-center text-sm font-medium text-zinc-500">
        {isAr ? 'جاري تحميل بوابة عمليات Evalyzer...' : 'Loading Evalyzer Operations Suite...'}
      </div>
    );
  }

  return (
    <BrowserRouter>
      <Toaster position="top-center" richColors />
      <PortalWorkspace user={user} setUser={setUser} />
    </BrowserRouter>
  );
}

export default function App() {
  return (
    <PortalLangProvider>
      <AppRoot />
    </PortalLangProvider>
  );
}
