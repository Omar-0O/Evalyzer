import { useState, useRef, useEffect } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import jsQR from 'jsqr';
import { Camera, CheckCircle2, QrCode, X } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { apiFetch } from '@/lib/api';
import { toast } from 'sonner';

export default function BoothSyncPage() {
  const { lang, user, latestRoutine } = useApp();
  const isAr = lang === 'ar';

  const [boothTokenInput, setBoothTokenInput] = useState('');
  const [syncedBooth, setSyncedBooth] = useState<any | null>(null);
  const [purchaseToken, setPurchaseToken] = useState<string>('');
  const [scanning, setScanning] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const scanTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const handleClaimBooth = async (tokenValue?: string) => {
    const token = (tokenValue ?? boothTokenInput).trim();
    if (!token) return;
    if (!user) {
      toast.error(isAr ? 'يرجى تسجيل الدخول أولاً لمزامنة حسابك مع شاشة الصيدلية' : 'Please sign in first to sync with the booth');
      return;
    }

    try {
      const res = await apiFetch('/consumer/qr/claim-booth', {
        method: 'POST',
        body: JSON.stringify({ token }),
      });
      if (navigator.vibrate) navigator.vibrate(120);
      setSyncedBooth(res);
      stopScanner();
      toast.success(res.message || 'Booth synced!');
    } catch (err: any) {
      toast.error(err.message || 'Invalid or expired Booth QR');
    }
  };

  const startScanner = async () => {
    try {
      stopScanner();
      setScanning(true);
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => {});
      }

      const detector =
        'BarcodeDetector' in window
          ? new (window as any).BarcodeDetector({ formats: ['qr_code'] })
          : null;

      scanTimerRef.current = setInterval(async () => {
        const video = videoRef.current;
        if (!video || !video.srcObject || video.readyState < 2) {
          return;
        }
        try {
          if (detector) {
            const codes = await detector.detect(video);
            if (codes?.length > 0 && codes[0].rawValue) {
              setBoothTokenInput(codes[0].rawValue);
              void handleClaimBooth(codes[0].rawValue);
              return;
            }
          }
          // Cross-browser jsQR fallback (supports iOS Safari, Firefox & older browsers)
          if (!canvasRef.current) {
            canvasRef.current = document.createElement('canvas');
          }
          const canvas = canvasRef.current;
          const width = video.videoWidth || 480;
          const height = video.videoHeight || 360;
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d', { willReadFrequently: true });
          if (ctx) {
            ctx.drawImage(video, 0, 0, width, height);
            const imageData = ctx.getImageData(0, 0, width, height);
            const decoded = jsQR(imageData.data, width, height, { inversionAttempts: 'dontInvert' });
            if (decoded?.data) {
              setBoothTokenInput(decoded.data);
              void handleClaimBooth(decoded.data);
            }
          }
        } catch {
          // Continue scanning frames
        }
      }, 350);
    } catch {
      setScanning(false);
      toast.info(isAr ? 'أدخل رمز البوث الظاهر على شاشة الصيدلية مباشرة' : 'Enter the Booth Code displayed on the pharmacy screen');
    }
  };

  const stopScanner = () => {
    if (scanTimerRef.current) {
      clearInterval(scanTimerRef.current);
      scanTimerRef.current = null;
    }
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

  const generateMyRoutineQr = async () => {
    try {
      const qr = await apiFetch('/consumer/qr/purchase', {
        method: 'POST',
        body: JSON.stringify({ routineId: latestRoutine?.routineId }),
      });
      setPurchaseToken(qr.token);
    } catch {
      toast.error('Failed to generate QR');
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 space-y-8">
      <div className="text-center space-y-2">
        <h1 className="font-display text-3xl font-bold text-stone-900">
          {isAr ? 'مزامنة بوث الصيدلية (In-Store QR Sync)' : 'In-Store Pharmacy Booth Sync'}
        </h1>
        <p className="text-sm text-stone-600">
          {isAr
            ? 'امسح الـ QR المعروض في بوث Eva Cosmetics بالصيدلية لنقل ملف بشرتك وروتينك للشاشة الكبيرة فوراً'
            : 'Scan the QR code at any Eva Cosmetics booth to continue your personalized journey in-store'}
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* 1. Scan Booth QR Code */}
        <div className="rounded-3xl bg-white border border-stone-200 p-6 space-y-5 shadow-xs">
          <div className="flex items-center gap-2.5">
            <Camera className="w-5 h-5 text-[#B58E22]" />
            <h2 className="font-display text-xl font-bold text-stone-900">
              {isAr ? 'تسجيل الدخول لبوث الصيدلية' : 'Scan Booth Login QR'}
            </h2>
          </div>

          {syncedBooth ? (
            <div className="py-8 text-center space-y-3 bg-emerald-50/70 rounded-2xl border border-emerald-200 p-4">
              <CheckCircle2 className="w-12 h-12 text-emerald-600 mx-auto animate-bounce" />
              <div className="font-bold text-emerald-950">{syncedBooth.message}</div>
              <p className="text-xs text-emerald-800">
                {isAr
                  ? 'تم عرض ملفك الشخصي وروتينك على شاشة الصيدلية الآن!'
                  : 'Your skin profile and routine are now live on the pharmacy display!'}
              </p>
              <button
                onClick={() => setSyncedBooth(null)}
                className="text-xs font-bold underline text-emerald-900 cursor-pointer"
              >
                {isAr ? 'مزامنة جلسة أخرى' : 'Sync another session'}
              </button>
            </div>
          ) : (
            <>
              {scanning ? (
                <div className="relative h-56 rounded-2xl overflow-hidden bg-black">
                  <video ref={videoRef} autoPlay playsInline muted className="w-full h-full object-cover" />
                  <div className="absolute inset-8 border-2 border-[#D4AF37] rounded-2xl pointer-events-none" />
                  <button
                    onClick={stopScanner}
                    className="absolute top-3 right-3 w-8 h-8 rounded-full bg-black/60 text-white flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <button
                  onClick={startScanner}
                  className="w-full h-40 rounded-2xl border-2 border-dashed border-stone-300 hover:border-[#D4AF37] bg-stone-50 flex flex-col items-center justify-center gap-2 cursor-pointer"
                >
                  <Camera className="w-9 h-9 text-[#B58E22]" />
                  <span className="text-xs font-bold text-stone-700">
                    {isAr ? 'فتح الكاميرا لمسح QR البوث' : 'Open Camera to Scan Booth QR'}
                  </span>
                </button>
              )}

              <div className="flex gap-2">
                <input
                  value={boothTokenInput}
                  onChange={(e) => setBoothTokenInput(e.target.value)}
                  placeholder="EVA-BOOTH-XXXXXX"
                  className="flex-1 px-3.5 py-2.5 rounded-xl border border-stone-300 font-mono text-xs uppercase"
                />
                <button
                  onClick={() => handleClaimBooth()}
                  className="px-5 py-2.5 rounded-xl gold-gradient text-stone-950 font-bold text-xs cursor-pointer"
                >
                  {isAr ? 'ربط' : 'Connect'}
                </button>
              </div>
            </>
          )}
        </div>

        {/* 2. Generate My Purchase QR Code */}
        <div className="rounded-3xl bg-white border border-stone-200 p-6 space-y-5 shadow-xs flex flex-col justify-between">
          <div className="space-y-2">
            <div className="flex items-center gap-2.5">
              <QrCode className="w-5 h-5 text-[#B58E22]" />
              <h2 className="font-display text-xl font-bold text-stone-900">
                {isAr ? 'كود الشراء السريع لروتيني' : 'My Routine Purchase QR'}
              </h2>
            </div>
            <p className="text-xs text-stone-600">
              {isAr
                ? 'اعرض هذا الكود للصيدلي ليقوم بفحص توفر منتجات روتينك في المخزون المحلي فوراً.'
                : 'Let the pharmacist scan your routine QR to check in-store stock and bundle discounts.'}
            </p>
          </div>

          {purchaseToken ? (
            <div className="flex flex-col items-center space-y-3 py-2">
              <div className="p-3 bg-white border border-stone-200 rounded-2xl shadow-xs">
                <QRCodeSVG value={purchaseToken} size={150} />
              </div>
              <code className="px-3 py-1 rounded-lg bg-amber-100 text-stone-900 font-mono text-xs font-bold">
                {purchaseToken}
              </code>
            </div>
          ) : (
            <button
              onClick={generateMyRoutineQr}
              className="w-full py-3.5 rounded-xl bg-stone-900 text-white text-xs font-bold cursor-pointer"
            >
              {isAr ? 'توليد QR لروتيني الحالي' : 'Generate Purchase QR Code'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
