import { ShieldAlert, Lock } from 'lucide-react';
import { MEDICAL_DISCLAIMER } from '@evalyzer/shared';

interface MedicalDisclaimerBannerProps {
  lang?: 'ar' | 'en';
  showPrivacyNote?: boolean;
  compact?: boolean;
}

export function MedicalDisclaimerBanner({
  lang = 'ar',
  showPrivacyNote = false,
  compact = false,
}: MedicalDisclaimerBannerProps) {
  const isAr = lang === 'ar';

  return (
    <div
      role="note"
      aria-label="Educational Awareness Disclaimer"
      dir={isAr ? 'rtl' : 'ltr'}
      className={`w-full rounded-2xl border border-purple-100 bg-purple-50/50 text-zinc-700 ${
        compact ? 'px-4 py-2.5 text-xs' : 'p-4 text-xs md:text-sm'
      }`}
    >
      <div className="flex items-start gap-2.5">
        <ShieldAlert className="w-4 h-4 text-purple-600 shrink-0 mt-0.5" />
        <div className="space-y-1 leading-relaxed">
          <p>{isAr ? MEDICAL_DISCLAIMER.ar : MEDICAL_DISCLAIMER.en}</p>
          {showPrivacyNote && (
            <p className="text-[11px] text-zinc-500 flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 shrink-0" />
              <span>{isAr ? MEDICAL_DISCLAIMER.privacyAr : MEDICAL_DISCLAIMER.privacyEn}</span>
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
