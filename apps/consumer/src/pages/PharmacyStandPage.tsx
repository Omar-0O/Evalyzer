import { useEffect, useRef, useState } from 'react';
import { useLocation, useRoute } from 'wouter';
import {
  MapPin,
  Phone,
  Camera,
  Check,
  X,
  ArrowRight,
  ArrowLeft,
  Store,
  RotateCcw,
} from 'lucide-react';
import WelcomePage from './WelcomePage';
import GenderSelection from './GenderSelection';
import SkincareWizard from './SkincareWizard';
import { useApp } from '@/context/AppContext';
import { apiFetch } from '@/lib/api';
import { toast } from 'sonner';

/**
 * Public Pharmacy Kiosk Host (`/kiosk/:pharmacyCode` & `/pharmacy/:pharmacyCode`)
 * - ZERO AppBar! Runs full-screen on a clean white background for walk-in pharmacy customers.
 * - Each pharmacy has its own unique link (e.g. `/kiosk/EVA-CAI-01`, `/kiosk/EVA-ALX-01`, `/kiosk/EVA-GIZ-01`)
 *   displaying that pharmacy's exact Name, Address, Phone, & Active Offers!
 * - Follows the original GitHub repo flow: Welcome -> Gender -> Wizard -> Step 9 Mobile Phone Login + Pharmacy Sync!
 */
export default function PharmacyStandPage() {
  const [, setLocation] = useLocation();
  const [matchKiosk, paramsKiosk] = useRoute('/kiosk/:pharmacyCode');
  const [matchPharm, paramsPharm] = useRoute('/pharmacy/:pharmacyCode');
  const queryCode =
    typeof window !== 'undefined'
      ? new URLSearchParams(window.location.search).get('pharmacyId') ||
        new URLSearchParams(window.location.search).get('code') ||
        ''
      : '';
  const pharmacyCodeParam =
    (matchKiosk ? paramsKiosk?.pharmacyCode : matchPharm ? paramsPharm?.pharmacyCode : '') ||
    queryCode;

  const { lang, logout } = useApp();
  const isAr = lang === 'ar';

  const [allPharmacies, setAllPharmacies] = useState<any[]>([]);
  const [pharmacy, setPharmacy] = useState<any | null>(null);
  const [loadingPharmacy, setLoadingPharmacy] = useState(true);
  const [stage, setStage] = useState<'welcome' | 'gender' | 'wizard' | 'sync'>('welcome');

  // Returning customer Pharmacy Sync state
  const [syncPhone, setSyncPhone] = useState('');
  const [syncQrCode, setSyncQrCode] = useState('');
  const [syncLoading, setSyncLoading] = useState(false);
  const [syncedData, setSyncedData] = useState<any | null>(null);
  const [scanning, setScanning] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    setLoadingPharmacy(true);
    if (pharmacyCodeParam) {
      apiFetch(`/catalog/pharmacies/${encodeURIComponent(pharmacyCodeParam)}`)
        .then((data) => setPharmacy(data))
        .catch(() => setPharmacy(null))
        .finally(() => setLoadingPharmacy(false));
    } else {
      apiFetch<any[]>('/catalog/pharmacies')
        .then((list) => setAllPharmacies(list))
        .catch(() => {})
        .finally(() => setLoadingPharmacy(false));
    }
  }, [pharmacyCodeParam]);

  const resetForNextCustomer = () => {
    stopScanner();
    logout();
    sessionStorage.removeItem('evalyzer_latest_routine');
    setSyncedData(null);
    setSyncPhone('');
    setSyncQrCode('');
    setStage('welcome');
  };

  const handleLookupSync = async (overrideQr?: string) => {
    const qrVal = (overrideQr ?? syncQrCode).trim();
    const phoneVal = syncPhone.trim();
    if (!qrVal && !phoneVal) {
      toast.error(isAr ? 'أدخل رقم الموبايل أو امسح كود الـ QR' : 'Enter mobile number or scan QR');
      return;
    }

    setSyncLoading(true);
    try {
      const res = await apiFetch('/consumer/pharmacy-sync', {
        method: 'POST',
        body: JSON.stringify({
          phone: phoneVal || undefined,
          qrToken: qrVal || undefined,
          pharmacyId: pharmacy?.id,
        }),
      });
      if (navigator.vibrate) navigator.vibrate(100);
      setSyncedData(res);
      stopScanner();
      toast.success(isAr ? 'تم استرجاع روتينك ومزامنته مع الصيدلية!' : 'Routine synced with pharmacy!');
    } catch (err: any) {
      toast.error(err.message || 'تعذر العثور على الروتين');
    } finally {
      setSyncLoading(false);
    }
  };

  const startScanner = async () => {
    try {
      setScanning(true);
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      if (videoRef.current) videoRef.current.srcObject = stream;

      if ('BarcodeDetector' in window) {
        const detector = new (window as any).BarcodeDetector({ formats: ['qr_code'] });
        const interval = setInterval(async () => {
          if (!videoRef.current || !videoRef.current.srcObject) {
            clearInterval(interval);
            return;
          }
          try {
            const codes = await detector.detect(videoRef.current);
            if (codes?.length > 0 && codes[0].rawValue) {
              clearInterval(interval);
              setSyncQrCode(codes[0].rawValue);
              void handleLookupSync(codes[0].rawValue);
            }
          } catch {
            // Continue scanning
          }
        }, 500);
      }
    } catch {
      setScanning(false);
      toast.info(isAr ? 'أدخل رقم الموبايل أو الكود مباشرة' : 'Enter mobile number or code below');
    }
  };

  const stopScanner = () => {
    if (videoRef.current?.srcObject) {
      const stream = videoRef.current.srcObject as MediaStream;
      stream.getTracks().forEach((t) => t.stop());
      videoRef.current.srcObject = null;
    }
    setScanning(false);
  };

  useEffect(() => {
    return () => stopScanner();
  }, []);

  if (loadingPharmacy) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center text-sm text-zinc-400">
        Loading Kiosk...
      </div>
    );
  }

  // Directory of Unique Kiosk Links per Pharmacy when visiting `/kiosk` or `/pharmacy` without a code
  if (!pharmacyCodeParam) {
    return (
      <div dir={isAr ? 'rtl' : 'ltr'} className="min-h-screen bg-white text-zinc-900 flex flex-col items-center justify-center p-6">
        <div className="max-w-3xl w-full space-y-8 text-center">
          <img src="/ai-sphere.png" alt="Evalyzer" className="w-20 h-20 mx-auto object-contain" />
          <div className="space-y-2">
            <h1 className="text-3xl md:text-4xl font-bold text-zinc-900">
              {isAr ? 'روابط أكشاك الصيدليات المعتمدة' : 'Dedicated Pharmacy Kiosk Links'}
            </h1>
            <p className="text-sm text-zinc-500">
              {isAr
                ? 'لكل صيدلية رابط كشك مستقل خاص بها يعمل للجمهور بدون شريط تنقل ويعرض بيانات ومخزون الفرع'
                : 'Each pharmacy branch has its own dedicated public kiosk URL displaying its name, info, and shelf stock'}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-start">
            {allPharmacies.map((p) => (
              <button
                key={p.id}
                onClick={() => setLocation(`/kiosk/${p.code}`)}
                className="p-5 rounded-2xl border border-zinc-200 hover:border-purple-400 bg-white shadow-xs hover:shadow-md transition flex flex-col justify-between gap-4 cursor-pointer text-start"
              >
                <div className="space-y-2">
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-purple-50 text-purple-700 text-xs font-mono font-semibold">
                    /kiosk/{p.code}
                  </div>
                  <h2 className="font-bold text-base text-zinc-900">{p.name}</h2>
                  <p className="text-xs text-zinc-500 flex items-start gap-1">
                    <MapPin className="w-3.5 h-3.5 text-purple-500 shrink-0 mt-0.5" />
                    <span>{p.address}</span>
                  </p>
                  <p dir="ltr" className="text-xs text-zinc-500 flex items-center gap-1">
                    <Phone className="w-3.5 h-3.5 text-purple-500 shrink-0" />
                    <span>{p.phone}</span>
                  </p>
                </div>
                <div className="text-xs font-semibold text-purple-600 inline-flex items-center gap-1">
                  <span>{isAr ? 'تشغيل كشك هذه الصيدلية' : 'Launch branch kiosk'}</span>
                  {isAr ? <ArrowLeft className="w-3.5 h-3.5" /> : <ArrowRight className="w-3.5 h-3.5" />}
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (!pharmacy) {
    return (
      <div className="min-h-screen bg-white flex flex-col items-center justify-center p-6 text-center space-y-4">
        <Store className="w-12 h-12 text-zinc-300" />
        <h1 className="text-2xl font-bold text-zinc-900">
          {isAr ? 'رابط كشك الصيدلية غير صحيح' : 'Pharmacy Kiosk Not Found'}
        </h1>
        <button
          onClick={() => setLocation('/kiosk')}
          className="px-5 py-2.5 rounded-xl bg-zinc-900 text-white text-xs font-semibold cursor-pointer"
        >
          {isAr ? 'عرض جميع فروع الأكشاك' : 'View all pharmacy kiosks'}
        </button>
      </div>
    );
  }

  // PUBLIC FULL-SCREEN KIOSK FLOW (ZERO APPBAR!)
  if (stage === 'welcome') {
    return (
      <WelcomePage
        pharmacy={pharmacy}
        onNext={() => setStage('gender')}
        onOpenSync={() => setStage('sync')}
      />
    );
  }

  if (stage === 'gender') {
    return <GenderSelection onSelect={() => setStage('wizard')} />;
  }

  if (stage === 'sync') {
    return (
      <div dir={isAr ? 'rtl' : 'ltr'} className="min-h-screen bg-white text-zinc-900 flex flex-col items-center justify-center p-6">
        <div className="w-full max-w-2xl rounded-3xl border border-zinc-200 bg-white p-7 md:p-9 shadow-sm space-y-6">
          <div className="flex items-center justify-between gap-4 border-b border-zinc-100 pb-4">
            <div>
              <div className="text-xs text-purple-600 font-semibold">{pharmacy.name}</div>
              <h2 className="text-2xl font-bold text-zinc-900 mt-0.5">
                {isAr ? 'مزامنة روتينك مع الصيدلية' : 'Sync Your Saved Routine'}
              </h2>
            </div>
            <button
              onClick={resetForNextCustomer}
              className="px-4 py-2 rounded-xl border border-zinc-200 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{isAr ? 'رجوع' : 'Back'}</span>
            </button>
          </div>

          {!syncedData ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="rounded-2xl bg-zinc-50 border border-zinc-200 p-5 space-y-3">
                <label className="block text-sm font-semibold text-zinc-900">
                  {isAr ? '١. برقم الموبايل' : '1. By Mobile Number'}
                </label>
                <input
                  type="tel"
                  dir="ltr"
                  value={syncPhone}
                  onChange={(e) => setSyncPhone(e.target.value)}
                  placeholder="010 9555 6677"
                  className="w-full px-4 py-3 rounded-xl border border-zinc-300 bg-white text-sm"
                />
                <button
                  disabled={syncLoading}
                  onClick={() => handleLookupSync()}
                  className="w-full py-3 rounded-xl bg-[image:var(--gradient-brand)] font-bold text-zinc-900 text-xs cursor-pointer"
                >
                  {syncLoading ? '...' : isAr ? 'عرض روتيني وفحص المخزون' : 'Load Routine & Stock'}
                </button>
              </div>

              <div className="rounded-2xl bg-zinc-50 border border-zinc-200 p-5 space-y-3">
                <label className="block text-sm font-semibold text-zinc-900">
                  {isAr ? '٢. بمسح كود الـ QR' : '2. Scan QR Code'}
                </label>
                {scanning ? (
                  <div className="relative h-40 rounded-xl overflow-hidden bg-black">
                    <video ref={videoRef} autoPlay playsInline muted className="w-full h-full object-cover" />
                    <button
                      onClick={stopScanner}
                      className="absolute top-2 right-2 w-7 h-7 rounded-full bg-black/60 text-white flex items-center justify-center cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={startScanner}
                    className="w-full h-24 rounded-xl border-2 border-dashed border-zinc-300 hover:border-purple-400 bg-white flex flex-col items-center justify-center gap-1 cursor-pointer"
                  >
                    <Camera className="w-6 h-6 text-purple-600" />
                    <span className="text-xs font-medium text-zinc-700">
                      {isAr ? 'فتح الكاميرا للمسح' : 'Open Camera'}
                    </span>
                  </button>
                )}
                <div className="flex gap-2">
                  <input
                    dir="ltr"
                    value={syncQrCode}
                    onChange={(e) => setSyncQrCode(e.target.value)}
                    placeholder="EVA-SYNC-..."
                    className="flex-1 px-3 py-2 rounded-xl border border-zinc-300 bg-white font-mono text-xs uppercase"
                  />
                  <button
                    onClick={() => handleLookupSync()}
                    className="px-4 py-2 rounded-xl bg-zinc-900 text-white text-xs font-semibold cursor-pointer"
                  >
                    {isAr ? 'مزامنة' : 'Sync'}
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-xs text-emerald-700 font-semibold">
                    {isAr ? 'تم إرسال الروتين إلى شاشة الصيدلي' : 'Synced with Pharmacist Counter'}
                  </div>
                  <div className="font-bold text-base text-zinc-900">
                    {syncedData.customer?.name || (isAr ? 'روتينك المحفوظ' : 'Saved Routine')}
                  </div>
                </div>
                <button
                  onClick={() => setStage('gender')}
                  className="px-4 py-2 rounded-xl bg-zinc-900 text-white text-xs font-semibold cursor-pointer"
                >
                  {isAr ? 'بدء فحص جديد' : 'New Consultation'}
                </button>
              </div>

              <div className="space-y-2.5">
                {(syncedData.itemsWithStock || []).map((item: any) => (
                  <div
                    key={item.id}
                    className="rounded-2xl border border-zinc-200 p-4 flex items-center justify-between gap-4 bg-white"
                  >
                    <div className="flex items-center gap-3">
                      <img
                        src={item.product?.imageUrl}
                        alt={item.product?.name}
                        className="w-12 h-12 rounded-xl object-cover bg-zinc-100"
                      />
                      <div>
                        <div className="text-xs text-purple-600 font-medium">
                          {isAr ? item.stepTitleAr : item.stepTitle}
                        </div>
                        <div className="font-semibold text-sm text-zinc-900">
                          {isAr ? item.product?.nameAr : item.product?.name}
                        </div>
                      </div>
                    </div>
                    <div className="text-end shrink-0">
                      <div className="font-bold text-sm text-zinc-900">{item.localPriceEgp} EGP</div>
                      <span className="inline-flex items-center gap-1 text-xs text-emerald-700 font-medium">
                        <Check className="w-3.5 h-3.5" />
                        {item.inStock ? (isAr ? 'متوفر بالفرع' : 'In Stock') : isAr ? 'غير متوفر' : 'Out of Stock'}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <SkincareWizard
      pharmacyMode
      pharmacyId={pharmacy.id}
      pharmacyName={pharmacy.name}
      pharmacyRegion={pharmacy.region}
      onFinishSession={resetForNextCustomer}
    />
  );
}
