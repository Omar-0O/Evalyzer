import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { QRCodeSVG } from 'qrcode.react';
import {
  Camera,
  Mic,
  MicOff,
  X,
  Check,
  Sparkles,
  Sun,
  Moon,
  Scissors,
  ShieldCheck,
  ShoppingBag,
  Phone,
  Star,
  ArrowRight,
  ArrowLeft,
  Store,
  RotateCcw,
} from 'lucide-react';
import {
  BEAUTY_GOALS,
  EGYPT_REGIONS,
  HAIR_CONCERNS,
  HAIR_TYPES,
  SKIN_CONCERNS,
  SKIN_TYPES,
} from '@evalyzer/shared';
import type {
  RecommendationResultDTO,
  SkinType,
  HairType,
} from '@evalyzer/shared';
import { GradientAvatar } from '@/components/skincare/GradientAvatar';
import { BottomNav } from '@/components/skincare/BottomNav';
import { ImagePreviewModal } from '@/components/skincare/ImagePreviewModal';
import { TypewriterText } from '@/components/skincare/TypewriterText';
import { useLiveApi } from '@/hooks/use-live-api';
import { useApp } from '@/context/AppContext';
import { apiFetch } from '@/lib/api';
import { toast } from 'sonner';

interface SkincareWizardProps {
  pharmacyMode?: boolean;
  pharmacyId?: string;
  pharmacyName?: string;
  pharmacyRegion?: string;
  boothToken?: string;
  onFinishSession?: () => void;
}

export default function SkincareWizard({
  pharmacyMode = false,
  pharmacyId,
  pharmacyName,
  pharmacyRegion,
  boothToken,
  onFinishSession,
}: SkincareWizardProps) {
  const { lang, user, addToCart, setLatestRoutine, requestPhoneOtp, loginWithPhone } = useApp();
  const isAr = lang === 'ar';

  const [step, setStep] = useState(0);
  const [isCameraOpen, setIsCameraOpen] = useState(false);
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [awarenessNotes, setAwarenessNotes] = useState<any[]>([]);
  const gender = ((sessionStorage.getItem('wizard_gender') as 'male' | 'female') || user?.gender || 'female') as
    | 'male'
    | 'female';

  // Profile State
  const [skinType, setSkinType] = useState<SkinType>('COMBINATION');
  const [skinConcerns, setSkinConcerns] = useState<string[]>(['PORES']);
  const [hairType, setHairType] = useState<HairType>('WAVY');
  const [hairConcerns, setHairConcerns] = useState<string[]>(['HAIR_FALL']);
  const [isSensitive, setIsSensitive] = useState(false);
  const [ingredientsList, setIngredientsList] = useState<any[]>([]);
  const [avoidIngredientIds, setAvoidIngredientIds] = useState<string[]>([]);
  const [goals, setGoals] = useState<string[]>(['HYDRATION', 'BRIGHTENING']);
  const [region, setRegion] = useState<string>(pharmacyRegion || user?.region || 'CAIRO');

  useEffect(() => {
    if (pharmacyRegion) setRegion(pharmacyRegion);
  }, [pharmacyRegion]);

  // Routine Output
  const [routineResult, setRoutineResult] = useState<RecommendationResultDTO | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [activeRoutineTab, setActiveRoutineTab] = useState<'AM' | 'PM' | 'HAIR'>('AM');

  // Final Stage (Step 9): Mobile Phone Login + Pharmacy Sync
  const [phoneInput, setPhoneInput] = useState<string>(user?.phone || '');
  const [otpInput, setOtpInput] = useState<string>('');
  const [otpSent, setOtpSent] = useState<boolean>(false);
  const [devOtpHint, setDevOtpHint] = useState<string | null>(null);
  const [customerNameInput, setCustomerNameInput] = useState<string>(user?.name || '');
  const [boothCodeInput, setBoothCodeInput] = useState<string>(boothToken || '');
  const [phoneSyncing, setPhoneSyncing] = useState(false);
  const [syncedInfo, setSyncedInfo] = useState<{ token: string; userName: string; phone: string; pharmacyName?: string } | null>(null);
  const [purchaseQrToken, setPurchaseQrToken] = useState<string>('');
  const [feedbackRating, setFeedbackRating] = useState<number>(5);
  const [feedbackComment, setFeedbackComment] = useState<string>('');
  const [feedbackSent, setFeedbackSent] = useState(false);

  // Explicit answer confirmation (shown visually & spoken warmly by Julia)
  const [confirmedNotice, setConfirmedNotice] = useState<string | null>(null);
  const pendingConfirmRef = useRef<{ ar: string; en: string } | null>(null);
  const lastPromptKeyRef = useRef<string>('');

  const {
    isConnected,
    isSpeaking,
    connect,
    disconnect,
    sendMessage,
    sendImage,
    isLoading,
    setOnFunctionCall,
  } = useLiveApi();

  useEffect(() => {
    void apiFetch('/catalog/ingredients').then(setIngredientsList).catch(() => {});
  }, []);

  const handleMicClick = () => {
    if (isConnected) {
      disconnect();
    } else {
      void connect(gender, lang);
    }
  };

  const nextStep = () => setStep((s) => Math.min(s + 1, 9));
  const prevStep = () => setStep((s) => Math.max(s - 1, 0));

  const confirmAndAdvance = (confirmAr: string, confirmEn: string, targetStep?: number) => {
    const shown = isAr ? confirmAr : confirmEn;
    setConfirmedNotice(shown);
    pendingConfirmRef.current = { ar: confirmAr, en: confirmEn };
    setStep((cur) => (typeof targetStep === 'number' ? targetStep : Math.min(cur + 1, 9)));
  };

  useEffect(() => {
    setOnFunctionCall((functionName: string, args: any) => {
      if (functionName === 'submit_profile' && args) {
        const partsAr: string[] = [];
        const partsEn: string[] = [];
        const skinLabelMap: Record<string, [string, string]> = {
          OILY: ['البشرة دهنية', 'Oily skin'],
          DRY: ['البشرة جافة', 'Dry skin'],
          COMBINATION: ['البشرة مختلطة', 'Combination skin'],
          NORMAL: ['البشرة عادية', 'Normal skin'],
        };
        const hairLabelMap: Record<string, [string, string]> = {
          STRAIGHT: ['الشعر ناعم', 'Straight hair'],
          WAVY: ['الشعر مموج', 'Wavy hair'],
          CURLY: ['الشعر كيرلي', 'Curly hair'],
          COILY: ['الشعر كثيف التموج', 'Coily hair'],
        };

        if (args.skinType && SKIN_TYPES.includes(args.skinType)) {
          setSkinType(args.skinType);
          const lbl = skinLabelMap[args.skinType];
          if (lbl) {
            partsAr.push(lbl[0]);
            partsEn.push(lbl[1]);
          }
        }
        if (args.skinConcern) {
          setSkinConcerns((prev) => Array.from(new Set([...prev, String(args.skinConcern)])));
          const found = SKIN_CONCERNS.find((c) => c.code === args.skinConcern);
          if (found) {
            partsAr.push(found.labelAr);
            partsEn.push(found.labelEn);
          }
        }
        if (args.hairType && HAIR_TYPES.includes(args.hairType)) {
          setHairType(args.hairType);
          const lbl = hairLabelMap[args.hairType];
          if (lbl) {
            partsAr.push(lbl[0]);
            partsEn.push(lbl[1]);
          }
        }
        if (args.hairConcern) {
          setHairConcerns((prev) => Array.from(new Set([...prev, String(args.hairConcern)])));
          const found = HAIR_CONCERNS.find((c) => c.code === args.hairConcern);
          if (found) {
            partsAr.push(found.labelAr);
            partsEn.push(found.labelEn);
          }
        }
        if (typeof args.isSensitive === 'boolean') {
          setIsSensitive(args.isSensitive);
          partsAr.push(args.isSensitive ? 'بشرة حساسة' : 'غير حساسة');
          partsEn.push(args.isSensitive ? 'Sensitive skin' : 'Non-sensitive');
        }
        if (args.goal) {
          setGoals((prev) => Array.from(new Set([...prev, String(args.goal)])));
          const found = BEAUTY_GOALS.find((g) => g.code === args.goal);
          if (found) {
            partsAr.push(found.labelAr);
            partsEn.push(found.labelEn);
          }
        }

        if (partsAr.length > 0) {
          const msg = isAr ? partsAr.join(' · ') : partsEn.join(' · ');
          setConfirmedNotice(msg);
          toast.success(isAr ? `جوليا أكّدت: ${msg}` : `Julia confirmed: ${msg}`);
        }
      } else if (functionName === 'go_to_next_step') {
        setStep((cur) => (cur >= 1 && cur <= 5 ? cur + 1 : cur));
      }
    });
  }, [setOnFunctionCall, isAr]);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (!isConnected) {
        void connect(gender, lang);
      }
    }, 600);
    return () => {
      clearTimeout(timer);
      disconnect();
    };
  }, []);

  const runRecommendationEngine = async () => {
    setIsGenerating(true);
    try {
      const res = await apiFetch<RecommendationResultDTO>('/recommendations', {
        method: 'POST',
        body: JSON.stringify({
          gender,
          region,
          skinType,
          skinConcerns,
          isSensitive,
          hairType,
          hairConcerns,
          goals,
          avoidIngredientIds,
          pharmacyId: pharmacyId || undefined,
          source: pharmacyMode ? 'BOOTH_QR' : 'PWA',
          saveRoutine: Boolean(user),
        }),
      });
      setRoutineResult(res);
      setLatestRoutine(res);

      const qr = await apiFetch<{ token: string }>('/consumer/qr/purchase', {
        method: 'POST',
        body: JSON.stringify({ routineId: res.routineId }),
      });
      setPurchaseQrToken(qr.token);
    } catch (err: any) {
      toast.error(err.message || 'تعذر إنشاء الروتين');
    } finally {
      setIsGenerating(false);
    }
  };

  useEffect(() => {
    if (step === 6 && !routineResult && !isGenerating) {
      void runRecommendationEngine();
    }
  }, [step]);

  useEffect(() => {
    if (!isConnected) return;

    const isMale = gender === 'male';
    const prompts: Record<number, { instruction: string; spoken: string }> = isAr
      ? {
          0: {
            instruction: `قولي بلطف: ${isMale ? 'جاهز؟' : 'جاهزة؟'} لو حابب نلقي نظرة سريعة بالكاميرا على بشرتك افتحها من هنا، أو نتخطى ونبدأ الأسئلة على طول.`,
            spoken: `${isMale ? 'جاهز يا فندم؟' : 'جاهزة يا قمر؟'} لو تحبي نفتح الكاميرا نبص بصة سريعة على بشرتك أو تتخطي ونبدأ الأسئلة على طول!`,
          },
          1: {
            instruction: `اسألي ببساطة وبأسلوب دافي: طبيعة بشرتك إيه يا ${isMale ? 'فندم' : 'قمر'}؟ دهنية، جافة، مختلطة، ولا عادية؟ واستني الإجابة.`,
            spoken: `إيه طبيعة بشرتك؟ دهنية، جافة، مختلطة، ولا عادية؟`,
          },
          2: {
            instruction: `اسألي بلطف: إيه أكتر حاجة نفسك نهتم بيها في بشرتك اليومين دول؟ واستني الإجابة.`,
            spoken: `إيه أكتر مشاكل في البشرة حابين نركز عليها سوا؟`,
          },
          3: {
            instruction: `اسألي بود: وبالنسبة لشعرك، طبيعته إيه وإيه أكتر حاجة مضايقاك فيه؟`,
            spoken: `وبالنسبة لشعرك، طبيعته إيه وإيه أكتر حاجة محتاجة عناية؟`,
          },
          4: {
            instruction: `اسألي بهدوء: هل بشرتك حساسة أو في أي مكون معين بتتحسس منه عشان نتجنبه تماماً؟`,
            spoken: `هل بشرتك حساسة أو في مكون معين تحب نبعد عنه؟`,
          },
          5: {
            instruction: `اسألي بحماس لطيف: وأخيراً، إيه النتيجة الحلوة اللي نفسك توصل لها لبشرتك وشعرك؟`,
            spoken: `وأخيراً، إيه النتيجة اللي نفسك توصل لها لبشرتك وشعرك؟`,
          },
          6: {
            instruction: `قولي بحماس دافي: تمام كده! دي المنتجات اللي اخترناها لك بعناية وهتلاقيها متوفرة ومناسبة لاحتياجك.`,
            spoken: `تمام جداً! دي المنتجات اللي اخترناها بعناية وسبب اختيار كل منتج.`,
          },
          7: {
            instruction: `اشرحي ببساطة خطوات الروتين الصباحي والمسائي والعناية بالشعر عشان يبقوا سهلين في الاستخدام.`,
            spoken: `هنا خطوات استخدام روتينك الصباحي والمسائي والعناية بالشعر بكل بساطة.`,
          },
          8: {
            instruction: `اسألي بلطف: عجبك الروتين ده؟ تحب نأكده ونحفظه برقم موبايلك عشان يبقى معاك دايماً؟`,
            spoken: `إيه رأيك في الروتين؟ تحب نحفظه ونربطه برقم موبايلك؟`,
          },
          9: {
            instruction: `قولي بابتسامة: اكتب رقم موبايلك هنا وهنربط روتينك بالصيدلية وموبايلك في ثانية.`,
            spoken: `اكتب رقم موبايلك هنا عشان نحفظ روتينك ويتزامن مع الصيدلية وموبايلك فوراً.`,
          },
        }
      : {
          0: {
            instruction: 'Say warmly: Ready? You can open the camera for a quick skincare awareness check, or skip right to our quick questions.',
            spoken: 'Ready? Open your camera for a quick awareness check, or skip straight to the questions!',
          },
          1: {
            instruction: 'Ask gently: How would you describe your skin type — oily, dry, combination, or normal?',
            spoken: 'What is your skin type? Oily, dry, combination, or normal?',
          },
          2: {
            instruction: 'Ask warmly: What skin concerns would you like us to focus on together?',
            spoken: 'Which skin concerns would you like to focus on?',
          },
          3: {
            instruction: 'Ask calmly: How about your hair type and any hair concerns you want to address?',
            spoken: 'Tell me about your hair type and any hair concerns.',
          },
          4: {
            instruction: 'Ask gently: Is your skin sensitive, or are there any specific ingredients we should avoid?',
            spoken: 'Is your skin sensitive or are there ingredients you prefer to avoid?',
          },
          5: {
            instruction: 'Ask encouragingly: Lastly, what beauty goals are you hoping to achieve?',
            spoken: 'Finally, what results are you hoping to achieve?',
          },
          6: {
            instruction: 'Say warmly: All set! Here are the personalized Eva Cosmetics products selected for your routine.',
            spoken: 'Here are the personalized products selected for your routine!',
          },
          7: {
            instruction: 'Explain gently: Here is your simple morning, evening, and haircare schedule.',
            spoken: 'Here is your easy morning, evening, and haircare schedule.',
          },
          8: {
            instruction: 'Ask warmly: How does this routine look? Would you like to save it with your phone number?',
            spoken: 'How does this routine feel? Want to save it with your mobile number?',
          },
          9: {
            instruction: 'Say warmly: Enter your mobile number below so your routine syncs seamlessly with the pharmacy and your phone.',
            spoken: 'Enter your mobile number to sync your routine with your phone and pharmacy.',
          },
        };

    const current = prompts[step];
    if (current) {
      const promptKey = `${step}-${lang}-${gender}`;
      if (lastPromptKeyRef.current === promptKey) return;
      lastPromptKeyRef.current = promptKey;

      const pendingConfirm = pendingConfirmRef.current;
      pendingConfirmRef.current = null;

      const confirmPrefixAr = pendingConfirm ? `أولاً أكّدي اختيار المستخدم بدفء وقولي: تمام، سجّلت ${pendingConfirm.ar}! وبعدين ` : '';
      const confirmPrefixEn = pendingConfirm ? `First warmly confirm: Got it, ${pendingConfirm.en} noted! Then ` : '';
      const spokenPrefixAr = pendingConfirm ? `تمام، سجّلت ${pendingConfirm.ar}. ` : '';
      const spokenPrefixEn = pendingConfirm ? `Got it, ${pendingConfirm.en} noted. ` : '';

      const timer = setTimeout(() => {
        sendMessage(
          (isAr ? confirmPrefixAr : confirmPrefixEn) + current.instruction,
          (isAr ? spokenPrefixAr : spokenPrefixEn) + current.spoken
        );
      }, 400);
      return () => clearTimeout(timer);
    }
  }, [step, isConnected, gender, isAr]);

  const videoRef = useRef<HTMLVideoElement>(null);

  const startCamera = async () => {
    try {
      setIsCameraOpen(true);
      const stream = await navigator.mediaDevices.getUserMedia({ video: true });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
    } catch {
      toast.error(isAr ? 'الكاميرا غير متاحة، يمكنك التخطي والمتابعة' : 'Camera unavailable, feel free to skip');
      setIsCameraOpen(false);
    }
  };

  const stopCamera = () => {
    if (videoRef.current?.srcObject) {
      const stream = videoRef.current.srcObject as MediaStream;
      stream.getTracks().forEach((t) => t.stop());
      videoRef.current.srcObject = null;
    }
    setIsCameraOpen(false);
  };

  const capturePhoto = async () => {
    if (!videoRef.current) return;
    const canvas = document.createElement('canvas');
    canvas.width = videoRef.current.videoWidth || 640;
    canvas.height = videoRef.current.videoHeight || 480;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.drawImage(videoRef.current, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
    const base64Image = dataUrl.split(',')[1];

    if (isConnected) {
      sendImage(base64Image, 'image/jpeg');
    }

    try {
      const check = await apiFetch('/ai/awareness-check', {
        method: 'POST',
        body: JSON.stringify({ imageBase64: base64Image, selectedSkinType: skinType }),
      });
      setAwarenessNotes(check.educationalObservations || []);
    } catch {
      // Ignore
    }

    stopCamera();
    nextStep();
  };

  useEffect(() => {
    return () => stopCamera();
  }, []);

  const toggleItem = (list: string[], item: string, setter: (v: string[]) => void) => {
    setter(list.includes(item) ? list.filter((x) => x !== item) : [...list, item]);
  };

  const handlePhoneLoginAndSync = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!phoneInput.trim()) {
      toast.error(isAr ? 'يرجى كتابة رقم الموبايل أولاً' : 'Please enter your mobile number');
      return;
    }
    setPhoneSyncing(true);
    try {
      if (!otpSent) {
        const otpRes = await requestPhoneOtp(phoneInput.trim());
        setOtpSent(true);
        setDevOtpHint(otpRes.devOtp || null);
        toast.success(
          otpRes.devOtp
            ? isAr
              ? `تم إرسال كود التحقق (${otpRes.devOtp})`
              : `OTP sent (Demo code: ${otpRes.devOtp})`
            : isAr
            ? 'تم إرسال كود التحقق إلى رقمك'
            : 'Verification OTP sent'
        );
        return;
      }

      const result = await loginWithPhone({
        phone: phoneInput.trim(),
        otp: otpInput.trim(),
        name: customerNameInput.trim() || undefined,
        gender,
        region,
        routineId: routineResult?.routineId,
        pharmacyId,
        boothToken: boothCodeInput.trim() || undefined,
      });

      setSyncedInfo({
        token: result.syncSession?.token || purchaseQrToken,
        userName: result.user.name,
        phone: result.user.phone || phoneInput.trim(),
        pharmacyName: result.syncSession?.pharmacy?.name || pharmacyName,
      });
      setPurchaseQrToken(result.syncSession?.token || purchaseQrToken);
      toast.success(
        isAr
          ? 'تم تسجيل الدخول برقم موبايلك وحفظ ومزامنة الروتين!'
          : 'Signed in with your mobile number & synced routine!'
      );
    } catch (err: any) {
      toast.error(err.message || 'تعذر إتمام الدخول برقم الموبايل');
    } finally {
      setPhoneSyncing(false);
    }
  };

  const handleAddRoutineToCart = () => {
    if (!routineResult) return;
    routineResult.allRecommendedProducts.forEach((p) => {
      addToCart({
        productId: p.id,
        name: p.name,
        nameAr: p.nameAr,
        priceEgp: p.priceEgp,
        imageUrl: p.imageUrl,
      });
    });
    toast.success(isAr ? 'أُضيفت منتجات الروتين إلى السلة' : 'Routine added to your bag');
  };

  const handleSendFeedback = async () => {
    try {
      await apiFetch('/consumer/feedback', {
        method: 'POST',
        body: JSON.stringify({
          routineId: routineResult?.routineId,
          rating: feedbackRating,
          comment: feedbackComment || 'Great kiosk experience',
          region,
        }),
      });
      setFeedbackSent(true);
      toast.success(isAr ? 'شكراً لتقييمك' : 'Thank you for your feedback');
    } catch {
      toast.error('تعذر إرسال التقييم');
    }
  };

  return (
    <div
      dir={isAr ? 'rtl' : 'ltr'}
      className="min-h-screen bg-white text-zinc-900 font-sans pb-12 overflow-x-hidden"
    >
      <ImagePreviewModal
        isOpen={!!previewImage}
        image={previewImage}
        onClose={() => setPreviewImage(null)}
      />

      {/* Subtle Kiosk Pharmacy Badge & Back/Reset Pill (NO AppBar!) */}
      {pharmacyMode && (
        <div className="max-w-4xl mx-auto px-6 pt-5 flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-purple-50 border border-purple-100 text-xs font-medium text-purple-900">
            <Store className="w-3.5 h-3.5 text-purple-600" />
            <span>{pharmacyName || (isAr ? 'كشك الصيدلية' : 'Pharmacy Kiosk')}</span>
          </div>
          <div className="flex items-center gap-2">
            {step > 0 && (
              <button
                onClick={prevStep}
                className="px-3 py-1.5 rounded-full border border-zinc-200 hover:bg-zinc-50 text-xs text-zinc-600 inline-flex items-center gap-1 cursor-pointer"
              >
                {isAr ? <ArrowRight className="w-3.5 h-3.5" /> : <ArrowLeft className="w-3.5 h-3.5" />}
                <span>{isAr ? 'السابق' : 'Back'}</span>
              </button>
            )}
            {onFinishSession && (
              <button
                onClick={onFinishSession}
                className="px-3 py-1.5 rounded-full border border-zinc-200 hover:bg-zinc-50 text-xs text-zinc-600 inline-flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{isAr ? 'عميل جديد' : 'Reset'}</span>
              </button>
            )}
          </div>
        </div>
      )}

      <div className="max-w-4xl mx-auto px-6 py-6 flex flex-col items-center relative space-y-6">
        {/* Top Inline Progress Bar & Voice Control (Zero bottom overlay!) */}
        <div className="w-full flex flex-col md:flex-row items-center justify-between gap-4 pb-2 border-b border-zinc-100">
          <div className="flex-1 w-full">
            <BottomNav currentStep={step} totalSteps={10} lang={lang} />
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {step > 0 && !pharmacyMode && (
              <button
                onClick={prevStep}
                className="px-3.5 py-2 rounded-full border border-zinc-200 hover:bg-zinc-50 text-xs font-medium text-zinc-600 inline-flex items-center gap-1 cursor-pointer"
              >
                {isAr ? <ArrowRight className="w-3.5 h-3.5" /> : <ArrowLeft className="w-3.5 h-3.5" />}
                <span>{isAr ? 'السابق' : 'Back'}</span>
              </button>
            )}
            <button
              onClick={handleMicClick}
              className={`px-4 py-2 rounded-full text-xs font-semibold inline-flex items-center gap-2 transition cursor-pointer ${
                isConnected
                  ? 'bg-emerald-50 border border-emerald-200 text-emerald-800'
                  : 'bg-zinc-100 border border-zinc-200 text-zinc-600 hover:bg-zinc-200'
              }`}
              title={isConnected ? (isAr ? 'كتم صوت جوليا' : 'Mute Julia') : isAr ? 'تشغيل صوت جوليا' : 'Enable Julia Voice'}
            >
              {isConnected ? <Mic className="w-3.5 h-3.5 text-emerald-600" /> : <MicOff className="w-3.5 h-3.5" />}
              <span>
                {isConnected
                  ? isAr
                    ? 'صوت جوليا شغال'
                    : 'Julia Voice On'
                  : isAr
                  ? 'تشغيل صوت جوليا'
                  : 'Voice Off'}
              </span>
            </button>
          </div>
        </div>

        {/* Julia Answer Confirmation Pill */}
        {confirmedNotice && step >= 1 && step <= 6 && (
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-semibold shadow-2xs">
            <Check className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>
              {isAr ? `جوليا أكدت اختيارك: ${confirmedNotice}` : `Julia confirmed: ${confirmedNotice}`}
            </span>
          </div>
        )}

        <div className="w-full flex-1 flex flex-col items-center justify-center">
          <AnimatePresence mode="wait">
            {/* STEP 0: ORIGINAL REPO CAMERA INTRO */}
            {step === 0 && (
              <motion.div
                key="step0"
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.96 }}
                className="flex flex-col md:flex-row items-center justify-center gap-12 w-full py-4"
              >
                <div className="flex flex-col items-center text-center space-y-4 max-w-xs">
                  <GradientAvatar isSpeaking={isSpeaking} isLoading={isLoading} />
                  <p className="text-sm text-zinc-500">
                    {isAr
                      ? 'افتح الكاميرا لتحليل توعوي سريع للبشرة، أو تخطَّ للأسئلة مباشرة'
                      : 'Open camera for a quick awareness check, or skip straight to questions'}
                  </p>
                  <button
                    onClick={nextStep}
                    className="text-xs font-semibold text-purple-600 hover:underline cursor-pointer"
                  >
                    {isAr ? 'تخطي الكاميرا والبدء بالأسئلة ←' : 'Skip camera & start questions →'}
                  </button>
                </div>

                <div
                  onClick={!isCameraOpen ? startCamera : undefined}
                  className="w-full max-w-sm h-[26rem] bg-zinc-100 rounded-[2rem] flex flex-col items-center justify-center relative border-4 border-white shadow-xl overflow-hidden cursor-pointer group"
                >
                  {!isCameraOpen ? (
                    <div className="w-full h-full flex flex-col items-center justify-center relative">
                      <div className="flex flex-col items-center justify-center opacity-50 group-hover:opacity-75 transition-opacity">
                        <Camera size={72} strokeWidth={1.2} className="mb-6 text-zinc-700" />
                        <p className="text-sm font-medium text-zinc-700">
                          {isAr ? 'اضغط لفتح الكاميرا' : 'Click to open camera'}
                        </p>
                      </div>
                      <div className="w-14 h-14 rounded-full border-4 border-zinc-800 bg-white z-10 mt-auto mb-5 pointer-events-none" />
                    </div>
                  ) : (
                    <div className="w-full h-full relative" onClick={(e) => e.stopPropagation()}>
                      <video ref={videoRef} autoPlay playsInline muted className="w-full h-full object-cover" />
                      <button
                        onClick={stopCamera}
                        className="absolute top-4 right-4 w-9 h-9 rounded-full bg-black/50 text-white flex items-center justify-center cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                      <button
                        onClick={capturePhoto}
                        className="absolute bottom-5 left-1/2 -translate-x-1/2 w-16 h-16 rounded-full border-4 border-white bg-red-500 shadow-lg cursor-pointer"
                        title={isAr ? 'التقاط' : 'Capture'}
                      />
                    </div>
                  )}
                </div>
              </motion.div>
            )}

            {/* STEP 1: SKIN TYPE */}
            {step === 1 && (
              <motion.div key="step1" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="w-full space-y-8 text-center">
                <GradientAvatar size="md" isSpeaking={isSpeaking} isLoading={isLoading} />
                <div className="space-y-2">
                  <h2 className="text-2xl md:text-4xl font-bold text-zinc-900">
                    <TypewriterText text={isAr ? 'إيه طبيعة بشرتك؟' : 'What is your skin type?'} />
                  </h2>
                  {awarenessNotes.length > 0 && (
                    <p className="max-w-xl mx-auto text-xs bg-purple-50 text-purple-900 rounded-xl px-4 py-2.5">
                      {isAr ? awarenessNotes[0].observationAr : awarenessNotes[0].observationEn}
                    </p>
                  )}
                </div>

                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 max-w-3xl mx-auto">
                  {[
                    { code: 'OILY' as SkinType, en: 'Oily', ar: 'دهنية', descAr: 'لمعان ومسام واضحة', descEn: 'Visible shine & pores' },
                    { code: 'DRY' as SkinType, en: 'Dry', ar: 'جافة', descAr: 'احتياج للترطيب', descEn: 'Feels tight or dry' },
                    { code: 'COMBINATION' as SkinType, en: 'Combination', ar: 'مختلطة', descAr: 'دهنية بالـ T-Zone', descEn: 'Oily T-zone, normal cheeks' },
                    { code: 'NORMAL' as SkinType, en: 'Normal', ar: 'عادية', descAr: 'متوازنة ومريحة', descEn: 'Balanced & calm' },
                  ].map((opt) => (
                    <button
                      key={opt.code}
                      onClick={() => {
                        setSkinType(opt.code);
                        confirmAndAdvance(`إن بشرتك ${opt.ar}`, `${opt.en} skin`);
                      }}
                      className={`p-5 rounded-2xl border-2 text-start transition cursor-pointer ${
                        skinType === opt.code
                          ? 'border-purple-500 bg-purple-50/50 shadow-sm'
                          : 'border-zinc-200 bg-white hover:border-purple-300'
                      }`}
                    >
                      <div className="font-bold text-zinc-900 text-base">{isAr ? opt.ar : opt.en}</div>
                      <div className="text-xs text-zinc-500 mt-1">{isAr ? opt.descAr : opt.descEn}</div>
                    </button>
                  ))}
                </div>
              </motion.div>
            )}

            {/* STEP 2: SKIN CONCERNS */}
            {step === 2 && (
              <motion.div key="step2" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="w-full space-y-7 text-center">
                <GradientAvatar size="md" isSpeaking={isSpeaking} isLoading={isLoading} />
                <h2 className="text-2xl md:text-4xl font-bold text-zinc-900">
                  {isAr ? 'إيه المشاكل اللي بتواجهك في بشرتك؟' : 'What skin concerns would you like to target?'}
                </h2>

                <div className="flex flex-wrap justify-center gap-3 max-w-3xl mx-auto">
                  {SKIN_CONCERNS.map((c) => {
                    const selected = skinConcerns.includes(c.code);
                    return (
                      <button
                        key={c.code}
                        onClick={() => toggleItem(skinConcerns, c.code, setSkinConcerns)}
                        className={`px-5 py-3 rounded-2xl border-2 text-sm font-medium transition cursor-pointer ${
                          selected
                            ? 'border-purple-500 bg-purple-600 text-white shadow-sm'
                            : 'border-zinc-200 bg-white text-zinc-700 hover:border-purple-300'
                        }`}
                      >
                        {isAr ? c.labelAr : c.labelEn}
                      </button>
                    );
                  })}
                </div>

                <button
                  onClick={() => {
                    const chosenAr = SKIN_CONCERNS.filter((c) => skinConcerns.includes(c.code))
                      .map((c) => c.labelAr)
                      .join(' و ');
                    const chosenEn = SKIN_CONCERNS.filter((c) => skinConcerns.includes(c.code))
                      .map((c) => c.labelEn)
                      .join(', ');
                    confirmAndAdvance(
                      chosenAr ? `التركيز على ${chosenAr}` : 'ملاحظات البشرة',
                      chosenEn || 'skin focus areas'
                    );
                  }}
                  className="px-8 py-3.5 rounded-2xl bg-[image:var(--gradient-brand)] font-bold text-zinc-900 text-sm inline-flex items-center gap-2 shadow-md cursor-pointer"
                >
                  <span>{isAr ? 'التالي' : 'Next'}</span>
                  {isAr ? <ArrowLeft className="w-4 h-4" /> : <ArrowRight className="w-4 h-4" />}
                </button>
              </motion.div>
            )}

            {/* STEP 3: HAIR TYPE & CONCERNS */}
            {step === 3 && (
              <motion.div key="step3" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="w-full space-y-6 text-center">
                <GradientAvatar size="sm" isSpeaking={isSpeaking} isLoading={isLoading} />
                <h2 className="text-2xl md:text-3xl font-bold text-zinc-900">
                  {isAr ? 'طبيعة شعرك ومشاكله' : 'Your Hair Type & Concerns'}
                </h2>

                <div className="max-w-2xl mx-auto space-y-5 text-start">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {[
                      { code: 'STRAIGHT' as HairType, en: 'Straight', ar: 'ناعم / مفرود' },
                      { code: 'WAVY' as HairType, en: 'Wavy', ar: 'مموج' },
                      { code: 'CURLY' as HairType, en: 'Curly', ar: 'كيرلي' },
                      { code: 'COILY' as HairType, en: 'Coily', ar: 'كثيف التموج' },
                    ].map((h) => (
                      <button
                        key={h.code}
                        onClick={() => setHairType(h.code)}
                        className={`py-3 px-4 rounded-2xl border-2 text-sm font-medium text-center cursor-pointer ${
                          hairType === h.code
                            ? 'border-purple-500 bg-purple-50 text-purple-900 font-semibold'
                            : 'border-zinc-200 bg-white text-zinc-700'
                        }`}
                      >
                        {isAr ? h.ar : h.en}
                      </button>
                    ))}
                  </div>

                  <div className="flex flex-wrap justify-center gap-2.5">
                    {HAIR_CONCERNS.map((hc) => {
                      const active = hairConcerns.includes(hc.code);
                      return (
                        <button
                          key={hc.code}
                          onClick={() => toggleItem(hairConcerns, hc.code, setHairConcerns)}
                          className={`px-4 py-2.5 rounded-2xl border-2 text-xs sm:text-sm font-medium cursor-pointer ${
                            active
                              ? 'border-purple-500 bg-purple-600 text-white'
                              : 'border-zinc-200 bg-white text-zinc-700'
                          }`}
                        >
                          {isAr ? hc.labelAr : hc.labelEn}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <button
                  onClick={() => {
                    const hairAr: Record<HairType, string> = {
                      STRAIGHT: 'الشعر الناعم',
                      WAVY: 'الشعر المموج',
                      CURLY: 'الشعر الكيرلي',
                      COILY: 'الشعر كثيف التموج',
                    };
                    const concernsAr = HAIR_CONCERNS.filter((h) => hairConcerns.includes(h.code))
                      .map((h) => h.labelAr)
                      .join(' و ');
                    const concernsEn = HAIR_CONCERNS.filter((h) => hairConcerns.includes(h.code))
                      .map((h) => h.labelEn)
                      .join(', ');
                    confirmAndAdvance(
                      `${hairAr[hairType]}${concernsAr ? ` (${concernsAr})` : ''}`,
                      `${hairType.toLowerCase()} hair${concernsEn ? ` (${concernsEn})` : ''}`
                    );
                  }}
                  className="px-8 py-3.5 rounded-2xl bg-[image:var(--gradient-brand)] font-bold text-zinc-900 text-sm shadow-md cursor-pointer"
                >
                  {isAr ? 'التالي' : 'Next'}
                </button>
              </motion.div>
            )}

            {/* STEP 4: SENSITIVITY & ALLERGIES */}
            {step === 4 && (
              <motion.div key="step4" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="w-full space-y-6 text-center">
                <GradientAvatar size="sm" isSpeaking={isSpeaking} isLoading={isLoading} />
                <h2 className="text-2xl md:text-3xl font-bold text-zinc-900">
                  {isAr ? 'هل بشرتك حساسة أو تتحسس من مكون معين؟' : 'Sensitive Skin & Ingredient Allergies'}
                </h2>

                <div className="max-w-2xl mx-auto space-y-5 text-start">
                  <div className="flex items-center justify-between gap-4 p-4 rounded-2xl bg-zinc-50 border border-zinc-200">
                    <div>
                      <div className="font-semibold text-sm text-zinc-900">
                        {isAr ? 'بشرتي حساسة وسريعة التهيج' : 'I have sensitive skin'}
                      </div>
                      <div className="text-xs text-zinc-500">
                        {isAr ? 'يستبعد تلقائياً العطور والكحول والتركيبات القوية' : 'Excludes fragrance, alcohol & harsh actives'}
                      </div>
                    </div>
                    <button
                      onClick={() => setIsSensitive(!isSensitive)}
                      className={`px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer ${
                        isSensitive ? 'bg-purple-600 text-white' : 'bg-white border border-zinc-300 text-zinc-700'
                      }`}
                    >
                      {isSensitive ? (isAr ? 'نعم، حساسة' : 'Sensitive') : isAr ? 'غير حساسة' : 'Normal'}
                    </button>
                  </div>

                  <div className="space-y-2">
                    <div className="text-xs font-medium text-zinc-500 text-center">
                      {isAr ? 'اختر أي مكون تريد استبعاده نهائياً:' : 'Select any ingredient to exclude:'}
                    </div>
                    <div className="flex flex-wrap justify-center gap-2">
                      {ingredientsList.slice(0, 10).map((ing) => {
                        const chosen = avoidIngredientIds.includes(ing.id);
                        return (
                          <button
                            key={ing.id}
                            onClick={() => toggleItem(avoidIngredientIds, ing.id, setAvoidIngredientIds)}
                            className={`px-3.5 py-2 rounded-xl border text-xs font-medium cursor-pointer ${
                              chosen
                                ? 'border-red-500 bg-red-50 text-red-700 font-semibold'
                                : 'border-zinc-200 bg-white text-zinc-700'
                            }`}
                          >
                            {isAr ? ing.nameAr : ing.name}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                <button
                  onClick={() => {
                    const avoidNamesAr = ingredientsList
                      .filter((i) => avoidIngredientIds.includes(i.id))
                      .map((i) => i.nameAr)
                      .join(' و ');
                    const sensAr = isSensitive ? 'إن بشرتك حساسة' : 'إن بشرتك غير حساسة';
                    const sensEn = isSensitive ? 'sensitive skin' : 'normal tolerance';
                    confirmAndAdvance(
                      avoidNamesAr ? `${sensAr} واستبعاد ${avoidNamesAr}` : sensAr,
                      avoidIngredientIds.length > 0 ? `${sensEn} + excluded ingredients` : sensEn
                    );
                  }}
                  className="px-8 py-3.5 rounded-2xl bg-[image:var(--gradient-brand)] font-bold text-zinc-900 text-sm shadow-md cursor-pointer"
                >
                  {isAr ? 'التالي' : 'Next'}
                </button>
              </motion.div>
            )}

            {/* STEP 5: GOALS */}
            {step === 5 && (
              <motion.div key="step5" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="w-full space-y-6 text-center">
                <GradientAvatar size="sm" isSpeaking={isSpeaking} isLoading={isLoading} />
                <h2 className="text-2xl md:text-3xl font-bold text-zinc-900">
                  {isAr ? 'إيه النتيجة اللي عايز توصل لها؟' : 'What results are you looking for?'}
                </h2>

                <div className="max-w-2xl mx-auto space-y-5">
                  <div className="flex flex-wrap justify-center gap-2.5">
                    {BEAUTY_GOALS.map((g) => {
                      const active = goals.includes(g.code);
                      return (
                        <button
                          key={g.code}
                          onClick={() => toggleItem(goals, g.code, setGoals)}
                          className={`px-4 py-3 rounded-2xl border-2 text-sm font-medium cursor-pointer ${
                            active
                              ? 'border-purple-500 bg-purple-600 text-white'
                              : 'border-zinc-200 bg-white text-zinc-700'
                          }`}
                        >
                          {isAr ? g.labelAr : g.labelEn}
                        </button>
                      );
                    })}
                  </div>

                  {!pharmacyRegion && (
                    <div className="max-w-xs mx-auto">
                      <select
                        value={region}
                        onChange={(e) => setRegion(e.target.value)}
                        className="w-full px-4 py-2.5 rounded-xl border border-zinc-200 bg-white text-sm"
                      >
                        {EGYPT_REGIONS.map((r) => (
                          <option key={r.code} value={r.code}>
                            {isAr ? r.nameAr : r.nameEn}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>

                <button
                  onClick={() => {
                    const gAr = BEAUTY_GOALS.filter((g) => goals.includes(g.code))
                      .map((g) => g.labelAr)
                      .join(' و ');
                    const gEn = BEAUTY_GOALS.filter((g) => goals.includes(g.code))
                      .map((g) => g.labelEn)
                      .join(', ');
                    setRoutineResult(null);
                    confirmAndAdvance(
                      gAr ? `أهدافك: ${gAr}` : 'أهدافك الجمالية',
                      gEn ? `your goals (${gEn})` : 'your beauty goals',
                      6
                    );
                  }}
                  className="px-8 py-4 rounded-2xl bg-[image:var(--gradient-brand)] font-bold text-zinc-900 text-base shadow-lg cursor-pointer inline-flex items-center gap-2"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>{isAr ? 'اعرض روتيني المخصص' : 'Generate My Routine'}</span>
                </button>
              </motion.div>
            )}

            {/* STEP 6: RECOMMENDED PRODUCTS */}
            {step === 6 && (
              <motion.div key="step6" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="w-full space-y-6">
                {isGenerating || !routineResult ? (
                  <div className="py-16 text-center space-y-4">
                    <GradientAvatar size="md" isSpeaking isLoading />
                    <p className="text-zinc-600">
                      {isAr ? 'جاري اختيار أنسب المنتجات لبشرتك وشعرك...' : 'Selecting your tailored products...'}
                    </p>
                  </div>
                ) : (
                  <>
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-zinc-100 pb-4">
                      <div>
                        <p className="text-xs text-purple-600 font-medium">
                          {routineResult.weatherContext.city} · {routineResult.weatherContext.tempC}°C ·{' '}
                          {isAr ? `رطوبة ${routineResult.weatherContext.humidity}%` : `${routineResult.weatherContext.humidity}% Humidity`} · UV {routineResult.weatherContext.uvIndex}
                        </p>
                        <h2 className="text-2xl md:text-3xl font-bold text-zinc-900 mt-0.5">
                          {isAr ? 'المنتجات المختارة لك بعناية' : 'Products Selected for You'}
                        </h2>
                      </div>
                      <button
                        onClick={nextStep}
                        className="px-5 py-3 rounded-xl bg-[image:var(--gradient-brand)] font-bold text-zinc-900 text-xs cursor-pointer shrink-0"
                      >
                        {isAr ? 'خطوات الاستخدام الصباحية والمسائية ←' : 'View Routine Schedule →'}
                      </button>
                    </div>

                    {routineResult.excludedAllergens.length > 0 && (
                      <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-2.5 text-xs text-emerald-900">
                        <ShieldCheck className="w-4 h-4 inline mx-1 text-emerald-600" />
                        {isAr ? 'تم استبعاد المنتجات المحتوية على: ' : 'Excluded allergens: '}
                        <strong>{routineResult.excludedAllergens.join('، ')}</strong>
                      </div>
                    )}

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {routineResult.allRecommendedProducts.map((prod) => (
                        <div
                          key={prod.id}
                          className="rounded-2xl border border-zinc-200 p-4 flex flex-col justify-between gap-3 bg-white shadow-xs"
                        >
                          <div className="flex gap-3.5">
                            <img
                              src={prod.imageUrl}
                              alt={prod.name}
                              onClick={() => setPreviewImage(prod.imageUrl)}
                              className="w-20 h-20 rounded-xl object-contain bg-white border border-zinc-100 p-1.5 cursor-zoom-in shrink-0"
                            />
                            <div className="space-y-1">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-purple-50 text-purple-700 font-medium">
                                  {prod.subCategory}
                                </span>
                                {prod.inStockPharmacy && (
                                  <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-medium">
                                    {isAr ? 'متوفر بالصيدلية' : 'In Stock'}
                                  </span>
                                )}
                              </div>
                              <h3 className="font-semibold text-sm text-zinc-900">
                                {isAr ? prod.nameAr : prod.name}
                              </h3>
                              <div className="text-sm font-bold text-zinc-900">
                                {prod.localPriceEgp ?? prod.priceEgp} EGP
                              </div>
                            </div>
                          </div>

                          <div className="rounded-xl bg-zinc-50 p-3 text-xs text-zinc-700 flex items-start gap-2 leading-relaxed">
                            <Check className="w-4 h-4 text-purple-600 shrink-0 mt-0.5" />
                            <span>{isAr ? prod.reasonAr : prod.reason}</span>
                          </div>

                          {!pharmacyMode && (
                            <div className="flex justify-end">
                              <button
                                onClick={() => {
                                  addToCart({
                                    productId: prod.id,
                                    name: prod.name,
                                    nameAr: prod.nameAr,
                                    priceEgp: prod.priceEgp,
                                    imageUrl: prod.imageUrl,
                                  });
                                  toast.success(isAr ? 'أُضيف إلى السلة' : 'Added to bag');
                                }}
                                className="px-3.5 py-1.5 rounded-xl bg-zinc-900 text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                              >
                                <ShoppingBag className="w-3.5 h-3.5" />
                                <span>{isAr ? 'أضف للسلة' : 'Add'}</span>
                              </button>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </motion.div>
            )}

            {/* STEP 7: ROUTINE SCHEDULE */}
            {step === 7 && routineResult && (
              <motion.div key="step7" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="w-full space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <h2 className="text-2xl md:text-3xl font-bold text-zinc-900">
                    {isAr ? 'جدول روتينك الصباحي والمسائي والشعر' : 'Your Routine Schedule'}
                  </h2>
                  <div className="inline-flex rounded-xl bg-zinc-100 p-1 gap-1">
                    <button
                      onClick={() => setActiveRoutineTab('AM')}
                      className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
                        activeRoutineTab === 'AM' ? 'bg-white shadow-xs text-zinc-900' : 'text-zinc-600'
                      }`}
                    >
                      <Sun className="w-3.5 h-3.5 text-amber-500" />
                      <span>{isAr ? 'الصباح' : 'Morning'}</span>
                    </button>
                    <button
                      onClick={() => setActiveRoutineTab('PM')}
                      className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
                        activeRoutineTab === 'PM' ? 'bg-white shadow-xs text-zinc-900' : 'text-zinc-600'
                      }`}
                    >
                      <Moon className="w-3.5 h-3.5 text-indigo-500" />
                      <span>{isAr ? 'المساء' : 'Evening'}</span>
                    </button>
                    <button
                      onClick={() => setActiveRoutineTab('HAIR')}
                      className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
                        activeRoutineTab === 'HAIR' ? 'bg-white shadow-xs text-zinc-900' : 'text-zinc-600'
                      }`}
                    >
                      <Scissors className="w-3.5 h-3.5 text-purple-600" />
                      <span>{isAr ? 'الشعر' : 'Haircare'}</span>
                    </button>
                  </div>
                </div>

                <div className="space-y-3">
                  {(activeRoutineTab === 'AM'
                    ? routineResult.skincare.am
                    : activeRoutineTab === 'PM'
                    ? routineResult.skincare.pm
                    : routineResult.haircare.steps
                  ).map((item) => (
                    <div
                      key={`${item.timeOfDay}-${item.stepOrder}`}
                      className="rounded-2xl border border-zinc-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white"
                    >
                      <div className="space-y-1">
                        <div className="text-xs font-semibold text-purple-600">
                          {isAr ? item.stepTitleAr : item.stepTitle} · {item.dosage}
                        </div>
                        <div className="font-semibold text-zinc-900 text-sm">
                          {isAr ? item.product.nameAr : item.product.name}
                        </div>
                        <div className="text-xs text-zinc-500">
                          {isAr ? item.instructionsAr : item.instructions}
                        </div>
                      </div>
                      <span className="text-xs font-bold px-3 py-1 rounded-full bg-zinc-100 text-zinc-800 shrink-0 self-start sm:self-center">
                        {item.product.localPriceEgp ?? item.product.priceEgp} EGP
                      </span>
                    </div>
                  ))}
                </div>

                <div className="flex justify-end">
                  <button
                    onClick={nextStep}
                    className="px-6 py-3 rounded-xl bg-[image:var(--gradient-brand)] font-bold text-zinc-900 text-sm cursor-pointer"
                  >
                    {isAr ? 'متابعة للتأكيد ←' : 'Continue to Confirm →'}
                  </button>
                </div>
              </motion.div>
            )}

            {/* STEP 8: CONFIRMATION */}
            {step === 8 && routineResult && (
              <motion.div key="step8" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-center space-y-6 py-6">
                <GradientAvatar size="md" isSpeaking={isSpeaking} isLoading={isLoading} />
                <h2 className="text-3xl font-bold text-zinc-900">
                  {isAr ? 'هل نعتمد هذا الروتين؟' : 'Confirm Your Routine?'}
                </h2>
                <p className="text-sm text-zinc-500 max-w-md mx-auto">
                  {isAr
                    ? 'الخطوة الأخيرة: أدخل رقم موبايلك لحفظ الروتين ومزامنته مع الصيدلية وموبايلك.'
                    : 'Final step: Enter your mobile number to save your routine and sync it with this pharmacy.'}
                </p>

                <div className="flex flex-wrap justify-center gap-3 pt-2">
                  <button
                    onClick={nextStep}
                    className="px-7 py-3.5 rounded-2xl bg-[image:var(--gradient-brand)] font-bold text-zinc-900 text-sm inline-flex items-center gap-2 shadow-md cursor-pointer"
                  >
                    <Phone className="w-4 h-4" />
                    <span>{isAr ? 'اعتماد الروتين وحفظه برقم الموبايل' : 'Confirm & Save with Mobile'}</span>
                  </button>
                  {!pharmacyMode && (
                    <button
                      onClick={handleAddRoutineToCart}
                      className="px-6 py-3.5 rounded-2xl bg-zinc-900 text-white font-semibold text-sm inline-flex items-center gap-2 cursor-pointer"
                    >
                      <ShoppingBag className="w-4 h-4" />
                      <span>{isAr ? 'إضافة الكل للسلة' : 'Add All to Bag'}</span>
                    </button>
                  )}
                  <button
                    onClick={() => setStep(1)}
                    className="px-5 py-3.5 rounded-2xl border border-zinc-200 text-zinc-700 font-medium text-sm cursor-pointer"
                  >
                    {isAr ? 'تعديل الإجابات' : 'Need some changes?'}
                  </button>
                </div>
              </motion.div>
            )}

            {/* STEP 9: FINAL STAGE — MOBILE PHONE LOGIN + PHARMACY QR SYNC */}
            {step === 9 && (
              <motion.div key="step9" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="w-full space-y-6">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                  <div className="lg:col-span-7 rounded-3xl border border-zinc-200 bg-white p-6 md:p-7 space-y-5 shadow-xs">
                    <div className="space-y-1">
                      <span className="text-xs font-semibold text-purple-600">
                        {isAr ? 'الخطوة الأخيرة · الدخول والحفظ برقم الموبايل' : 'Final Step · Mobile Login & Pharmacy Sync'}
                      </span>
                      <h3 className="text-2xl font-bold text-zinc-900">
                        {isAr ? 'احفظ روتينك وزامنه مع الصيدلية برقم موبايلك' : 'Save & Sync with Your Mobile Number'}
                      </h3>
                      <p className="text-xs sm:text-sm text-zinc-500">
                        {isAr
                          ? 'سيتم ربط الروتين برقم موبايلك فوراً ليظهر لدى الصيدلي وتستطيع فتحه على هاتفك في أي وقت.'
                          : 'Links your routine to your mobile number and sends it directly to the pharmacist counter.'}
                      </p>
                    </div>

                    {syncedInfo ? (
                      <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-5 space-y-3">
                        <div className="flex items-center gap-2 text-emerald-900 font-semibold text-sm">
                          <Check className="w-5 h-5 text-emerald-600" />
                          <span>
                            {isAr
                              ? `تم الدخول والمزامنة بنجاح: ${syncedInfo.userName} (${syncedInfo.phone})`
                              : `Synced: ${syncedInfo.userName} (${syncedInfo.phone})`}
                          </span>
                        </div>
                        {syncedInfo.pharmacyName && (
                          <p className="text-xs text-emerald-800">
                            {isAr
                              ? `روتينك جاهز الآن على شاشة: ${syncedInfo.pharmacyName}`
                              : `Routine sent to counter: ${syncedInfo.pharmacyName}`}
                          </p>
                        )}
                        {onFinishSession && (
                          <button
                            onClick={onFinishSession}
                            className="mt-2 px-5 py-2.5 rounded-xl bg-zinc-900 text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>{isAr ? 'إنهاء الجلسة واستقبال عميل جديد' : 'Finish & Next Customer'}</span>
                          </button>
                        )}
                      </div>
                    ) : (
                      <form onSubmit={handlePhoneLoginAndSync} className="space-y-4">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-xs font-medium text-zinc-600 mb-1">
                              {isAr ? 'رقم الموبايل' : 'Mobile Number'}
                            </label>
                            <input
                              type="tel"
                              required
                              dir="ltr"
                              value={phoneInput}
                              onChange={(e) => {
                                setPhoneInput(e.target.value);
                                setOtpSent(false);
                                setOtpInput('');
                              }}
                              placeholder="010 1234 5678"
                              className="w-full px-4 py-3 rounded-xl border border-zinc-300 text-sm"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-medium text-zinc-600 mb-1">
                              {isAr ? 'الاسم (اختياري)' : 'Name (optional)'}
                            </label>
                            <input
                              type="text"
                              value={customerNameInput}
                              onChange={(e) => setCustomerNameInput(e.target.value)}
                              placeholder={isAr ? 'مثال: سارة' : 'e.g. Sara'}
                              className="w-full px-4 py-3 rounded-xl border border-zinc-300 text-sm"
                            />
                          </div>
                        </div>

                        {otpSent && (
                          <div>
                            <label className="block text-xs font-medium text-zinc-600 mb-1">
                              {isAr ? 'كود التحقق (OTP)' : 'Verification Code (OTP)'}
                            </label>
                            <input
                              type="text"
                              required
                              dir="ltr"
                              maxLength={6}
                              value={otpInput}
                              onChange={(e) => setOtpInput(e.target.value)}
                              placeholder="6-digit OTP"
                              className="w-full px-4 py-3 rounded-xl border border-fuchsia-300 bg-fuchsia-50/40 text-sm font-mono tracking-widest"
                            />
                            {devOtpHint && (
                              <p className="text-[11px] text-fuchsia-700 mt-1 font-mono">
                                {isAr ? `كود التجربة (Simulation): ${devOtpHint}` : `Demo OTP: ${devOtpHint}`}
                              </p>
                            )}
                          </div>
                        )}

                        {!pharmacyId && (
                          <div>
                            <label className="block text-xs font-medium text-zinc-600 mb-1">
                              {isAr ? 'كود الصيدلية للمزامنة (اختياري)' : 'Pharmacy Booth Code (optional)'}
                            </label>
                            <input
                              type="text"
                              dir="ltr"
                              value={boothCodeInput}
                              onChange={(e) => setBoothCodeInput(e.target.value)}
                              placeholder="EVA-BOOTH-..."
                              className="w-full px-4 py-2.5 rounded-xl border border-zinc-300 text-xs font-mono uppercase"
                            />
                          </div>
                        )}

                        <button
                          disabled={phoneSyncing}
                          type="submit"
                          className="w-full py-3.5 px-6 rounded-2xl bg-[image:var(--gradient-brand)] font-bold text-zinc-900 text-sm flex items-center justify-center gap-2 shadow-md cursor-pointer disabled:opacity-60"
                        >
                          <Phone className="w-4 h-4" />
                          <span>
                            {phoneSyncing
                              ? isAr
                                ? 'جارٍ التحقق والمزامنة...'
                                : 'Verifying...'
                              : !otpSent
                              ? isAr
                                ? 'إرسال كود التحقق (OTP) على الموبايل'
                                : 'Send Mobile OTP Code'
                              : isAr
                              ? 'تأكيد الكود ومزامنة الروتين'
                              : 'Verify OTP & Sync Routine'}
                          </span>
                        </button>
                      </form>
                    )}

                    {/* Quick Rating */}
                    <div className="pt-4 border-t border-zinc-100 flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-1">
                        {[1, 2, 3, 4, 5].map((n) => (
                          <button key={n} type="button" onClick={() => setFeedbackRating(n)} className="p-0.5 cursor-pointer">
                            <Star
                              className={`w-5 h-5 ${
                                n <= feedbackRating ? 'fill-amber-400 text-amber-400' : 'text-zinc-200'
                              }`}
                            />
                          </button>
                        ))}
                      </div>
                      {!feedbackSent && (
                        <div className="flex gap-2 flex-1 max-w-xs">
                          <input
                            value={feedbackComment}
                            onChange={(e) => setFeedbackComment(e.target.value)}
                            placeholder={isAr ? 'رأيك باختصار...' : 'Quick feedback...'}
                            className="flex-1 px-3 py-1.5 rounded-xl border border-zinc-200 text-xs"
                          />
                          <button
                            type="button"
                            onClick={handleSendFeedback}
                            className="px-3.5 py-1.5 rounded-xl bg-zinc-900 text-white text-xs font-medium cursor-pointer"
                          >
                            {isAr ? 'إرسال' : 'Send'}
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Mobile & Pharmacy QR Sync Card */}
                  <div className="lg:col-span-5 flex flex-col items-center text-center p-6 rounded-3xl border border-zinc-200 bg-zinc-50/70 space-y-3">
                    <div className="p-4 bg-white rounded-2xl border border-zinc-200 shadow-xs">
                      <QRCodeSVG value={purchaseQrToken || 'EVA-SYNC'} size={168} />
                    </div>
                    <div className="font-mono text-sm font-bold text-purple-900 bg-purple-100 px-3.5 py-1 rounded-lg">
                      {purchaseQrToken || 'EVA-SYNC'}
                    </div>
                    <p className="text-xs text-zinc-500 max-w-xs leading-relaxed">
                      {isAr
                        ? 'امسح الكود بكاميرا موبايلك لفتح الروتين على هاتفك، أو اعرضه للصيدلي لاستلام المنتجات.'
                        : 'Scan with your phone to keep your routine handy, or show the pharmacist at checkout.'}
                    </p>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
