import { motion } from 'framer-motion';
import { User, UserRound } from 'lucide-react';
import { GradientAvatar } from '@/components/skincare/GradientAvatar';
import { useEffect, useRef } from 'react';
import { useLiveApi } from '@/hooks/use-live-api';
import { useApp } from '@/context/AppContext';

interface GenderSelectionProps {
  onSelect?: (gender: 'male' | 'female') => void;
  onNext?: () => void;
}

export default function GenderSelection({ onSelect, onNext }: GenderSelectionProps) {
  const { isConnected, isSpeaking, isLoading, connect, disconnect, sendMessage } = useLiveApi();
  const { lang } = useApp();
  const isAr = lang === 'ar';

  useEffect(() => {
    if (!isConnected) {
      void connect('female', lang);
    }
  }, [isConnected, connect, lang]);

  const hasAsked = useRef(false);

  useEffect(() => {
    if (isConnected && !hasAsked.current) {
      hasAsked.current = true;
      const timer = setTimeout(() => {
        if (isAr) {
          sendMessage(
            'اسألي بلطف وهدوء: تحب نكمّل كلامنا بصيغة سيدة ولا رجل؟',
            'تحب نكمّل كلامنا بصيغة سيدة ولا رجل؟'
          );
        } else {
          sendMessage(
            'Ask warmly: Should I address you as a woman or a man?',
            'Would you like me to address you as a woman or a man?'
          );
        }
      }, 350);
      return () => clearTimeout(timer);
    }
  }, [isConnected, sendMessage, isAr]);

  const handleChoice = (gender: 'male' | 'female') => {
    sessionStorage.setItem('wizard_gender', gender);
    disconnect();
    onSelect?.(gender);
    onNext?.();
  };

  return (
    <div
      dir={isAr ? 'rtl' : 'ltr'}
      className="min-h-screen bg-white flex flex-col items-center justify-center p-6"
    >
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-xl flex flex-col items-center text-center space-y-10"
      >
        <GradientAvatar size="md" isSpeaking={isSpeaking} isLoading={isLoading} />

        <div className="space-y-2">
          <h2 className="text-3xl md:text-4xl font-bold text-zinc-900">
            {isAr ? 'حابب نكلمك بأي صيغة؟' : 'Select Your Profile'}
          </h2>
          <p className="text-zinc-500 text-sm md:text-base">
            {isAr
              ? 'عشان جوليا تتكلم معاك براحتك وتظبطلك الروتين صح'
              : 'Helps Julia personalize your voice consultation'}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 w-full max-w-md">
          <motion.button
            whileHover={{ scale: 1.03 }}
            whileTap={{ scale: 0.97 }}
            onClick={() => handleChoice('female')}
            className="h-28 rounded-2xl bg-white border-2 border-zinc-200 hover:border-purple-400 shadow-sm flex flex-col items-center justify-center gap-2 cursor-pointer transition"
          >
            <UserRound className="w-6 h-6 text-purple-600" />
            <span className="font-semibold text-zinc-900 text-lg">{isAr ? 'امرأة' : 'Woman'}</span>
          </motion.button>

          <motion.button
            whileHover={{ scale: 1.03 }}
            whileTap={{ scale: 0.97 }}
            onClick={() => handleChoice('male')}
            className="h-28 rounded-2xl bg-white border-2 border-zinc-200 hover:border-purple-400 shadow-sm flex flex-col items-center justify-center gap-2 cursor-pointer transition"
          >
            <User className="w-6 h-6 text-purple-600" />
            <span className="font-semibold text-zinc-900 text-lg">{isAr ? 'رجل' : 'Man'}</span>
          </motion.button>
        </div>
      </motion.div>
    </div>
  );
}
