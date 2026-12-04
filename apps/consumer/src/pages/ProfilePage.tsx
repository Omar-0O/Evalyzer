import { useEffect, useMemo, useState } from 'react';
import { useLocation } from 'wouter';
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import { LogOut, Shield, TrendingUp, Package, Bookmark, KeyRound, Heart, ShoppingBag, Trash2 } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { apiFetch } from '@/lib/api';
import { toast } from 'sonner';

export default function ProfilePage() {
  const [, setLocation] = useLocation();
  const { user, lang, setLang, logout, refreshUser, addToCart } = useApp();
  const isAr = lang === 'ar';

  const [ingredients, setIngredients] = useState<any[]>([]);
  const [selectedAllergies, setSelectedAllergies] = useState<string[]>([]);
  const [routines, setRoutines] = useState<any[]>([]);
  const [wishlist, setWishlist] = useState<any[]>([]);
  const [progress, setProgress] = useState<any[]>([]);
  const [orders, setOrders] = useState<any[]>([]);

  const [weekNum, setWeekNum] = useState(4);
  const [hydrationScore, setHydrationScore] = useState(85);
  const [clarityScore, setClarityScore] = useState(82);

  useEffect(() => {
    void apiFetch('/catalog/ingredients').then(setIngredients).catch(() => {});
  }, []);

  useEffect(() => {
    if (user) {
      setSelectedAllergies(user.allergies?.map((a) => a.id) || []);
      void apiFetch('/recommendations/my-routines').then(setRoutines).catch(() => {});
      void apiFetch('/consumer/wishlist').then(setWishlist).catch(() => {});
      void apiFetch('/consumer/progress').then(setProgress).catch(() => {});
      void apiFetch('/consumer/orders/my').then(setOrders).catch(() => {});
    }
  }, [user]);

  const sortedIngredients = useMemo(() => {
    return [...ingredients].sort((a, b) => {
      const scoreA = (a.isCommonAllergen ? 2 : 0) + (a.avoidForSensitive ? 1 : 0);
      const scoreB = (b.isCommonAllergen ? 2 : 0) + (b.avoidForSensitive ? 1 : 0);
      return scoreB - scoreA;
    });
  }, [ingredients]);

  const saveAllergies = async () => {
    try {
      await apiFetch('/auth/profile', {
        method: 'PUT',
        body: JSON.stringify({ allergyIngredientIds: selectedAllergies }),
      });
      await refreshUser();
      toast.success(isAr ? 'تم حفظ تفضيلات الحساسية' : 'Saved allergy preferences');
    } catch {
      toast.error(isAr ? 'تعذر التحديث' : 'Failed to update');
    }
  };

  const removeFromWishlist = async (productId: string) => {
    try {
      await apiFetch(`/consumer/wishlist/${productId}`, { method: 'POST' });
      setWishlist((prev) => prev.filter((item) => item.id !== productId));
      toast.success(isAr ? 'تمت الإزالة من المفضلة' : 'Removed from wishlist');
    } catch {
      toast.error(isAr ? 'تعذر التحديث' : 'Failed to update wishlist');
    }
  };

  const addProgressEntry = async () => {
    try {
      const created = await apiFetch('/consumer/progress', {
        method: 'POST',
        body: JSON.stringify({
          weekNumber: weekNum,
          hydrationScore,
          clarityScore,
          comfortScore: 88,
          hairHealthScore: 84,
        }),
      });
      setProgress((prev) => [...prev, created]);
      toast.success(isAr ? 'تم تسجيل متابعة الأسبوع' : 'Progress logged');
    } catch {
      toast.error(isAr ? 'تعذر التسجيل' : 'Failed to log progress');
    }
  };

  if (!user) return null;

  return (
    <div className="max-w-5xl mx-auto px-5 py-8 space-y-8">
      {/* Frosted Profile Header */}
      <div className="rounded-3xl glass-surface p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <img src="/ai-sphere.png" alt="Evalyzer" className="w-11 h-11 object-contain" />
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="font-display text-2xl font-bold text-[#181715]">{user.name}</h1>
              <span className="px-2.5 py-0.5 rounded-full bg-[#F3E8EE] text-[#6B2D45] text-xs font-semibold">
                {user.role}
              </span>
            </div>
            <p className="text-xs text-[#66615B] mt-0.5">
              {user.phone ? `${user.phone} · ` : ''}{user.email} · {user.region}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={() => setLocation('/auth')}
            className="px-4 py-2 rounded-full glass-pill hover:bg-white text-xs font-medium flex items-center gap-1.5 cursor-pointer"
          >
            <KeyRound className="w-3.5 h-3.5 text-[#5A554E]" />
            <span>{isAr ? 'الصلاحيات وكلمة المرور' : 'Permissions & Security'}</span>
          </button>
          <button
            onClick={() => setLang(isAr ? 'en' : 'ar')}
            className="px-4 py-2 rounded-full glass-pill hover:bg-white text-xs font-medium cursor-pointer"
          >
            {isAr ? 'English' : 'العربية'}
          </button>
          <button
            onClick={logout}
            className="px-4 py-2 rounded-full editorial-btn text-xs font-medium flex items-center gap-1.5 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>{isAr ? 'تسجيل الخروج' : 'Sign out'}</span>
          </button>
        </div>
      </div>

      {/* Saved Allergies (All 16 ingredients, common allergens surfaced first) */}
      <div className="rounded-3xl glass-surface p-6 space-y-4">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2">
            <Shield className="w-5 h-5 text-[#6B2D45]" />
            <div>
              <h2 className="font-display text-xl font-bold text-[#181715]">
                {isAr ? 'المكونات المستبعدة دائماً' : 'Ingredients to Avoid'}
              </h2>
              <p className="text-xs text-[#66615B]">
                {isAr
                  ? 'يتم استبعاد أي منتج يحتوي على هذه المكونات تلقائياً في الاستشارات'
                  : 'Products containing these ingredients are strictly excluded from your routines'}
              </p>
            </div>
          </div>
          <button
            onClick={saveAllergies}
            className="px-5 py-2 rounded-full editorial-btn text-xs font-medium cursor-pointer"
          >
            {isAr ? 'حفظ التفضيلات' : 'Save'}
          </button>
        </div>
        <div className="flex flex-wrap gap-2">
          {sortedIngredients.map((ing) => {
            const active = selectedAllergies.includes(ing.id);
            return (
              <button
                key={ing.id}
                onClick={() =>
                  setSelectedAllergies((prev) =>
                    prev.includes(ing.id) ? prev.filter((x) => x !== ing.id) : [...prev, ing.id]
                  )
                }
                className={`px-3.5 py-2 rounded-full border text-xs font-medium cursor-pointer transition-colors inline-flex items-center gap-1.5 ${
                  active
                    ? 'border-rose-600 bg-rose-600 text-white'
                    : ing.isCommonAllergen
                    ? 'border-amber-200 bg-amber-50/75 text-[#3F3B36] hover:bg-amber-100/75'
                    : 'border-white/80 bg-white/65 text-[#3F3B36] hover:bg-white'
                }`}
              >
                {ing.isCommonAllergen && !active && (
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                )}
                <span>{isAr ? ing.nameAr : ing.name}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Saved Wishlist Section (SRS §1.2) */}
      <div className="rounded-3xl glass-surface p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Heart className="w-5 h-5 text-[#6B2D45]" />
            <h2 className="font-display text-xl font-bold text-[#181715]">
              {isAr ? 'المفضلة المحفوظة' : 'Saved Wishlist'} ({wishlist.length})
            </h2>
          </div>
          <button
            onClick={() => setLocation('/shop')}
            className="text-xs font-semibold text-[#6B2D45] hover:underline cursor-pointer"
          >
            {isAr ? 'تصفح المنتجات' : 'Browse formulations'}
          </button>
        </div>

        {wishlist.length === 0 ? (
          <p className="text-xs text-[#66615B] py-4">
            {isAr
              ? 'قائمة المفضلة فارغة حالياً. اضغط على أيقونة القلب بجانب أي منتج لحفظه هنا.'
              : 'Your wishlist is empty. Tap the heart icon on any product to save it here.'}
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {wishlist.map((prod) => (
              <div
                key={prod.id}
                className="rounded-2xl bg-white/75 border border-white/90 p-4 flex flex-col justify-between gap-3"
              >
                <div
                  onClick={() => setLocation(`/product/${prod.id}`)}
                  className="flex gap-3 items-center cursor-pointer"
                >
                  <img
                    src={prod.imageUrl}
                    alt={prod.name}
                    className="w-16 h-16 rounded-xl object-contain studio-frame p-1.5 shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="text-[11px] font-semibold text-[#6B2D45]">{prod.subCategory}</div>
                    <div className="text-sm font-semibold text-[#181715] line-clamp-2">
                      {isAr ? prod.nameAr : prod.name}
                    </div>
                    <div className="text-xs font-bold text-[#181715] mt-0.5 tabular-nums">
                      {prod.priceEgp} EGP
                    </div>
                  </div>
                </div>
                <div className="flex items-center justify-between gap-2 pt-2 border-t border-black/5">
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
                    className="flex-1 py-2 px-3 rounded-full editorial-btn text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <ShoppingBag className="w-3.5 h-3.5" />
                    <span>{isAr ? 'أضف للسلة' : 'Add to bag'}</span>
                  </button>
                  <button
                    onClick={() => removeFromWishlist(prod.id)}
                    aria-label="Remove from wishlist"
                    className="p-2 rounded-full bg-rose-50 hover:bg-rose-100 text-rose-600 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Progress Chart */}
      <div className="rounded-3xl glass-surface p-6 space-y-5">
        <div className="flex items-center gap-2">
          <TrendingUp className="w-5 h-5 text-[#2F6B55]" />
          <h2 className="font-display text-xl font-bold text-[#181715]">
            {isAr ? 'متابعة تحسن بشرتك وشعرك' : 'Weekly Comfort & Clarity Tracker'}
          </h2>
        </div>

        {progress.length > 0 && (
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={progress.map((p) => ({ name: `W${p.weekNumber}`, Hydration: p.hydrationScore, Clarity: p.clarityScore }))}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E4E1DA" />
                <XAxis dataKey="name" stroke="#66615B" />
                <YAxis domain={[40, 100]} stroke="#66615B" />
                <Tooltip />
                <Line type="monotone" dataKey="Hydration" stroke="#6B2D45" strokeWidth={3} />
                <Line type="monotone" dataKey="Clarity" stroke="#2F6B55" strokeWidth={2.5} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 pt-2 items-end">
          <div>
            <label className="text-xs text-[#66615B]">{isAr ? 'رقم الأسبوع' : 'Week'}</label>
            <input
              type="number"
              min={1}
              max={52}
              value={weekNum}
              onChange={(e) => setWeekNum(Number(e.target.value))}
              className="w-full px-3.5 py-2.5 rounded-2xl border border-black/10 bg-white/80 text-sm"
            />
          </div>
          <div>
            <label className="text-xs text-[#66615B]">{isAr ? 'الترطيب' : 'Hydration'}</label>
            <input
              type="number"
              min={10}
              max={100}
              value={hydrationScore}
              onChange={(e) => setHydrationScore(Number(e.target.value))}
              className="w-full px-3.5 py-2.5 rounded-2xl border border-black/10 bg-white/80 text-sm"
            />
          </div>
          <div>
            <label className="text-xs text-[#66615B]">{isAr ? 'النقاء' : 'Clarity'}</label>
            <input
              type="number"
              min={10}
              max={100}
              value={clarityScore}
              onChange={(e) => setClarityScore(Number(e.target.value))}
              className="w-full px-3.5 py-2.5 rounded-2xl border border-black/10 bg-white/80 text-sm"
            />
          </div>
          <button
            onClick={addProgressEntry}
            className="py-2.5 px-4 rounded-2xl editorial-btn text-xs font-medium cursor-pointer"
          >
            {isAr ? 'تسجيل الأسبوع' : 'Save check-in'}
          </button>
        </div>
      </div>

      {/* Routines & Orders */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="rounded-3xl glass-surface p-6 space-y-3">
          <div className="flex items-center gap-2">
            <Bookmark className="w-5 h-5 text-[#6B2D45]" />
            <h3 className="font-display text-lg font-bold text-[#181715]">
              {isAr ? 'الروتينات المحفوظة' : 'Saved Routines'} ({routines.length})
            </h3>
          </div>
          {routines.map((r) => (
            <div key={r.id} className="p-4 rounded-2xl bg-white/75 border border-white/90 space-y-1">
              <div className="font-medium text-sm text-[#181715]">{r.name}</div>
              <div className="text-xs text-[#66615B]">
                {r.items?.length || 0} {isAr ? 'خطوات' : 'steps'} · {new Date(r.createdAt).toLocaleDateString()}
              </div>
            </div>
          ))}
        </div>

        <div className="rounded-3xl glass-surface p-6 space-y-3">
          <div className="flex items-center gap-2">
            <Package className="w-5 h-5 text-[#6B2D45]" />
            <h3 className="font-display text-lg font-bold text-[#181715]">
              {isAr ? 'طلباتي' : 'My Orders'} ({orders.length})
            </h3>
          </div>
          {orders.map((o) => {
            const ship = o.shippingStatus || o.status || 'PENDING';
            const canCancel = ['PENDING', 'PROCESSING'].includes(ship);
            const steps = ['PENDING', 'PROCESSING', 'SHIPPED', 'DELIVERED'];
            const currentIdx = steps.indexOf(ship);
            return (
              <div key={o.id} className="p-4 rounded-2xl bg-white/75 border border-white/90 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="font-medium text-sm text-[#181715]">{o.orderNumber}</div>
                    <div className="text-xs text-[#66615B]">
                      {o.status} · {ship}
                    </div>
                    {o.discountEgp > 0 && (
                      <div className="text-[11px] text-[#2F6B55] font-medium">
                        -{o.discountEgp} EGP ({o.appliedPromoTitle})
                      </div>
                    )}
                  </div>
                  <div className="text-end space-y-1">
                    <div className="font-semibold text-sm text-[#181715] tabular-nums">{o.totalEgp} EGP</div>
                    {canCancel && (
                      <button
                        onClick={async () => {
                          try {
                            const updated = await apiFetch(`/consumer/orders/${o.id}/cancel`, {
                              method: 'POST',
                            });
                            setOrders((prev) => prev.map((x) => (x.id === o.id ? updated : x)));
                            toast.success(isAr ? 'تم إلغاء الطلب' : 'Order cancelled');
                          } catch (err: any) {
                            toast.error(err.message || 'Failed to cancel order');
                          }
                        }}
                        className="px-2.5 py-1 rounded-full border border-rose-200 bg-rose-50 text-rose-700 text-[11px] font-medium cursor-pointer"
                      >
                        {isAr ? 'إلغاء الطلب' : 'Cancel Order'}
                      </button>
                    )}
                  </div>
                </div>
                {ship !== 'CANCELLED' && (
                  <div className="grid grid-cols-4 gap-1 pt-1">
                    {steps.map((st, idx) => (
                      <div key={st} className="space-y-1">
                        <div
                          className={`h-1.5 rounded-full ${
                            currentIdx >= idx ? 'bg-[#6B2D45]' : 'bg-black/10'
                          }`}
                        />
                        <div className="text-[10px] text-[#66615B] font-mono truncate">{st}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
