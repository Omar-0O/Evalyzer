import { useEffect, useState } from 'react';
import { useLocation } from 'wouter';
import { ShoppingBag, Heart, Search, Trash2, CreditCard, CheckCircle2, X, Tag, ExternalLink } from 'lucide-react';
import { EGYPT_REGIONS } from '@evalyzer/shared';
import { useApp } from '@/context/AppContext';
import { apiFetch } from '@/lib/api';
import { toast } from 'sonner';

export default function ShopPage() {
  const [, setLocation] = useLocation();
  const { lang, user, cart, addToCart, updateCartQty, removeFromCart, clearCart, cartTotal } = useApp();
  const isAr = lang === 'ar';

  const [products, setProducts] = useState<any[]>([]);
  const [promotions, setPromotions] = useState<any[]>([]);
  const [selectedPromoId, setSelectedPromoId] = useState<string>('');
  const [category, setCategory] = useState<string>('');
  const [search, setSearch] = useState<string>('');
  const [wishlistIds, setWishlistIds] = useState<string[]>([]);
  const [showCheckout, setShowCheckout] = useState(false);

  const [shippingAddress, setShippingAddress] = useState(user?.address || 'Maadi, Cairo');
  const [customerPhone, setCustomerPhone] = useState(user?.phone || '');
  const [region, setRegion] = useState(user?.region || 'CAIRO');
  const [paymentMethod, setPaymentMethod] = useState<'CARD' | 'ONLINE_CARD'>('CARD');
  const [placingOrder, setPlacingOrder] = useState(false);
  const [completedOrder, setCompletedOrder] = useState<any | null>(null);

  useEffect(() => {
    const q = new URLSearchParams();
    if (category) q.set('category', category);
    if (search) q.set('search', search);
    void apiFetch(`/catalog/products?${q.toString()}`).then(setProducts).catch(() => {});
  }, [category, search]);

  useEffect(() => {
    void apiFetch<any[]>(`/catalog/promotions?region=${encodeURIComponent(region)}`)
      .then((list) => {
        setPromotions(list);
        if (list.length > 0 && !selectedPromoId) {
          setSelectedPromoId(list[0].id);
        }
      })
      .catch(() => {});
  }, [region]);

  useEffect(() => {
    if (user) {
      void apiFetch<any[]>('/consumer/wishlist')
        .then((items) => setWishlistIds(items.map((i) => i.id)))
        .catch(() => {});
    }
  }, [user]);

  const toggleWishlist = async (productId: string) => {
    if (!user) {
      toast.info(isAr ? 'سجّل الدخول لحفظ المنتجات في مفضلتك' : 'Sign in to save items');
      return;
    }
    try {
      const res = await apiFetch<{ wishlisted: boolean }>(`/consumer/wishlist/${productId}`, { method: 'POST' });
      setWishlistIds((prev) =>
        res.wishlisted ? [...prev, productId] : prev.filter((id) => id !== productId)
      );
    } catch {
      // Ignore
    }
  };

  const openDetails = (id: string) => {
    setLocation(`/product/${id}`);
  };

  const activePromo = promotions.find((p) => p.id === selectedPromoId) || null;
  const estimatedDiscount = activePromo
    ? Number(((cartTotal * activePromo.discountPct) / 100).toFixed(2))
    : 0;
  const estimatedNetTotal = Math.max(0, Number((cartTotal - estimatedDiscount).toFixed(2)));

  const submitCheckout = async () => {
    if (cart.length === 0) return;
    setPlacingOrder(true);
    try {
      const res = await apiFetch('/consumer/orders', {
        method: 'POST',
        body: JSON.stringify({
          items: cart.map((c) => ({ productId: c.productId, quantity: c.quantity })),
          shippingAddress,
          customerPhone,
          region,
          paymentMethod,
          promotionId: selectedPromoId || undefined,
        }),
      });
      setCompletedOrder(res);
      clearCart();
      toast.success(isAr ? 'تم تأكيد طلبك بنجاح' : 'Order confirmed');
    } catch (err: any) {
      toast.error(err.message || (isAr ? 'تعذر إتمام الطلب' : 'Failed to place order'));
    } finally {
      setPlacingOrder(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-5 py-8 space-y-8">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-[#181715]">
            {isAr ? 'تركيبات العناية بالبشرة والشعر' : 'Skincare & Haircare Formulations'}
          </h1>
          <p className="text-sm text-[#66615B] mt-1">
            {isAr
              ? 'تعرفي على المكونات الفعالة وطريقة استخدام كل منتج بشفافية تامة'
              : 'Ingredient-transparent formulations for daily skin and hair care'}
          </p>
        </div>

        <button
          onClick={() => setShowCheckout(true)}
          className="px-5 py-3 rounded-full editorial-btn text-sm font-medium flex items-center gap-2 cursor-pointer self-start tabular-nums"
        >
          <ShoppingBag className="w-4 h-4 text-[#C9A97E]" />
          <span>
            {isAr ? 'السلة' : 'Bag'} ({cart.reduce((a, c) => a + c.quantity, 0)}) · {cartTotal} EGP
          </span>
        </button>
      </div>

      {/* Frosted Filters Bar */}
      <div className="flex flex-wrap items-center gap-3 rounded-3xl glass-surface p-4">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-[#787169] absolute top-3.5 left-3.5" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={isAr ? 'ابحث باسم المنتج أو المكون...' : 'Search cleanser, hyaluronic, shampoo...'}
            className="w-full pl-10 pr-4 py-2.5 rounded-2xl border border-black/10 bg-white/80 text-sm focus:outline-none focus:border-[#181715]"
          />
        </div>
        {['', 'SKINCARE', 'HAIRCARE'].map((cat) => (
          <button
            key={cat || 'ALL'}
            onClick={() => setCategory(cat)}
            className={`px-4 py-2.5 rounded-full text-xs font-semibold cursor-pointer transition-colors ${
              category === cat
                ? 'bg-[#181715] text-[#FAF8F4]'
                : 'glass-pill text-[#3F3B36] hover:bg-white'
            }`}
          >
            {cat === ''
              ? isAr
                ? 'الكل'
                : 'All'
              : cat === 'SKINCARE'
              ? isAr
                ? 'البشرة'
                : 'Skincare'
              : isAr
              ? 'الشعر'
              : 'Haircare'}
          </button>
        ))}
      </div>

      {/* Frosted Product Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
        {products.map((prod) => {
          const liked = wishlistIds.includes(prod.id);
          return (
            <div
              key={prod.id}
              className="rounded-3xl glass-surface overflow-hidden flex flex-col justify-between transition-all duration-300 hover:-translate-y-0.5 hover:bg-white/85"
            >
              <div>
                <div className="h-52 studio-frame relative flex items-center justify-center p-4">
                  <img
                    src={prod.imageUrl}
                    alt={prod.name}
                    onClick={() => openDetails(prod.id)}
                    className="w-full h-full object-contain cursor-pointer"
                  />
                  <button
                    onClick={() => toggleWishlist(prod.id)}
                    className="absolute top-3 right-3 w-9 h-9 rounded-full glass-pill hover:bg-white flex items-center justify-center cursor-pointer"
                  >
                    <Heart className={`w-4 h-4 ${liked ? 'fill-rose-500 text-rose-500' : 'text-[#55504A]'}`} />
                  </button>
                </div>
                <div className="p-5 space-y-2">
                  <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-[#F3E8EE] text-[#6B2D45] font-semibold">
                    {prod.subCategory}
                  </span>
                  <h3
                    onClick={() => openDetails(prod.id)}
                    className="font-semibold text-[#181715] text-base hover:text-[#6B2D45] cursor-pointer pt-1"
                  >
                    {isAr ? prod.nameAr : prod.name}
                  </h3>
                  <p className="text-xs text-[#66615B] line-clamp-2 leading-relaxed">
                    {isAr ? prod.descriptionAr : prod.description}
                  </p>
                </div>
              </div>

              <div className="p-5 pt-3 flex items-center justify-between border-t border-black/5">
                <span className="font-bold text-[#181715] tabular-nums">{prod.priceEgp} EGP</span>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => openDetails(prod.id)}
                    className="px-3.5 py-2 rounded-full glass-pill hover:bg-white text-xs font-medium text-[#3F3B36] cursor-pointer"
                  >
                    {isAr ? 'التفاصيل' : 'Details'}
                  </button>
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
                    className="px-4 py-2 rounded-full editorial-btn text-xs font-medium cursor-pointer"
                  >
                    {isAr ? 'أضف للسلة' : 'Add'}
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Frosted Glass Checkout Modal */}
      {showCheckout && (
        <div className="fixed inset-0 z-50 bg-black/35 backdrop-blur-md flex items-center justify-center p-4">
          <div className="glass-elevated rounded-3xl max-w-lg w-full max-h-[90vh] overflow-y-auto p-6 md:p-7 space-y-5 relative">
            <button
              onClick={() => {
                setShowCheckout(false);
                setCompletedOrder(null);
              }}
              className="absolute top-5 right-5 w-9 h-9 rounded-full bg-black/5 hover:bg-black/10 flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            {completedOrder ? (
              <div className="py-8 text-center space-y-3">
                <CheckCircle2 className="w-12 h-12 text-[#2F6B55] mx-auto" />
                <h3 className="font-display text-2xl font-bold text-[#181715]">
                  {isAr ? 'تم استلام طلبك بنجاح' : 'Order confirmed'}
                </h3>
                <p className="text-sm text-[#66615B] tabular-nums">
                  <strong>{completedOrder.order.orderNumber}</strong> · {completedOrder.order.totalEgp} EGP
                </p>
                {completedOrder.order.discountEgp > 0 && (
                  <p className="text-xs text-[#2F6B55] font-medium">
                    {isAr
                      ? `وفرت ${completedOrder.order.discountEgp} جنيه (${completedOrder.order.appliedPromoTitle})`
                      : `Saved ${completedOrder.order.discountEgp} EGP (${completedOrder.order.appliedPromoTitle})`}
                  </p>
                )}
                {completedOrder.payment?.checkoutUrl && (
                  <a
                    href={completedOrder.payment.checkoutUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full editorial-btn text-xs font-medium"
                  >
                    <span>{isAr ? 'إكمال الدفع عبر Paymob' : 'Complete Paymob Checkout'}</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>
            ) : (
              <>
                <h3 className="font-display text-2xl font-bold text-[#181715]">
                  {isAr ? 'سلة المشتريات' : 'Your Shopping Bag'}
                </h3>

                {cart.length === 0 ? (
                  <p className="text-sm text-[#66615B] py-8 text-center">
                    {isAr ? 'السلة فارغة حالياً.' : 'Your bag is empty.'}
                  </p>
                ) : (
                  <>
                    <div className="space-y-3 max-h-56 overflow-y-auto pr-1">
                      {cart.map((item) => (
                        <div key={item.productId} className="flex items-center justify-between gap-3 border-b border-black/5 pb-3">
                          <div>
                            <div className="text-sm font-medium text-[#181715]">
                              {isAr ? item.nameAr : item.name}
                            </div>
                            <div className="text-xs text-[#66615B] tabular-nums">{item.priceEgp} EGP</div>
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              onClick={() => updateCartQty(item.productId, item.quantity - 1)}
                              className="w-7 h-7 rounded-xl bg-black/5 text-xs font-medium cursor-pointer"
                            >
                              -
                            </button>
                            <span className="text-xs font-medium w-4 text-center tabular-nums">{item.quantity}</span>
                            <button
                              onClick={() => updateCartQty(item.productId, item.quantity + 1)}
                              className="w-7 h-7 rounded-xl bg-black/5 text-xs font-medium cursor-pointer"
                            >
                              +
                            </button>
                            <button
                              onClick={() => removeFromCart(item.productId)}
                              className="text-rose-600 p-1 cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>

                    {promotions.length > 0 && (
                      <div className="rounded-2xl bg-emerald-50/75 border border-emerald-200/80 p-3 space-y-1.5">
                        <div className="text-xs font-semibold text-emerald-900 flex items-center gap-1.5">
                          <Tag className="w-3.5 h-3.5" />
                          <span>{isAr ? 'العروض والخصومات المتاحة' : 'Active Promotions'}</span>
                        </div>
                        <select
                          value={selectedPromoId}
                          onChange={(e) => setSelectedPromoId(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-emerald-200 bg-white text-xs text-zinc-800"
                        >
                          <option value="">{isAr ? 'بدون عرض' : 'No promotion'}</option>
                          {promotions.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.title} (-{p.discountPct}%)
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    <div className="space-y-3 pt-2">
                      <input
                        value={shippingAddress}
                        onChange={(e) => setShippingAddress(e.target.value)}
                        placeholder={isAr ? 'عنوان التوصيل' : 'Delivery address'}
                        className="w-full px-4 py-3 rounded-2xl border border-black/10 bg-white/80 text-sm"
                      />
                      <div className="grid grid-cols-2 gap-3">
                        <input
                          dir="ltr"
                          value={customerPhone}
                          onChange={(e) => setCustomerPhone(e.target.value)}
                          placeholder="010 1234 5678"
                          className="w-full px-4 py-3 rounded-2xl border border-black/10 bg-white/80 text-sm"
                        />
                        <select
                          value={region}
                          onChange={(e) => setRegion(e.target.value)}
                          className="w-full px-4 py-3 rounded-2xl border border-black/10 bg-white/80 text-sm"
                        >
                          {EGYPT_REGIONS.map((r) => (
                            <option key={r.code} value={r.code}>
                              {isAr ? r.nameAr : r.nameEn}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="grid grid-cols-2 gap-2.5">
                        <button
                          onClick={() => setPaymentMethod('CARD')}
                          className={`p-3 rounded-2xl border text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer ${
                            paymentMethod === 'CARD'
                              ? 'border-[#181715] bg-[#181715] text-[#FAF8F4]'
                              : 'border-black/10 bg-white/75 text-[#3F3B36]'
                          }`}
                        >
                          <CreditCard className="w-4 h-4" />
                          <span>{isAr ? 'بطاقة بنكية' : 'Bank card'}</span>
                        </button>
                        <button
                          onClick={() => setPaymentMethod('ONLINE_CARD')}
                          className={`p-3 rounded-2xl border text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer ${
                            paymentMethod === 'ONLINE_CARD'
                              ? 'border-[#181715] bg-[#181715] text-[#FAF8F4]'
                              : 'border-black/10 bg-white/75 text-[#3F3B36]'
                          }`}
                        >
                          <CreditCard className="w-4 h-4" />
                          <span>Paymob</span>
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-3 border-t border-black/5">
                      <div>
                        <div className="font-bold text-[#181715] tabular-nums">{estimatedNetTotal} EGP</div>
                        {estimatedDiscount > 0 && (
                          <div className="text-[11px] text-[#2F6B55] tabular-nums">
                            {isAr ? `خصم -${estimatedDiscount} EGP` : `Discount -${estimatedDiscount} EGP`}
                          </div>
                        )}
                      </div>
                      <button
                        disabled={placingOrder}
                        onClick={submitCheckout}
                        className="px-6 py-3 rounded-full editorial-btn font-medium text-sm cursor-pointer disabled:opacity-50"
                      >
                        {placingOrder ? '...' : isAr ? 'تأكيد الطلب' : 'Place order'}
                      </button>
                    </div>
                  </>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
