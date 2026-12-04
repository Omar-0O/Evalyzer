import { motion } from 'framer-motion';
import { MapPin, Phone, QrCode, ArrowLeft, ArrowRight, Tag } from 'lucide-react';
import { GradientAvatar } from '@/components/skincare/GradientAvatar';
import { useEffect, useRef } from 'react';
import { useLiveApi } from '@/hooks/use-live-api';
import { useApp } from '@/context/AppContext';

interface PharmacyDetails {
  id: string;
  name: string;
  code: string;
  region: string;
  address: string;
  phone: string;
  activePromotions?: Array<{ id: string; title: string; discountPct: number }>;
}

interface WelcomePageProps {
  onNext?: () => void;
  onOpenSync?: () => void;
  pharmacy?: PharmacyDetails | null;
}

export default function WelcomePage({ onNext, onOpenSync, pharmacy }: WelcomePageProps) {
  const { isConnected, isSpeaking, isLoading, connect, sendMessage } = useLiveApi();
  const { lang, setLang } = useApp();
  const isAr = lang === 'ar';

  useEffect(() => {
    if (!isConnected) {
      void connect('female', lang);
    }
  }, [isConnected, connect, lang]);

  const hasGreeted = useRef(false);

  useEffect(() => {
    if (isConnected && !hasGreeted.current) {
      hasGreeted.current = true;
      const pharmGreeting = pharmacy ? ` في ${pharmacy.name}` : '';
      const pharmGreetingEn = pharmacy ? ` at ${pharmacy.name}` : '';
      const timer = setTimeout(() => {
        if (isAr) {
          sendMessage(
            `قولي بحب وبساطة: أهلاً بيك في إيفالايزر${pharmGreeting}! انا جوليا مستشارتك الشخصية للعناية ببشرتك وشعرك وجاهزة ديماً لمساعدتك. اضغط ابدأ دلوقتي عشان نبدأ سوا!`,
            `أهلاً بيك في إيفالايزر${pharmGreeting}! انا جوليا مستشارتك الشخصية للعناية ببشرتك وشعرك وجاهزة ديماً لمساعدتك. اضغط ابدأ دلوقتي عشان نبدأ سوا!`
          );
        } else {
          sendMessage(
            `Say warmly: Welcome to Evalyzer${pharmGreetingEn}! I'm Julia, your personal skincare and haircare advisor, always ready to help. Tap Get Started whenever you're ready!`,
            `Welcome to Evalyzer${pharmGreetingEn}! I'm Julia, your personal skincare and haircare advisor, always ready to help!`
          );
        }
      }, 450);
      return () => clearTimeout(timer);
    }
  }, [isConnected, sendMessage, pharmacy, isAr]);

  return (
    <div
      dir={isAr ? 'rtl' : 'ltr'}
      className="min-h-screen editorial-canvas text-[#181715] font-sans flex flex-col items-center justify-center p-6 relative overflow-hidden"
    >
      {/* Soft Diffused Ambient Blur Behind Sphere */}
      <div
        className="pointer-events-none absolute top-1/4 left-1/2 -translate-x-1/2 w-[30rem] h-[30rem] rounded-full blur-3xl opacity-55"
        style={{ background: 'radial-gradient(circle, rgba(226,189,176,0.6) 0%, rgba(213,228,236,0.35) 60%, transparent 75%)' }}
      />

      {/* Subtle Language Switch Pill in Corner */}
      <button
        onClick={() => setLang(isAr ? 'en' : 'ar')}
        className="fixed top-5 right-5 z-20 px-4 py-2 rounded-full glass-pill hover:bg-white/95 text-xs font-medium text-[#3F3B36] cursor-pointer"
      >
        {isAr ? 'English' : 'العربية'}
      </button>

      <motion.div
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        className="relative z-10 w-full max-w-3xl flex flex-col items-center text-center space-y-8"
      >
        {/* Clean Floating Original Julia Sphere */}
        <div className="shrink-0">
          <GradientAvatar size="lg" isSpeaking={isSpeaking} isLoading={isLoading} />
        </div>

        {/* Dedicated Frosted Glass Pharmacy Identity Card */}
        {pharmacy && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="w-full max-w-xl rounded-3xl glass-surface px-5 py-4 flex flex-col items-center gap-1.5"
          >
            <div className="text-sm md:text-base font-semibold text-[#6B2D45]">
              {pharmacy.name}
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3 text-xs text-[#5A554E]">
              <span className="inline-flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-[#6B2D45]" />
                {pharmacy.address}
              </span>
              <span>·</span>
              <span dir="ltr" className="inline-flex items-center gap-1">
                <Phone className="w-3.5 h-3.5 text-[#6B2D45]" />
                {pharmacy.phone}
              </span>
            </div>
            {pharmacy.activePromotions && pharmacy.activePromotions.length > 0 && (
              <div className="inline-flex items-center gap-1.5 mt-1 px-3 py-0.5 rounded-full bg-white/85 border border-[#E5DDD2] text-[11px] font-medium text-[#6B2D45]">
                <Tag className="w-3 h-3" />
                <span>{pharmacy.activePromotions[0].title}</span>
              </div>
            )}
          </motion.div>
        )}

        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.15 }}
          className="space-y-3"
        >
          <h1 className="text-4xl md:text-6xl font-bold text-[#181715] leading-tight">
            {isAr ? (
              <>
                أهلاً بك في <span className="text-[#6B2D45]">Evalyzer</span>
              </>
            ) : (
              <>
                Welcome to <span className="text-[#6B2D45]">Evalyzer</span>
              </>
            )}
          </h1>
          <p className="text-lg md:text-xl text-[#5A554E] max-w-xl mx-auto">
            {isAr
              ? 'انا جوليا مستشارتك الشخصية للعناية ببشرتك وشعرك وجاهزة ديماً لمساعدتك.'
              : "I'm Julia, your personal skincare and haircare advisor, always ready to help."}
          </p>
        </motion.div>

        <div className="flex flex-col items-center gap-3 w-full">
          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            onClick={onNext}
            className="w-full md:w-80 h-16 rounded-full editorial-btn shadow-lg flex items-center justify-center gap-2.5 font-bold text-base cursor-pointer"
          >
            <span>{isAr ? 'ابدأ دلوقتي' : 'Get Started'}</span>
            {isAr ? <ArrowLeft className="w-4 h-4 text-[#C9A97E]" /> : <ArrowRight className="w-4 h-4 text-[#C9A97E]" />}
          </motion.button>

          {onOpenSync && (
            <button
              onClick={onOpenSync}
              className="px-5 py-2.5 rounded-full glass-pill hover:bg-white/95 text-[#3F3B36] text-xs md:text-sm font-medium inline-flex items-center gap-2 transition cursor-pointer"
            >
              <QrCode className="w-4 h-4 text-[#6B2D45]" />
              <span>
                {isAr
                  ? 'عندي روتين قبل كده — مزامنة برقم الموبايل أو الـ QR'
                  : 'Have a saved routine? Sync with mobile or QR'}
              </span>
            </button>
          )}
        </div>
      </motion.div>
    </div>
  );
}
