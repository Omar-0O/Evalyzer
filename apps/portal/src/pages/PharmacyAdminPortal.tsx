import React, { useEffect, useState } from 'react';
import {
  UserPlus,
  Users,
  MonitorSmartphone,
  BarChart3,
  ExternalLink,
  Trash2,
  CheckCircle2,
  PauseCircle,
} from 'lucide-react';
import { portalFetch } from '@/lib/api';
import { toast } from 'sonner';

export default function PharmacyAdminPortal({
  user,
  onLogout,
}: {
  user: any;
  onLogout: () => void;
}) {
  const [tab, setTab] = useState<'DOCTORS' | 'KIOSKS' | 'OVERVIEW'>('DOCTORS');
  const [dashboard, setDashboard] = useState<any>(null);
  const [doctors, setDoctors] = useState<any[]>([]);
  const [kiosks, setKiosks] = useState<any[]>([]);

  // Create Doctor Form (Step 2: Pharmacy Admin creates Doctors for their Pharmacy)
  const [docName, setDocName] = useState('');
  const [docEmail, setDocEmail] = useState('');
  const [docPassword, setDocPassword] = useState('Password123!');
  const [docPhone, setDocPhone] = useState('');
  const [creatingDoc, setCreatingDoc] = useState(false);

  const loadAll = async () => {
    try {
      const [dashData, docsData, kiosksData] = await Promise.all([
        portalFetch('/pharmacy/dashboard'),
        portalFetch('/pharmacy/doctors'),
        portalFetch('/pharmacy/kiosks'),
      ]);
      setDashboard(dashData);
      setDoctors(docsData);
      setKiosks(kiosksData);
    } catch (err: any) {
      toast.error(err.message || 'تعذر تحميل بيانات الصيدلية');
    }
  };

  useEffect(() => {
    void loadAll();
  }, []);

  const handleCreateDoctor = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatingDoc(true);
    try {
      const created = await portalFetch('/pharmacy/doctors', {
        method: 'POST',
        body: JSON.stringify({
          name: docName,
          email: docEmail,
          password: docPassword,
          phone: docPhone,
        }),
      });
      toast.success(`تم تسجيل الدكتور ${created.name} (${created.email}) بنجاح!`);
      setDocName('');
      setDocEmail('');
      setDocPassword('Password123!');
      setDocPhone('');
      await loadAll();
    } catch (err: any) {
      toast.error(err.message || 'تعذر إضافة الدكتور');
    } finally {
      setCreatingDoc(false);
    }
  };

  const handleToggleDoctorStatus = async (doc: any) => {
    const nextStatus = doc.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE';
    try {
      await portalFetch(`/pharmacy/doctors/${doc.id}`, {
        method: 'PUT',
        body: JSON.stringify({ status: nextStatus }),
      });
      toast.success(`تم تحديث حالة ${doc.name}`);
      await loadAll();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const handleDeleteDoctor = async (doc: any) => {
    try {
      await portalFetch(`/pharmacy/doctors/${doc.id}`, { method: 'DELETE' });
      toast.success(`تم حذف حساب ${doc.name}`);
      await loadAll();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const handleToggleKiosk = async (kiosk: any) => {
    try {
      await portalFetch(`/pharmacy/kiosks/${kiosk.id}`, {
        method: 'PUT',
        body: JSON.stringify({ isActive: !kiosk.isActive }),
      });
      toast.success(`تم تحديث حالة الكشك ${kiosk.name}`);
      await loadAll();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  return (
    <div dir="rtl" className="min-h-screen flex flex-col bg-white text-right">
      {/* Clean White Header */}
      <header className="bg-white border-b border-zinc-200 px-6 h-16 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <img src="/ai-sphere.png" alt="Evalyzer" className="w-8 h-8 object-contain" />
          <div>
            <span className="font-display font-bold text-lg text-zinc-900">
              بوابة أدمن الصيدلية (Pharmacy Admin)
            </span>
            {dashboard?.pharmacy && (
              <span className="mr-2 text-xs px-2.5 py-0.5 rounded-full bg-violet-50 text-violet-700 font-semibold">
                {dashboard.pharmacy.name} · {dashboard.pharmacy.code}
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-3">
          <span className="text-xs text-zinc-600 font-medium">{user.name}</span>
          <button
            onClick={onLogout}
            className="px-4 py-1.5 rounded-xl bg-zinc-900 text-white text-xs font-bold cursor-pointer"
          >
            تسجيل الخروج
          </button>
        </div>
      </header>

      <div className="flex-1 max-w-6xl w-full mx-auto px-6 py-6 space-y-6">
        {/* Hierarchy Banner */}
        <div className="rounded-3xl bg-zinc-50 border border-zinc-200 p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="text-sm font-bold text-zinc-900">
              الخطوة ٢ من ٣: تسجيل وإدارة دكاترة الصيدلية (`PHARMACIST`)
            </div>
            <p className="text-xs text-zinc-600">
              قم بإضافة حسابات الدكاترة العاملين في{' '}
              <strong>{dashboard?.pharmacy?.name || 'صيدليتك'}</strong>. كل دكتور يسجل الدخول بحسابه يمكنه إنشاء وتشغيل كشك الصيدلية (`PharmacyKiosk`).
            </p>
          </div>
          <div className="flex items-center gap-3 text-xs">
            <span className="px-3 py-1.5 rounded-2xl bg-white border border-zinc-200 font-semibold">
              الدكاترة: {doctors.length}
            </span>
            <span className="px-3 py-1.5 rounded-2xl bg-white border border-zinc-200 font-semibold">
              الأكشاك المفعلة: {kiosks.filter((k) => k.isActive).length}
            </span>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap gap-2 bg-zinc-50 p-2 rounded-2xl border border-zinc-200">
          {[
            { id: 'DOCTORS', label: 'إدارة دكاترة الصيدلية (إضافة وتفعيل)', icon: Users },
            { id: 'KIOSKS', label: `أكشاك الفرع المُنشأة (${kiosks.length})`, icon: MonitorSmartphone },
            { id: 'OVERVIEW', label: 'ملخص أداء ومبيعات الفرع', icon: BarChart3 },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                onClick={() => setTab(t.id as any)}
                className={`px-4 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2 cursor-pointer transition ${
                  tab === t.id ? 'gold-btn shadow-xs' : 'text-zinc-600 hover:bg-white'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        {/* TAB 1: MANAGE DOCTORS */}
        {tab === 'DOCTORS' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Create Doctor Form */}
            <form
              onSubmit={handleCreateDoctor}
              className="lg:col-span-5 bg-white rounded-3xl border border-zinc-200 p-6 space-y-4 self-start shadow-2xs"
            >
              <div className="flex items-center gap-2">
                <UserPlus className="w-5 h-5 text-fuchsia-600" />
                <h2 className="font-display text-lg font-bold text-zinc-900">
                  تسجيل دكتور جديد بالصيدلية
                </h2>
              </div>
              <p className="text-xs text-zinc-500">
                سيتم ربط حساب الدكتور تلقائياً بفرع{' '}
                <strong>{dashboard?.pharmacy?.name}</strong> ليتمكن من إنشاء أكشاك الفرع وإدارة الجلسات.
              </p>

              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-zinc-600 mb-1">اسم الدكتور</label>
                  <input
                    required
                    value={docName}
                    onChange={(e) => setDocName(e.target.value)}
                    placeholder="مثال: د. أحمد طارق"
                    className="w-full px-4 py-2.5 rounded-2xl border border-zinc-200 bg-zinc-50 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-600 mb-1">البريد الإلكتروني للدكتور</label>
                  <input
                    required
                    type="email"
                    dir="ltr"
                    value={docEmail}
                    onChange={(e) => setDocEmail(e.target.value)}
                    placeholder="ahmed.doctor@evalyzer.com"
                    className="w-full px-4 py-2.5 rounded-2xl border border-zinc-200 bg-zinc-50 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-600 mb-1">كلمة المرور</label>
                  <input
                    required
                    type="text"
                    dir="ltr"
                    value={docPassword}
                    onChange={(e) => setDocPassword(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-2xl border border-zinc-200 bg-zinc-50 text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-600 mb-1">رقم الموبايل</label>
                  <input
                    dir="ltr"
                    value={docPhone}
                    onChange={(e) => setDocPhone(e.target.value)}
                    placeholder="+20 101 555 8899"
                    className="w-full px-4 py-2.5 rounded-2xl border border-zinc-200 bg-zinc-50 text-xs"
                  />
                </div>
              </div>

              <button
                disabled={creatingDoc}
                type="submit"
                className="w-full py-3 rounded-2xl gold-btn text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                {creatingDoc ? '...' : 'إنشاء حساب الدكتور'}
              </button>
            </form>

            {/* Doctors List */}
            <div className="lg:col-span-7 bg-white rounded-3xl border border-zinc-200 p-6 space-y-4 shadow-2xs">
              <h2 className="font-display text-lg font-bold text-zinc-900">
                دكاترة الصيدلية المسجلون ({doctors.length})
              </h2>

              {doctors.length === 0 ? (
                <p className="text-xs text-zinc-500 py-10 text-center">
                  لم يتم تسجيل دكاترة بعد في هذه الصيدلية. أضف أول دكتور من النموذج الجانبي.
                </p>
              ) : (
                <div className="space-y-3">
                  {doctors.map((doc) => (
                    <div
                      key={doc.id}
                      className="p-4 rounded-2xl bg-zinc-50 border border-zinc-200 flex flex-wrap items-center justify-between gap-3"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-sm text-zinc-900">{doc.name}</span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                              doc.status === 'ACTIVE'
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'bg-rose-50 text-rose-700'
                            }`}
                          >
                            {doc.status === 'ACTIVE' ? 'نشط' : 'موقوف'}
                          </span>
                        </div>
                        <div className="text-xs text-zinc-500 font-mono">{doc.email}</div>
                        <div className="text-[11px] text-zinc-500">
                          الأكشاك التي أنشأها هذا الدكتور: <strong>{doc.kiosksCount}</strong>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => handleToggleDoctorStatus(doc)}
                          className="px-3 py-1.5 rounded-xl bg-white border border-zinc-200 text-xs font-medium text-zinc-700 hover:bg-zinc-100 cursor-pointer"
                        >
                          {doc.status === 'ACTIVE' ? 'إيقاف' : 'تفعيل'}
                        </button>
                        <button
                          onClick={() => handleDeleteDoctor(doc)}
                          className="p-2 rounded-xl text-rose-600 hover:bg-rose-50 cursor-pointer"
                          title="حذف حساب الدكتور"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 2: BRANCH KIOSKS MONITOR */}
        {tab === 'KIOSKS' && (
          <div className="bg-white rounded-3xl border border-zinc-200 p-6 space-y-4 shadow-2xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-lg font-bold text-zinc-900">
                  أكشاك الصيدلية المُنشأة بواسطة الدكاترة ({kiosks.length})
                </h2>
                <p className="text-xs text-zinc-500">
                  يتم إنشاء الكشك الجديد من خلال حساب دكتور الصيدلية (`PHARMACIST`)، ويمكنك هنا متابعة روابطها أو إيقافها مؤقتاً.
                </p>
              </div>
            </div>

            {kiosks.length === 0 ? (
              <p className="text-xs text-zinc-500 py-10 text-center">
                لا توجد أكشاك مُنشأة بعد. سجّل الدخول بحساب أحد دكاترة الصيدلية لإنشاء كشك جديد.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {kiosks.map((k) => (
                  <div
                    key={k.id}
                    className="p-5 rounded-2xl bg-zinc-50 border border-zinc-200 space-y-3 flex flex-col justify-between"
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-sm text-zinc-900">{k.name}</span>
                        <span className="font-mono text-xs px-2.5 py-0.5 rounded-full bg-white border border-zinc-200 text-fuchsia-700">
                          {k.kioskCode}
                        </span>
                      </div>
                      <div className="text-xs text-zinc-500">
                        الجهاز: {k.deviceLabel || 'شاشة الكشك'} · أنشأه:{' '}
                        <strong>{k.createdByUser?.name || 'دكتور الصيدلية'}</strong>
                      </div>
                      <div className="text-[11px] font-mono text-zinc-600 bg-white px-3 py-1.5 rounded-xl border border-zinc-200">
                        http://localhost:5173/kiosk/{k.kioskCode}
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-2">
                      <button
                        onClick={() => handleToggleKiosk(k)}
                        className="text-xs font-medium flex items-center gap-1.5 text-zinc-700 hover:text-zinc-900 cursor-pointer"
                      >
                        {k.isActive ? (
                          <>
                            <PauseCircle className="w-4 h-4 text-amber-600" />
                            <span>إيقاف الكشك مؤقتاً</span>
                          </>
                        ) : (
                          <>
                            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                            <span>تفعيل الكشك</span>
                          </>
                        )}
                      </button>

                      {k.isActive && (
                        <a
                          href={`http://localhost:5173/kiosk/${k.kioskCode}`}
                          target="_blank"
                          rel="noreferrer"
                          className="px-3.5 py-1.5 rounded-xl gold-btn text-xs font-medium inline-flex items-center gap-1.5"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          <span>فتح الكشك</span>
                        </a>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 3: BRANCH KPI OVERVIEW */}
        {tab === 'OVERVIEW' && dashboard && (
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div className="p-5 rounded-2xl bg-white border border-zinc-200">
              <div className="text-xs text-zinc-500">إجمالي الاستشارات بالفرع</div>
              <div className="font-display text-3xl font-bold text-zinc-900 mt-1">
                {dashboard.kpis.consultationsWeek}
              </div>
            </div>
            <div className="p-5 rounded-2xl bg-white border border-zinc-200">
              <div className="text-xs text-zinc-500">طلبات الفرع المكتملة</div>
              <div className="font-display text-3xl font-bold text-zinc-900 mt-1">
                {dashboard.kpis.ordersCount}
              </div>
            </div>
            <div className="p-5 rounded-2xl bg-white border border-zinc-200">
              <div className="text-xs text-zinc-500">معدل التحويل للشراء</div>
              <div className="font-display text-3xl font-bold text-emerald-600 mt-1">
                {dashboard.kpis.conversionRate}%
              </div>
            </div>
            <div className="p-5 rounded-2xl bg-white border border-zinc-200">
              <div className="text-xs text-zinc-500">إيرادات الفرع</div>
              <div className="font-display text-3xl font-bold text-zinc-900 mt-1">
                {dashboard.kpis.totalRevenueEgp} EGP
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
