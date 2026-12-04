import React from 'react';
import { useLocation } from 'wouter';
import { Home, MessageCircle, ShoppingBag, Store, User, Globe, Shield } from 'lucide-react';
import { useApp } from '@/context/AppContext';

export function AppShell({ children }: { children: React.ReactNode }) {
  const [location, setLocation] = useLocation();
  const { lang, setLang, cart, user } = useApp();
  const isAr = lang === 'ar';
  const cartCount = cart.reduce((acc, c) => acc + c.quantity, 0);

  const navItems = [
    { path: '/', labelEn: 'Home', labelAr: 'الرئيسية', icon: Home },
    { path: '/consult', labelEn: 'Consult Julia', labelAr: 'اسألي جوليا', icon: MessageCircle },
    { path: '/shop', labelEn: 'Formulations', labelAr: 'المنتجات', icon: ShoppingBag, badge: cartCount },
    { path: '/kiosk', labelEn: 'Pharmacies', labelAr: 'الصيدليات', icon: Store },
    { path: '/profile', labelEn: 'Account', labelAr: 'حسابي', icon: User },
  ];

  return (
    <div dir={isAr ? 'rtl' : 'ltr'} className="min-h-screen flex flex-col editorial-canvas text-[#181715] relative">
      {/* Subtle Ambient Soft Depth Layer */}
      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
        <div
          className="absolute -top-40 right-[12%] w-[32rem] h-[32rem] rounded-full blur-3xl opacity-45"
          style={{ background: 'radial-gradient(circle, rgba(226,189,176,0.55) 0%, transparent 70%)' }}
        />
        <div
          className="absolute top-[38%] -left-24 w-[28rem] h-[28rem] rounded-full blur-3xl opacity-40"
          style={{ background: 'radial-gradient(circle, rgba(203,220,213,0.55) 0%, transparent 70%)' }}
        />
      </div>

      {/* Frosted Glass Header */}
      <header className="sticky top-0 z-40 glass-bar border-b">
        <div className="max-w-6xl mx-auto px-5 h-16 flex items-center justify-between gap-3">
          <button
            onClick={() => setLocation('/')}
            className="flex items-center gap-2.5 text-start cursor-pointer"
          >
            <img src="/ai-sphere.png" alt="Evalyzer" className="w-8 h-8 object-contain" />
            <div>
              <div className="font-display text-base font-bold text-[#181715] leading-tight tracking-tight">
                Evalyzer
              </div>
              <div className="text-[11px] text-[#66615B]">
                {isAr ? 'عناية شخصية من إيفا' : 'Personal Care · Eva'}
              </div>
            </div>
          </button>

          {/* Desktop Navigation */}
          <nav className="hidden md:flex items-center gap-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = location === item.path;
              return (
                <button
                  key={item.path}
                  onClick={() => setLocation(item.path)}
                  className={`relative px-4 py-2 rounded-full text-xs font-semibold transition-all flex items-center gap-2 cursor-pointer ${
                    active
                      ? 'bg-[#181715] text-[#FAF8F4] shadow-xs'
                      : 'text-[#55504A] hover:bg-white/70 hover:text-[#181715]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{isAr ? item.labelAr : item.labelEn}</span>
                  {item.badge ? (
                    <span className="px-1.5 py-0.5 text-[10px] rounded-full bg-[#6B2D45] text-white font-semibold tabular-nums">
                      {item.badge}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </nav>

          {/* Right Controls */}
          <div className="flex items-center gap-2">
            <button
              onClick={() => setLang(isAr ? 'en' : 'ar')}
              className="px-3.5 py-2 rounded-full glass-pill hover:bg-white/90 text-xs font-medium flex items-center gap-1.5 text-[#3F3B36] transition-colors cursor-pointer"
            >
              <Globe className="w-3.5 h-3.5 text-[#6B2D45]" />
              <span>{isAr ? 'English' : 'العربية'}</span>
            </button>
            <button
              onClick={() => setLocation('/auth')}
              className="hidden sm:flex items-center gap-2 px-4 py-2 rounded-full editorial-btn text-xs font-medium cursor-pointer"
            >
              {user && user.role !== 'CONSUMER' ? (
                <Shield className="w-3.5 h-3.5 text-[#C9A97E]" />
              ) : (
                <User className="w-3.5 h-3.5" />
              )}
              <span className="max-w-[140px] truncate">
                {user
                  ? `${user.name.split(' ')[0]} · ${user.role}`
                  : isAr
                  ? 'دخول / حسابي'
                  : 'Sign In'}
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 pb-24 md:pb-14">{children}</main>

      {/* Mobile PWA Frosted Dock */}
      <nav className="md:hidden fixed bottom-3 inset-x-3 z-40 glass-elevated rounded-3xl px-2 py-1.5">
        <div className="grid grid-cols-5 gap-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = location === item.path;
            return (
              <button
                key={item.path}
                onClick={() => setLocation(item.path)}
                className={`relative flex flex-col items-center justify-center py-2 rounded-2xl text-[11px] transition-colors cursor-pointer ${
                  active ? 'bg-[#181715] text-[#FAF8F4] font-semibold' : 'text-[#66615B]'
                }`}
              >
                <Icon className="w-4 h-4 mb-0.5" />
                <span className="truncate max-w-full px-1">{isAr ? item.labelAr : item.labelEn}</span>
                {item.badge ? (
                  <span className="absolute top-1 right-2 w-4 h-4 rounded-full bg-[#6B2D45] text-white text-[10px] font-semibold flex items-center justify-center tabular-nums">
                    {item.badge}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
