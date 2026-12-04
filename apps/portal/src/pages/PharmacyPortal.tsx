import { useEffect, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import {
  QrCode,
  Maximize2,
  Package,
  BarChart3,
  Tag,
  UserPlus,
  ShoppingCart,
  CheckCircle2,
  ExternalLink,
  Phone,
  X,
} from 'lucide-react';
import { SKIN_TYPES, HAIR_TYPES } from '@evalyzer/shared';
import { portalFetch } from '@/lib/api';
import { toast } from 'sonner';

const PIE_COLORS = ['#D4AF37', '#1A1A1A', '#78716C', '#B58E22', '#A8A29E'];

export default function PharmacyPortal({ user, onLogout }: { user: any; onLogout: () => void }) {
  const [tab, setTab] = useState<'KIOSKS' | 'BOOTH' | 'GUEST_CONSULT' | 'INVENTORY' | 'ANALYTICS' | 'PROMOTIONS'>('KIOSKS');
  const [kiosks, setKiosks] = useState<any[]>([]);
  const [kioskName, setKioskName] = useState('');
  const [kioskDevice, setKioskDevice] = useState('');
  const [kioskCodeInput, setKioskCodeInput] = useState('');
  const canCreateKiosk = user.role === 'PHARMACIST';

  const loadKiosks = async () => {
    try {
      setKiosks(await portalFetch('/pharmacy/kiosks'));
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const handleCreateKiosk = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const created = await portalFetch('/pharmacy/kiosks', {
        method: 'POST',
        body: JSON.stringify({ name: kioskName, deviceLabel: kioskDevice, kioskCode: kioskCodeInput }),
      });
      toast.success(`تم إنشاء الكشك ${created.kioskCode}`);
      setKioskName('');
      setKioskDevice('');
      setKioskCodeInput('');
      await loadKiosks();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const handleToggleKiosk = async (k: any) => {
    try {
      await portalFetch(`/pharmacy/kiosks/${k.id}`, {
        method: 'PUT',
        body: JSON.stringify({ isActive: !k.isActive }),
      });
      await loadKiosks();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const handleDeleteKiosk = async (k: any) => {
    try {
      await portalFetch(`/pharmacy/kiosks/${k.id}`, { method: 'DELETE' });
      await loadKiosks();
    } catch (err: any) {
      toast.error(err.message);
    }
  };
  const [dashboard, setDashboard] = useState<any>(null);
  const [activeBoothQr, setActiveBoothQr] = useState<any>(null);
  const [idleFullscreen, setIdleFullscreen] = useState(false);
  const [scannedSession, setScannedSession] = useState<any>(null);
  const [scanInput, setScanInput] = useState('');

  // Guest in-store consultation state
  const [guestSkin, setGuestSkin] = useState('OILY');
  const [guestHair, setGuestHair] = useState('WAVY');
  const [guestSensitive, setGuestSensitive] = useState(false);
  const [guestRoutine, setGuestRoutine] = useState<any>(null);

  // Inventory, Analytics, Promotions
  const [inventory, setInventory] = useState<any[]>([]);
  const [localAnalytics, setLocalAnalytics] = useState<any>(null);
  const [promotions, setPromotions] = useState<any[]>([]);

  const loadDashboard = async () => {
    const data = await portalFetch('/pharmacy/dashboard');
    setDashboard(data);
  };

  useEffect(() => {
    void loadDashboard();
  }, []);

  useEffect(() => {
    if (tab === 'KIOSKS') void loadKiosks();
    if (tab === 'INVENTORY') void portalFetch('/pharmacy/inventory').then(setInventory);
    if (tab === 'ANALYTICS') void portalFetch('/pharmacy/local-analytics').then(setLocalAnalytics);
    if (tab === 'PROMOTIONS') void portalFetch('/pharmacy/promotions').then(setPromotions);
  }, [tab]);

  // Poll active booth QR every 3s so Booth Idle Mode jumps to "Welcome back, [Consumer]!" automatically!
  useEffect(() => {
    if (!activeBoothQr?.token) return;
    const timer = setInterval(async () => {
      try {
        const latest = await portalFetch(`/pharmacy/booth-qr/${activeBoothQr.token}`);
        if (latest.status === 'SCANNED' && latest.user) {
          setScannedSession(latest);
          setIdleFullscreen(false);
          clearInterval(timer);
          toast.success(`Welcome back, ${latest.user.name}! Consumer synced to booth.`);
        }
      } catch {
        // Ignore poll error
      }
    }, 3000);
    return () => clearInterval(timer);
  }, [activeBoothQr?.token]);

  const generateBoothQr = async () => {
    try {
      const qr = await portalFetch('/pharmacy/booth-qr', {
        method: 'POST',
        body: JSON.stringify({ expiryMinutes: 15 }),
      });
      setActiveBoothQr(qr);
      setScannedSession(null);
      toast.success(`Generated Booth QR: ${qr.token}`);
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const handleScanPurchaseQr = async () => {
    if (!scanInput.trim()) return;
    try {
      const res = await portalFetch('/pharmacy/scan-qr', {
        method: 'POST',
        body: JSON.stringify({ token: scanInput.trim() }),
      });
      setScannedSession({
        ...res.session,
        itemsWithStock: res.itemsWithStock,
      });
      toast.success('Loaded customer routine & verified local pharmacy stock!');
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const runInStoreGuestConsultation = async () => {
    try {
      const res = await portalFetch('/recommendations', {
        method: 'POST',
        body: JSON.stringify({
          skinType: guestSkin,
          skinConcerns: ['PORES', 'DRYNESS'],
          isSensitive: guestSensitive,
          hairType: guestHair,
          hairConcerns: ['HAIR_FALL'],
          goals: ['HYDRATION', 'BRIGHTENING'],
          pharmacyId: dashboard?.pharmacy?.id,
          source: 'PHARMACY_GUEST',
        }),
      });
      setGuestRoutine(res);
      toast.success('Generated routine prioritized by this pharmacy’s live inventory!');
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const completeInStoreSale = async (productIds: string[]) => {
    try {
      const order = await portalFetch('/pharmacy/in-store-sale', {
        method: 'POST',
        body: JSON.stringify({
          items: productIds.map((productId) => ({ productId, quantity: 1 })),
          userId: scannedSession?.user?.id,
        }),
      });
      toast.success(`Recorded POS Sale ${order.orderNumber} (${order.totalEgp} EGP)`);
      void loadDashboard();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const updateStock = async (productId: string, stockQty: number, localPriceEgp: number) => {
    try {
      await portalFetch(`/pharmacy/inventory/${productId}`, {
        method: 'PUT',
        body: JSON.stringify({ stockQty, localPriceEgp }),
      });
      toast.success('Updated pharmacy stock');
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const togglePromo = async (promoId: string) => {
    const res = await portalFetch(`/pharmacy/promotions/${promoId}/toggle`, { method: 'PUT' });
    setPromotions((prev) =>
      prev.map((p) => (p.id === promoId ? { ...p, isActivatedInStore: res.isActive } : p))
    );
    toast.success('Updated local promotion status');
  };

  // Full-Screen Booth Idle Mode (Web_Pharmacy.pdf Section 3.1: Page: QR Code Display)
  if (idleFullscreen && activeBoothQr) {
    const minsLeft = Math.max(1, Math.round((new Date(activeBoothQr.expiresAt).getTime() - Date.now()) / 60000));
    return (
      <div className="fixed inset-0 z-50 bg-white flex flex-col items-center justify-center p-10 text-center space-y-8">
        <button
          onClick={() => setIdleFullscreen(false)}
          className="absolute top-6 right-6 px-4 py-2 rounded-xl border border-stone-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
        >
          <X className="w-4 h-4" /> Exit Kiosk Idle Display
        </button>

        <div className="space-y-2">
          <div className="text-xs uppercase tracking-[0.3em] text-[#D4AF37] font-bold">
            Eva Cosmetics · In-Store Beauty Booth
          </div>
          <h1 className="font-display text-5xl font-bold text-[#1A1A1A]">Welcome to Evalyzer</h1>
          <p className="text-lg text-[#333333]">
            Scan with your Evalyzer app to start your personalized consultation.
          </p>
        </div>

        <div className="p-8 rounded-3xl border-2 border-[#D4AF37] shadow-xl bg-white">
          <QRCodeSVG value={activeBoothQr.token} size={280} />
          <div className="mt-4 font-mono font-bold text-lg tracking-wider text-stone-900">
            {activeBoothQr.token}
          </div>
        </div>

        <p className="text-xs text-stone-500 font-medium">
          This QR code expires in {minsLeft} minutes · {dashboard?.pharmacy?.name}
        </p>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-white">
      {/* Top Bar */}
      <header className="bg-white border-b border-zinc-200 px-6 h-16 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <img src="/ai-sphere.png" alt="Evalyzer" className="w-8 h-8 object-contain" />
          <span className="font-display font-bold text-xl text-zinc-900">Evalyzer Pharmacy Booth</span>
          <span className="ml-2 text-xs px-2.5 py-1 rounded-full bg-fuchsia-50 text-fuchsia-700 font-semibold">
            {dashboard?.pharmacy?.name || 'Eva Cosmetics Booth'}
          </span>
        </div>
        <div className="flex items-center gap-4">
          <span className="text-xs text-zinc-600 font-medium">
            {user.name} · <span className="font-mono text-zinc-400">{user.role}</span>
          </span>
          <button
            onClick={onLogout}
            className="px-4 py-1.5 rounded-xl bg-zinc-900 text-white text-xs font-bold cursor-pointer"
          >
            Logout
          </button>
        </div>
      </header>

      <div className="flex-1 max-w-7xl w-full mx-auto px-6 py-6 space-y-6">
        {/* Navigation Tabs */}
        <div className="flex flex-wrap gap-2 bg-white p-2 rounded-2xl border border-stone-200">
          {[
            { id: 'KIOSKS', label: 'أكشاك الصيدلية (إنشاء الكشك)', icon: Maximize2 },
            { id: 'BOOTH', label: 'Booth QR & Sessions', icon: QrCode },
            { id: 'GUEST_CONSULT', label: 'In-Store Consultation (Stock-Matched)', icon: UserPlus },
            { id: 'INVENTORY', label: 'Product Catalog & Stock', icon: Package },
            { id: 'ANALYTICS', label: 'Local Analytics', icon: BarChart3 },
            { id: 'PROMOTIONS', label: 'Local Promotions', icon: Tag },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                onClick={() => setTab(t.id as any)}
                className={`px-4 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2 cursor-pointer transition ${
                  tab === t.id ? 'gold-btn shadow-xs' : 'text-stone-600 hover:bg-stone-100'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        {/* TAB 0: KIOSK CREATION (Step 3: Doctor creates the pharmacy kiosk) */}
        {tab === 'KIOSKS' && (
          <div dir="rtl" className="grid grid-cols-1 lg:grid-cols-12 gap-6 text-right">
            {canCreateKiosk ? (
              <form
                onSubmit={handleCreateKiosk}
                className="lg:col-span-5 bg-white rounded-3xl border border-zinc-200 p-6 space-y-4 self-start"
              >
                <h2 className="font-display text-lg font-bold text-zinc-900">
                  إنشاء كشك جديد لـ {dashboard?.pharmacy?.name}
                </h2>
                <p className="text-xs text-zinc-500">
                  الكشك يحصل على رابط عام مستقل بدون AppBar يعرض بيانات وعروض الصيدلية.
                </p>
                <input
                  required
                  value={kioskName}
                  onChange={(e) => setKioskName(e.target.value)}
                  placeholder="اسم الكشك (مثال: كشك المدخل الرئيسي)"
                  className="w-full px-4 py-2.5 rounded-2xl border border-zinc-200 bg-zinc-50 text-xs"
                />
                <input
                  value={kioskDevice}
                  onChange={(e) => setKioskDevice(e.target.value)}
                  placeholder="اسم الجهاز / الشاشة (اختياري)"
                  className="w-full px-4 py-2.5 rounded-2xl border border-zinc-200 bg-zinc-50 text-xs"
                />
                <input
                  dir="ltr"
                  value={kioskCodeInput}
                  onChange={(e) => setKioskCodeInput(e.target.value.toUpperCase())}
                  placeholder="كود الكشك (اختياري - يتولد تلقائياً)"
                  className="w-full px-4 py-2.5 rounded-2xl border border-zinc-200 bg-zinc-50 text-xs font-mono"
                />
                <button type="submit" className="w-full py-3 rounded-2xl gold-btn text-xs font-bold cursor-pointer">
                  إنشاء الكشك
                </button>
              </form>
            ) : (
              <div className="lg:col-span-5 rounded-3xl bg-zinc-50 border border-zinc-200 p-6 text-xs text-zinc-600 self-start">
                إنشاء الأكشاك متاح لحسابات الدكاترة (PHARMACIST) فقط.
              </div>
            )}

            <div className="lg:col-span-7 space-y-3">
              <h3 className="font-display text-lg font-bold text-zinc-900">أكشاك الصيدلية ({kiosks.length})</h3>
              {kiosks.length === 0 && (
                <p className="text-xs text-zinc-500 py-8 text-center bg-white border border-zinc-200 rounded-3xl">
                  لا توجد أكشاك بعد. أنشئ أول كشك ليعمل الرابط العام.
                </p>
              )}
              {kiosks.map((k) => (
                <div key={k.id} className="p-4 rounded-2xl bg-white border border-zinc-200 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-sm text-zinc-900">{k.name}</span>
                    <span className="font-mono text-xs px-2.5 py-0.5 rounded-full bg-zinc-100 text-fuchsia-700">
                      {k.kioskCode}
                    </span>
                  </div>
                  <code className="block text-[11px] font-mono text-zinc-600 bg-zinc-50 px-3 py-1.5 rounded-xl" dir="ltr">
                    http://localhost:5173/kiosk/{k.kioskCode}
                  </code>
                  <div className="flex items-center justify-between pt-1">
                    <div className="flex gap-3 text-xs">
                      <button onClick={() => handleToggleKiosk(k)} className="underline text-zinc-700 cursor-pointer">
                        {k.isActive ? 'إيقاف' : 'تفعيل'}
                      </button>
                      <button onClick={() => handleDeleteKiosk(k)} className="underline text-rose-600 cursor-pointer">
                        حذف
                      </button>
                    </div>
                    {k.isActive && (
                      <a
                        href={`http://localhost:5173/kiosk/${k.kioskCode}`}
                        target="_blank"
                        rel="noreferrer"
                        className="px-4 py-1.5 rounded-xl gold-btn text-xs inline-flex items-center gap-1.5"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>فتح الكشك</span>
                      </a>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 1: BOOTH MANAGEMENT & POST-QR CONSUMER WELCOME */}
        {tab === 'BOOTH' && (
          <div className="space-y-6">

            {dashboard?.activeSessions?.length > 0 && (
              <div className="rounded-3xl bg-white border border-zinc-200 p-5 space-y-3">
                <h3 className="font-display text-lg font-semibold text-zinc-900">
                  جلسات العملاء المتزامنة برقم الموبايل أو الـ QR ({dashboard.activeSessions.length})
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {dashboard.activeSessions.map((sess: any) => (
                    <button
                      key={sess.id}
                      onClick={() => setScannedSession(sess)}
                      className="p-3.5 rounded-2xl bg-zinc-50 hover:bg-zinc-100 border border-zinc-200 text-left space-y-1 cursor-pointer transition-colors"
                    >
                      <div className="font-medium text-xs text-zinc-900 flex items-center justify-between">
                        <span>{sess.user?.name || 'عميل بالصيدلية'}</span>
                        <span className="font-mono text-[10px] px-2 py-0.5 rounded-full bg-zinc-900 text-white">
                          {sess.token}
                        </span>
                      </div>
                      <div className="text-[11px] text-zinc-500 flex items-center gap-1">
                        <Phone className="w-3 h-3" />
                        <span>{sess.routine?.items?.length || 0} منتجات في الروتين · اضغط للعرض</span>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white rounded-3xl border border-stone-200 p-6 space-y-5">
              <h2 className="font-display text-2xl font-bold">Booth QR Code Generation</h2>
              <p className="text-xs text-stone-600">
                Generate a dynamic QR code for the in-store kiosk screen or scan a customer’s routine QR code.
              </p>

              <div className="flex flex-wrap gap-3">
                <button
                  onClick={generateBoothQr}
                  className="px-5 py-3 rounded-xl gold-btn font-bold text-xs cursor-pointer"
                >
                  Generate New QR Code
                </button>
                {activeBoothQr && (
                  <button
                    onClick={() => setIdleFullscreen(true)}
                    className="px-4 py-3 rounded-xl border border-stone-300 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Maximize2 className="w-4 h-4" /> Launch Booth Idle Display
                  </button>
                )}
              </div>

              {activeBoothQr && (
                <div className="p-5 rounded-2xl bg-stone-50 border border-stone-200 flex items-center gap-5">
                  <div className="p-3 bg-white rounded-xl border border-stone-200">
                    <QRCodeSVG value={activeBoothQr.token} size={110} />
                  </div>
                  <div className="space-y-1">
                    <div className="text-xs font-bold uppercase text-[#997615]">Active Booth Login Code</div>
                    <div className="font-mono font-bold text-lg">{activeBoothQr.token}</div>
                    <div className="text-xs text-stone-500">
                      Status: <strong>{activeBoothQr.status}</strong> · Waiting for consumer mobile scan
                    </div>
                  </div>
                </div>
              )}

              <div className="pt-3 border-t border-stone-200 space-y-2">
                <label className="block text-xs font-bold uppercase text-stone-500">
                  Scan Customer Routine QR (EVA-PUR-XXXX)
                </label>
                <div className="flex gap-2">
                  <input
                    value={scanInput}
                    onChange={(e) => setScanInput(e.target.value)}
                    placeholder="Enter or scan EVA-PUR-..."
                    className="flex-1 px-3.5 py-2.5 rounded-xl border border-stone-300 font-mono text-xs uppercase"
                  />
                  <button
                    onClick={handleScanPurchaseQr}
                    className="px-5 py-2.5 rounded-xl bg-stone-900 text-white text-xs font-bold cursor-pointer"
                  >
                    Load Routine
                  </button>
                </div>
              </div>
            </div>

            {/* Post-QR Personalized Welcome & In-Store Checkout */}
            <div className="bg-white rounded-3xl border border-stone-200 p-6 space-y-4">
              {scannedSession ? (
                <>
                  <div className="flex items-center justify-between border-b border-stone-100 pb-3">
                    <div>
                      <span className="text-xs font-bold uppercase text-emerald-700">Active Customer Session</span>
                      <h2 className="font-display text-2xl font-bold">
                        Welcome back, {scannedSession.user?.name || 'Valued Guest'}!
                      </h2>
                      <p className="text-xs text-stone-500">
                        Your personalized beauty journey continues here.
                      </p>
                    </div>
                    <button
                      onClick={() => setScannedSession(null)}
                      className="px-3 py-1.5 rounded-lg border border-stone-200 text-xs font-semibold cursor-pointer"
                    >
                      End Session
                    </button>
                  </div>

                  <div className="space-y-2.5 max-h-72 overflow-y-auto">
                    {(scannedSession.itemsWithStock || scannedSession.routine?.items || []).map((item: any) => (
                      <div
                        key={item.id}
                        className="p-3 rounded-xl bg-stone-50 border border-stone-200 flex items-center justify-between gap-3"
                      >
                        <div>
                          <div className="text-xs font-bold text-stone-900">{item.product?.name}</div>
                          <div className="text-[11px] text-stone-500">{item.stepTitle}</div>
                        </div>
                        <div className="text-right">
                          <div className="text-xs font-bold">{item.localPriceEgp ?? item.product?.priceEgp} EGP</div>
                          <span className="text-[10px] font-bold text-emerald-700">
                            ✓ In Stock ({item.stockQty ?? 15})
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>

                  {(scannedSession.itemsWithStock || scannedSession.routine?.items)?.length > 0 && (
                    <button
                      onClick={() =>
                        completeInStoreSale(
                          (scannedSession.itemsWithStock || scannedSession.routine.items).map(
                            (i: any) => i.productId
                          )
                        )
                      }
                      className="w-full py-3 rounded-xl gold-btn font-bold text-xs flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <ShoppingCart className="w-4 h-4" /> Complete In-Store POS Purchase
                    </button>
                  )}
                </>
              ) : (
                <div className="h-full flex flex-col items-center justify-center text-center py-12 text-stone-400 space-y-2">
                  <QrCode className="w-12 h-12 text-stone-300" />
                  <div className="font-semibold text-sm text-stone-600">No Active Consumer Session</div>
                  <p className="text-xs max-w-xs">
                    Generate a Booth QR for a customer to scan with their Evalyzer app, or start an In-Store Guest Consultation.
                  </p>
                </div>
              )}
            </div>
          </div>
          </div>
        )}

        {/* TAB 2: IN-STORE GUEST CONSULTATION (PHARMACY STOCK MATCHED) */}
        {tab === 'GUEST_CONSULT' && (
          <div className="bg-white rounded-3xl border border-stone-200 p-6 space-y-6">
            <div>
              <h2 className="font-display text-2xl font-bold">Initiate In-Store Guest Session</h2>
              <p className="text-xs text-stone-600">
                Build a personalized skincare & haircare routine strictly prioritized by products currently in stock at{' '}
                <strong>{dashboard?.pharmacy?.name}</strong>.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
              <div>
                <label className="block text-xs font-bold uppercase text-stone-500 mb-1">Skin Type</label>
                <select
                  value={guestSkin}
                  onChange={(e) => setGuestSkin(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-stone-300 text-sm bg-white"
                >
                  {SKIN_TYPES.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-stone-500 mb-1">Hair Type</label>
                <select
                  value={guestHair}
                  onChange={(e) => setGuestHair(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-stone-300 text-sm bg-white"
                >
                  {HAIR_TYPES.map((h) => (
                    <option key={h} value={h}>{h}</option>
                  ))}
                </select>
              </div>
              <label className="flex items-center gap-2 text-xs font-bold py-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={guestSensitive}
                  onChange={(e) => setGuestSensitive(e.target.checked)}
                />
                Sensitive / Fragrance-Free Only
              </label>
              <button
                onClick={runInStoreGuestConsultation}
                className="py-3 px-5 rounded-xl gold-btn font-bold text-xs cursor-pointer"
              >
                Generate In-Stock Routine
              </button>
            </div>

            {guestRoutine && (
              <div className="space-y-4 pt-4 border-t border-stone-200">
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-sm">
                    Recommended In-Stock Products ({guestRoutine.allRecommendedProducts.length})
                  </h3>
                  <button
                    onClick={() =>
                      completeInStoreSale(guestRoutine.allRecommendedProducts.map((p: any) => p.id))
                    }
                    className="px-5 py-2.5 rounded-xl bg-stone-900 text-white text-xs font-bold flex items-center gap-2 cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4 text-[#D4AF37]" /> Record Full Routine Sale
                  </button>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {guestRoutine.allRecommendedProducts.map((p: any) => (
                    <div key={p.id} className="p-4 rounded-2xl border border-stone-200 space-y-2">
                      <div className="flex items-center justify-between text-[11px] font-bold">
                        <span className="text-[#997615]">{p.subCategory}</span>
                        <span className="text-emerald-700">Stock: {p.stockQty ?? 15}</span>
                      </div>
                      <div className="font-bold text-sm">{p.name}</div>
                      <p className="text-xs text-stone-600">{p.reason}</p>
                      <div className="font-bold text-sm pt-1">{p.localPriceEgp ?? p.priceEgp} EGP</div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 3: INVENTORY MANAGEMENT */}
        {tab === 'INVENTORY' && (
          <div className="bg-white rounded-3xl border border-stone-200 p-6 space-y-4">
            <h2 className="font-display text-2xl font-bold">Pharmacy Inventory & Shelf Pricing</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-stone-200 text-stone-500 uppercase">
                    <th className="py-3">SKU</th>
                    <th className="py-3">Product</th>
                    <th className="py-3">Category</th>
                    <th className="py-3">Stock Qty</th>
                    <th className="py-3">Shelf Price (EGP)</th>
                    <th className="py-3">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {inventory.map((item, idx) => (
                    <tr key={item.productId}>
                      <td className="py-3 font-mono">{item.sku}</td>
                      <td className="py-3 font-bold text-stone-900">{item.name}</td>
                      <td className="py-3">{item.category} · {item.subCategory}</td>
                      <td className="py-3">
                        <input
                          type="number"
                          value={item.stockQty}
                          onChange={(e) => {
                            const next = [...inventory];
                            next[idx] = { ...item, stockQty: Number(e.target.value) };
                            setInventory(next);
                          }}
                          className="w-20 px-2 py-1 rounded border border-stone-300"
                        />
                      </td>
                      <td className="py-3">
                        <input
                          type="number"
                          value={item.localPriceEgp}
                          onChange={(e) => {
                            const next = [...inventory];
                            next[idx] = { ...item, localPriceEgp: Number(e.target.value) };
                            setInventory(next);
                          }}
                          className="w-24 px-2 py-1 rounded border border-stone-300"
                        />
                      </td>
                      <td className="py-3">
                        <button
                          onClick={() => updateStock(item.productId, item.stockQty, item.localPriceEgp)}
                          className="px-3 py-1.5 rounded-lg gold-btn font-bold cursor-pointer"
                        >
                          Save
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 4: LOCAL ANALYTICS FOR PHARMACISTS */}
        {tab === 'ANALYTICS' && localAnalytics && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="bg-white rounded-2xl border border-stone-200 p-5">
                <div className="text-xs font-bold uppercase text-stone-500">Consultations This Week</div>
                <div className="font-display text-3xl font-bold mt-1">{localAnalytics.kpis.consultationsTotal}</div>
              </div>
              <div className="bg-white rounded-2xl border border-stone-200 p-5">
                <div className="text-xs font-bold uppercase text-stone-500">Booth Conversion Rate</div>
                <div className="font-display text-3xl font-bold mt-1 text-[#997615]">
                  {localAnalytics.kpis.conversionRate}%
                </div>
              </div>
              <div className="bg-white rounded-2xl border border-stone-200 p-5">
                <div className="text-xs font-bold uppercase text-stone-500">Average Basket Size</div>
                <div className="font-display text-3xl font-bold mt-1">
                  {localAnalytics.kpis.averageBasketSize} EGP
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white rounded-3xl border border-stone-200 p-6 space-y-4">
                <h3 className="font-display text-xl font-bold">Top 5 Local Products</h3>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={localAnalytics.topProducts}>
                      <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                      <YAxis />
                      <Tooltip />
                      <Bar dataKey="units" fill="#D4AF37" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="bg-white rounded-3xl border border-stone-200 p-6 space-y-4">
                <h3 className="font-display text-xl font-bold">Local Skin Type Breakdown</h3>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={localAnalytics.demographics.skinTypes}
                        dataKey="value"
                        nameKey="name"
                        outerRadius={85}
                        label
                      >
                        {localAnalytics.demographics.skinTypes.map((_: any, i: number) => (
                          <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>

            <div className="bg-white rounded-3xl border border-stone-200 p-6 space-y-3">
              <h3 className="font-display text-xl font-bold">Local Beauty Concerns Word Cloud</h3>
              <div className="flex flex-wrap gap-3 py-2">
                {localAnalytics.concernCloud.map((c: any) => (
                  <span
                    key={c.text}
                    className="px-4 py-2 rounded-full bg-amber-50 border border-amber-200 font-bold text-stone-900"
                    style={{ fontSize: `${Math.min(22, 12 + c.value * 3)}px` }}
                  >
                    {c.text} ({c.value})
                  </span>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* TAB 5: LOCAL PROMOTIONS */}
        {tab === 'PROMOTIONS' && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {promotions.map((p) => (
              <div key={p.id} className="bg-white rounded-3xl border border-stone-200 p-6 flex flex-col justify-between gap-4">
                <div className="space-y-2">
                  <span className="px-2.5 py-1 rounded-full bg-amber-100 text-[#997615] text-xs font-bold">
                    {p.discountPct}% OFF · {p.region}
                  </span>
                  <h3 className="font-display text-xl font-bold">{p.title}</h3>
                  <p className="text-xs text-stone-600">{p.description}</p>
                </div>
                <button
                  onClick={() => togglePromo(p.id)}
                  className={`w-full py-2.5 rounded-xl text-xs font-bold cursor-pointer ${
                    p.isActivatedInStore
                      ? 'bg-emerald-600 text-white'
                      : 'bg-stone-200 text-stone-700'
                  }`}
                >
                  {p.isActivatedInStore ? 'Active in Booth (Click to Pause)' : 'Inactive (Click to Activate)'}
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
