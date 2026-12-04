import { Camera, HelpCircle, FileText } from 'lucide-react';
import { cn } from '@/lib/utils';

interface BottomNavProps {
  currentStep: number;
  totalSteps?: number;
  lang?: 'ar' | 'en';
}

export function BottomNav({ currentStep, lang = 'ar' }: BottomNavProps) {
  const isAr = lang === 'ar';

  let activeSection = 0;
  if (currentStep >= 1 && currentStep <= 5) activeSection = 1;
  if (currentStep >= 6) activeSection = 2;

  const sections = [
    { id: 0, label: isAr ? 'الكاميرا' : 'Face check', icon: Camera },
    { id: 1, label: isAr ? 'الأسئلة' : 'Questions', icon: HelpCircle },
    { id: 2, label: isAr ? 'روتينك' : 'Your routine', icon: FileText },
  ];

  return (
    <div className="w-full max-w-xl mx-auto">
      <div className="grid grid-cols-3 items-center gap-2">
        {sections.map((section, idx) => {
          const Icon = section.icon;
          const active = activeSection >= idx;
          return (
            <div key={section.id} className="flex flex-col items-center gap-1.5">
              <div
                className={cn(
                  'w-9 h-9 rounded-xl flex items-center justify-center transition-colors duration-300',
                  active
                    ? 'bg-zinc-900 text-white shadow-xs'
                    : 'bg-zinc-100 text-zinc-400 border border-zinc-200/80'
                )}
              >
                <Icon size={17} strokeWidth={active ? 2.1 : 1.6} />
              </div>
              <span
                className={cn(
                  'text-[11px] font-medium',
                  active ? 'text-zinc-900' : 'text-zinc-400'
                )}
              >
                {section.label}
              </span>
            </div>
          );
        })}
      </div>

      <div className="relative h-1.5 bg-zinc-100 rounded-full mt-3 overflow-hidden">
        <div
          className={cn(
            'absolute top-0 h-full bg-fuchsia-600 rounded-full transition-all duration-500 ease-out',
            isAr ? 'right-0' : 'left-0'
          )}
          style={{ width: `${((activeSection + 1) / 3) * 100}%` }}
        />
      </div>
    </div>
  );
}
