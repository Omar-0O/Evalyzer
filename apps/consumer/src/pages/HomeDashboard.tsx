import { useEffect, useState } from 'react';
import { useLocation } from 'wouter';
import { motion } from 'framer-motion';
import { Sun, Droplets, Store, ShoppingBag, ArrowLeft, ArrowRight, BookOpen, Check, MessageCircle } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { apiFetch } from '@/lib/api';
import { GradientAvatar } from '@/components/skincare/GradientAvatar';

export default function HomeDashboard() {
  const [, setLocation] = useLocation();
  const { user, lang, latestRoutine, addToCart } = useApp();
  const isAr = lang === 'ar';

  const [weather, setWeather] = useState<any>(null);
  const [articles, setArticles] = useState<any[]>([]);
  const [featured, setFeatured] = useState<any[]>([]);
  const [pharmacies, setPharmacies] = useState<any[]>([]);

  useEffect(() => {
    void apiFetch(`/catalog/weather?region=${user?.region || 'CAIRO'}`).then(setWeather).catch(() => {});
    void apiFetch('/catalog/articles').then(setArticles).catch(() => {});
    void apiFetch('/catalog/products').then((list) => setFeatured(list.slice(0, 4))).catch(() => {});
    void apiFetch('/catalog/pharmacies').then(setPharmacies).catch(() => {});
  }, [user?.region]);

  return (
    <div className="max-w-6xl mx-auto px-5 py-8 space-y-10">
      {/* Editorial Frosted Hero */}
      <motion.section
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="rounded-[2rem] glass-surface p-7 md:p-11 relative overflow-hidden"
      >
        <div
          className="absolute -top-24 -end-20 w-80 h-80 rounded-full opacity-45 blur-3xl pointer-events-none"
          style={{ background: 'radial-gradient(circle, rgba(226,189,176,0.55) 0%, transparent 72%)' }}
        />
        <div className="relative z-10 flex flex-col md:flex-row items-center justify-between gap-8">
          <div className="space-y-4 max-w-xl">
            <h1 className="font-display text-3xl md:text-5xl font-bold leading-snug text-[#181715]">
              {user
                ? isAr
                  ? `أهلاً بيك يا ${user.name.split(' ')[0]}، أخبار بشرتك إيه النهارده؟`
                  : `Welcome back, ${user.name.split(' ')[0]}`
                : isAr
                ? 'روتين يومي بسيط متفصل على طبيعة بشرتك وشعرك'
                : 'Personal skin & hair care, shaped around your routine'}
            </h1>
            <p className="text-[#5A554E] text-base leading-relaxed">
              {isAr
                ? 'اتكلمي مع جوليا بصوتك أو اختاري احتياجاتك بهدوء، وهنرشحلك أنسب تركيبات إيفا لطبيعة بشرتك ولطقس مدينتك مع استبعاد أي مكونات بتتحسسي منها.'
                : 'Talk with Julia or select your daily preferences for a climate-aware, allergen-checked Eva routine.'}
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <button
                onClick={() => setLocation('/consult')}
                className="px-6 py-3.5 rounded-full editorial-btn font-medium text-sm flex items-center gap-2 cursor-pointer"
              >
                <MessageCircle className="w-4 h-4 text-[#C9A97E]" />
                <span>{isAr ? 'ابدأ الاستشارة مع جوليا' : 'Start consultation'}</span>
              </button>
              <button
                onClick={() => setLocation('/kiosk')}
                className="px-5 py-3.5 rounded-full glass-pill hover:bg-white/95 text-[#2E2B27] font-medium text-sm flex items-center gap-2 transition-colors cursor-pointer"
              >
                <Store className="w-4 h-4 text-[#6B2D45]" />
                <span>{isAr ? 'أكشاك ومزامنة الصيدليات' : 'Pharmacy kiosks & sync'}</span>
              </button>
            </div>
          </div>

          <div className="shrink-0 flex flex-col items-center">
            <GradientAvatar className="w-36 h-36 md:w-44 md:h-44" />
          </div>
        </div>
      </motion.section>

      {/* Live OpenWeather Climate Care Strip */}
      {weather && (
        <section className="rounded-3xl glass-surface p-5 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-[#F4EAD9]/90 border border-[#E5D3B8] flex items-center justify-center text-[#966C36] shrink-0">
              <Sun className="w-6 h-6" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#66615B]">
                <span className="font-semibold text-[#181715]">{weather.city}</span>
                <span>·</span>
                <span className="tabular-nums">{weather.tempC}°C</span>
                <span>·</span>
                <span className="inline-flex items-center gap-1 tabular-nums">
                  <Droplets className="w-3.5 h-3.5 text-sky-600" /> {weather.humidity}%
                </span>
                <span>·</span>
                <span className="font-semibold text-[#6B2D45] tabular-nums">UV {weather.uvIndex}</span>
                {weather.mode === 'LIVE' && (
                  <span className="px-2 py-0.5 rounded-full bg-emerald-50/90 text-emerald-800 border border-emerald-200/70 text-[10px] font-semibold">
                    OpenWeather Live
                  </span>
                )}
              </div>
              <p className="text-sm text-[#2D2A26] mt-1 leading-relaxed">
                {isAr ? weather.advisoryAr : weather.advisoryEn}
              </p>
            </div>
          </div>
          <button
            onClick={() => setLocation('/shop')}
            className="text-xs font-semibold text-[#6B2D45] hover:underline flex items-center gap-1.5 shrink-0 cursor-pointer"
          >
            <span>{isAr ? 'منتجات الحماية والترطيب' : 'Sun & moisture care'}</span>
            {isAr ? <ArrowLeft className="w-4 h-4" /> : <ArrowRight className="w-4 h-4" />}
          </button>
        </section>
      )}

      {/* Dedicated Pharmacy Kiosk Branch Links */}
      {pharmacies.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl font-bold text-[#181715]">
              {isAr ? 'روابط أكشاك الصيدليات المعتمدة' : 'Connected Pharmacy Kiosks'}
            </h2>
            <button
              onClick={() => setLocation('/kiosk')}
              className="text-xs font-semibold text-[#6B2D45] hover:underline cursor-pointer"
            >
              {isAr ? 'عرض كل الفروع' : 'All branches'}
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {pharmacies.map((ph) => (
              <button
                key={ph.id}
                onClick={() => setLocation(`/kiosk/${ph.code}`)}
                className="p-4 rounded-2xl glass-surface hover:bg-white/90 text-start space-y-1.5 transition-all cursor-pointer"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-[#181715]">{ph.name}</span>
                  <span className="px-2.5 py-0.5 rounded-full bg-[#EFECE6] text-[#55504A] font-mono text-[11px]">
                    {ph.code}
                  </span>
                </div>
                <p className="text-xs text-[#66615B]">{ph.address}</p>
                <div className="text-[11px] font-mono text-[#6B2D45] pt-0.5">/kiosk/{ph.code}</div>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Saved / Recent Routine */}
      {latestRoutine && (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-2xl font-bold text-[#181715]">
              {isAr ? 'روتينك الحالي' : 'Your current routine'}
            </h2>
            <button
              onClick={() => setLocation('/consult')}
              className="text-sm font-semibold text-[#6B2D45] hover:underline cursor-pointer"
            >
              {isAr ? 'تعديل اختياراتي' : 'Update routine'}
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {latestRoutine.allRecommendedProducts.slice(0, 3).map((prod) => (
              <div key={prod.id} className="rounded-3xl glass-surface p-5 flex flex-col justify-between gap-3">
                <div className="flex gap-3.5">
                  <img
                    src={prod.imageUrl}
                    alt={prod.name}
                    className="w-16 h-16 rounded-2xl object-contain studio-frame border border-white/80 p-1.5"
                  />
                  <div>
                    <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-[#F3E8EE] text-[#6B2D45] font-semibold">
                      {prod.subCategory}
                    </span>
                    <h3 className="font-medium text-sm text-[#181715] mt-1.5 line-clamp-2">
                      {isAr ? prod.nameAr : prod.name}
                    </h3>
                  </div>
                </div>
                <p className="text-xs text-[#4D4842] bg-white/70 border border-white/80 p-3 rounded-2xl flex items-start gap-2 leading-relaxed">
                  <Check className="w-4 h-4 text-[#2F6B55] shrink-0 mt-0.5" />
                  <span>{isAr ? prod.reasonAr : prod.reason}</span>
                </p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Selected Eva Products */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-2xl font-bold text-[#181715]">
            {isAr ? 'تركيبات مختارة لبشرتك وشعرك' : 'Curated Eva Formulations'}
          </h2>
          <button
            onClick={() => setLocation('/shop')}
            className="text-sm font-semibold text-[#6B2D45] hover:underline cursor-pointer"
          >
            {isAr ? 'كل المنتجات' : 'All products'}
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {featured.map((prod) => (
            <div
              key={prod.id}
              onClick={() => setLocation(`/product/${prod.id}`)}
              className="rounded-3xl glass-surface overflow-hidden flex flex-col justify-between transition-all duration-300 hover:-translate-y-0.5 hover:bg-white/85 cursor-pointer"
            >
              <div>
                <div className="h-44 studio-frame relative overflow-hidden flex items-center justify-center p-3">
                  <img src={prod.imageUrl} alt={prod.name} className="w-full h-full object-contain" />
                </div>
                <div className="p-4 space-y-1.5">
                  <h3 className="font-semibold text-sm text-[#181715] line-clamp-2">
                    {isAr ? prod.nameAr : prod.name}
                  </h3>
                  <p className="text-xs text-[#66615B] line-clamp-2 leading-relaxed">
                    {isAr ? prod.descriptionAr : prod.description}
                  </p>
                </div>
              </div>
              <div className="p-4 pt-0 flex items-center justify-between">
                <span className="font-bold text-[#181715] text-sm tabular-nums">{prod.priceEgp} EGP</span>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    addToCart({
                      productId: prod.id,
                      name: prod.name,
                      nameAr: prod.nameAr,
                      priceEgp: prod.priceEgp,
                      imageUrl: prod.imageUrl,
                    });
                  }}
                  className="px-3.5 py-2 rounded-full editorial-btn text-xs font-medium flex items-center gap-1.5 cursor-pointer"
                >
                  <ShoppingBag className="w-3.5 h-3.5" />
                  <span>{isAr ? 'أضف للسلة' : 'Add'}</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Articles */}
      {articles.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-[#6B2D45]" />
            <h2 className="font-display text-2xl font-bold text-[#181715]">
              {isAr ? 'قراءات للعناية اليومية' : 'Daily Care Notes'}
            </h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {articles.map((art) => (
              <article key={art.id} className="rounded-3xl glass-surface p-5 space-y-2.5">
                <span className="text-[11px] px-3 py-1 rounded-full bg-[#EFECE6] text-[#4D4842] font-semibold">
                  {art.category === 'HAIRCARE' ? (isAr ? 'الشعر' : 'Haircare') : isAr ? 'البشرة' : 'Skincare'}
                </span>
                <h3 className="font-display font-bold text-lg text-[#181715] pt-1">
                  {isAr ? art.titleAr : art.title}
                </h3>
                <p className="text-xs text-[#66615B] leading-relaxed">
                  {isAr ? art.summaryAr : art.summary}
                </p>
              </article>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
