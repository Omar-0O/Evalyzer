import React, { createContext, useContext, useEffect, useState } from 'react';

export type PortalLang = 'ar' | 'en';

interface PortalLangContextValue {
  lang: PortalLang;
  setLang: (lang: PortalLang) => void;
  toggleLang: () => void;
  isAr: boolean;
  dir: 'rtl' | 'ltr';
}

const PortalLangContext = createContext<PortalLangContextValue | null>(null);
const STORAGE_KEY = 'evalyzer_portal_lang';

export function PortalLangProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<PortalLang>(() => {
    if (typeof window === 'undefined') return 'ar';
    const saved = window.localStorage.getItem(STORAGE_KEY);
    return saved === 'en' ? 'en' : 'ar';
  });

  const setLang = (next: PortalLang) => {
    setLangState(next);
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(STORAGE_KEY, next);
    }
  };

  const toggleLang = () => setLang(lang === 'ar' ? 'en' : 'ar');
  const isAr = lang === 'ar';
  const dir: 'rtl' | 'ltr' = isAr ? 'rtl' : 'ltr';

  useEffect(() => {
    document.documentElement.dir = dir;
    document.documentElement.lang = lang;
  }, [dir, lang]);

  return (
    <PortalLangContext.Provider value={{ lang, setLang, toggleLang, isAr, dir }}>
      {children}
    </PortalLangContext.Provider>
  );
}

export function usePortalLang(): PortalLangContextValue {
  const ctx = useContext(PortalLangContext);
  if (!ctx) {
    throw new Error('usePortalLang must be used inside PortalLangProvider');
  }
  return ctx;
}
