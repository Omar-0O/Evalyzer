import React, { useEffect, useState } from 'react';
import { useLocation, useRoute } from 'wouter';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Heart,
  ShieldAlert,
  ShoppingBag,
  Sparkles,
  Star,
} from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { apiFetch } from '@/lib/api';
import { toast } from 'sonner';

export default function ProductDetailPage() {
  const [, params] = useRoute('/product/:id');
  const [, setLocation] = useLocation();
  const { lang, user, addToCart } = useApp();
  const isAr = lang === 'ar';

  const [product, setProduct] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [wishlisted, setWishlisted] = useState(false);

  // Review submission state
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  const loadProduct = async (id: string) => {
    setLoading(true);
    try {
      const data = await apiFetch(`/catalog/products/${id}`);
      setProduct(data);
    } catch {
      setProduct(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (params?.id) {
      void loadProduct(params.id);
    }
  }, [params?.id]);

  useEffect(() => {
    if (user && params?.id) {
      void apiFetch<any[]>('/consumer/wishlist')
        .then((items) => setWishlisted(items.some((i) => i.id === params.id)))
        .catch(() => {});
    }
  }, [user, params?.id]);

  const toggleWishlist = async () => {
    if (!user || !product) {
      toast.info(isAr ? 'سجّل الدخول لحفظ المنتج في مفضلتك' : 'Sign in to save items');
      return;
    }
    try {
      const res = await apiFetch<{ wishlisted: boolean }>(`/consumer/wishlist/${product.id}`, {
        method: 'POST',
      });
      setWishlisted(res.wishlisted);
    } catch {
      // Ignore
    }
  };

  const submitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!product || !comment.trim()) return;
    setSubmittingReview(true);
    try {
      const created = await apiFetch('/consumer/feedback', {
        method: 'POST',
        body: JSON.stringify({
          productId: product.id,
          rating,
          comment: comment.trim(),
          region: user?.region || 'CAIRO',
        }),
      });
      setProduct((prev: any) =>
        prev ? { ...prev, feedbacks: [created, ...(prev.feedbacks || [])] } : prev
      );
      setComment('');
      toast.success(isAr ? 'تمت إضافة تقييمك بنجاح' : 'Review submitted');
    } catch (err: any) {
      toast.error(err.message || 'Failed to submit review');
    } finally {
      setSubmittingReview(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto px-5 py-16 text-center text-sm text-zinc-500">
        {isAr ? 'جارٍ تحميل تفاصيل المنتج...' : 'Loading product details...'}
      </div>
    );
  }

  if (!product) {
    return (
      <div className="max-w-3xl mx-auto px-5 py-16 text-center space-y-4">
        <h1 className="font-display text-2xl font-bold text-zinc-900">
          {isAr ? 'المنتج غير موجود' : 'Product not found'}
        </h1>
        <button
          onClick={() => setLocation('/shop')}
          className="px-5 py-2.5 rounded-full bg-zinc-900 text-white text-xs font-medium cursor-pointer"
        >
          {isAr ? 'العودة للمتجر' : 'Back to Shop'}
        </button>
      </div>
    );
  }

  return (
    <div dir={isAr ? 'rtl' : 'ltr'} className="max-w-5xl mx-auto px-5 py-8 space-y-8">
      <button
        onClick={() => setLocation('/shop')}
        className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5A554E] hover:text-[#181715] cursor-pointer"
      >
        {isAr ? <ArrowRight className="w-4 h-4" /> : <ArrowLeft className="w-4 h-4" />}
        <span>{isAr ? 'العودة لكل المنتجات' : 'Back to all formulations'}</span>
      </button>

      {/* Main Product Hero */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-start">
        <div className="md:col-span-5 rounded-3xl glass-surface overflow-hidden relative studio-frame">
          <img
            src={product.imageUrl}
            alt={product.name}
            className="w-full h-80 object-contain p-4"
          />
          <button
            onClick={toggleWishlist}
            aria-label="Toggle wishlist"
            className="absolute top-4 right-4 w-10 h-10 rounded-full glass-pill hover:bg-white flex items-center justify-center cursor-pointer shadow-xs"
          >
            <Heart className={`w-4 h-4 ${wishlisted ? 'fill-rose-500 text-rose-500' : 'text-[#55504A]'}`} />
          </button>
        </div>

        <div className="md:col-span-7 space-y-5">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="px-3 py-1 rounded-full bg-[#F3E8EE] text-[#6B2D45] font-semibold">
                {product.category} · {product.subCategory}
              </span>
              <span className="px-2.5 py-1 rounded-full glass-pill text-[#66615B] font-mono">
                {product.sku}
              </span>
              <span className="inline-flex items-center gap-1 text-amber-700 font-semibold tabular-nums">
                <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                {product.rating} ({product.reviewCount})
              </span>
            </div>

            <h1 className="font-display text-2xl md:text-3xl font-bold text-[#181715]">
              {isAr ? product.nameAr : product.name}
            </h1>
            <div className="text-2xl font-bold text-[#181715] tabular-nums">{product.priceEgp} EGP</div>
          </div>

          <p className="text-sm text-[#5A554E] leading-relaxed">
            {isAr ? product.descriptionAr : product.description}
          </p>

          {/* Suitability Badges */}
          <div className="flex flex-wrap gap-2">
            {(product.suitableSkinTypes || []).map((st: string) => (
              <span key={st} className="px-3 py-1 rounded-full bg-emerald-50/90 border border-emerald-200/60 text-emerald-800 text-xs font-medium">
                {isAr ? `بشرة: ${st}` : `Skin: ${st}`}
              </span>
            ))}
            {(product.suitableHairTypes || []).map((ht: string) => (
              <span key={ht} className="px-3 py-1 rounded-full bg-sky-50/90 border border-sky-200/60 text-sky-800 text-xs font-medium">
                {isAr ? `شعر: ${ht}` : `Hair: ${ht}`}
              </span>
            ))}
          </div>

          <div className="rounded-2xl glass-surface p-4 space-y-1">
            <div className="text-xs font-semibold text-[#6B2D45] flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4" />
              <span>{isAr ? 'طريقة الاستخدام الموصى بها' : 'Recommended How To Use'}</span>
            </div>
            <p className="text-xs text-[#4D4842] leading-relaxed">
              {isAr ? product.howToUseAr : product.howToUse}
            </p>
          </div>

          <button
            onClick={() => {
              addToCart({
                productId: product.id,
                name: product.name,
                nameAr: product.nameAr,
                priceEgp: product.priceEgp,
                imageUrl: product.imageUrl,
              });
              toast.success(isAr ? 'تمت إضافة المنتج إلى السلة' : 'Added to shopping bag');
            }}
            className="w-full sm:w-auto px-8 py-3.5 rounded-full editorial-btn text-sm font-medium inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <ShoppingBag className="w-4 h-4 text-[#C9A97E]" />
            <span>{isAr ? 'أضف إلى السلة' : 'Add to bag'}</span>
          </button>
        </div>
      </div>

      {/* Ingredients Transparency */}
      <div className="rounded-3xl glass-surface p-6 space-y-4">
        <h2 className="font-display text-xl font-bold text-[#181715]">
          {isAr ? 'المكونات الفعالة والشفافية الدوائية' : 'Ingredient Transparency'}
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {(product.ingredients || []).map((ing: any) => (
            <div key={ing.id} className="p-4 rounded-2xl bg-white/75 border border-white/90 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-sm text-[#181715]">
                  {isAr ? ing.nameAr : ing.name}
                </span>
                <div className="flex items-center gap-1">
                  {ing.isKeyIngredient && (
                    <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-semibold inline-flex items-center gap-1">
                      <CheckCircle2 className="w-3 h-3" />
                      {isAr ? 'مكوّن رئيسي' : 'Key Active'}
                    </span>
                  )}
                  {(ing.isCommonAllergen || ing.avoidForSensitive) && (
                    <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-semibold inline-flex items-center gap-1">
                      <ShieldAlert className="w-3 h-3" />
                      {isAr ? 'تنبيه حساسية' : 'Sensitivity Caution'}
                    </span>
                  )}
                </div>
              </div>
              <p className="text-xs text-[#66615B]">{ing.functionDesc}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Customer Reviews + Add Review */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
        <div className="md:col-span-7 rounded-3xl glass-surface p-6 space-y-4">
          <h2 className="font-display text-xl font-bold text-[#181715]">
            {isAr ? 'آراء وتقييمات العملاء' : 'Customer Reviews'} ({product.feedbacks?.length || 0})
          </h2>
          {!product.feedbacks || product.feedbacks.length === 0 ? (
            <p className="text-xs text-[#66615B]">
              {isAr ? 'لا توجد مراجعات بعد — شاركنا تجربتك الأولى!' : 'No reviews yet — be the first to share!'}
            </p>
          ) : (
            <div className="space-y-3">
              {product.feedbacks.map((fb: any) => (
                <div key={fb.id} className="p-4 rounded-2xl bg-white/75 border border-white/90 space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-amber-600">{'★'.repeat(fb.rating)}</span>
                    <span className="text-[#787169]">
                      {new Date(fb.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                  <p className="text-sm text-[#3F3B36]">{fb.comment}</p>
                </div>
              ))}
            </div>
          )}
        </div>

        <form onSubmit={submitReview} className="md:col-span-5 rounded-3xl glass-surface p-6 space-y-4">
          <h3 className="font-display text-lg font-bold text-[#181715]">
            {isAr ? 'أضف تقييمك للمنتج' : 'Write a review'}
          </h3>
          <div className="flex items-center gap-1.5">
            {[1, 2, 3, 4, 5].map((star) => (
              <button
                key={star}
                type="button"
                onClick={() => setRating(star)}
                className={`w-9 h-9 rounded-xl border text-sm font-bold cursor-pointer ${
                  star <= rating
                    ? 'bg-amber-400 border-amber-400 text-[#181715]'
                    : 'bg-white/80 border-black/10 text-zinc-400'
                }`}
              >
                ★
              </button>
            ))}
          </div>
          <textarea
            required
            rows={3}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder={isAr ? 'كيف كانت تجربتك مع المنتج؟' : 'How did this formula work for you?'}
            className="w-full px-4 py-3 rounded-2xl border border-black/10 bg-white/85 text-sm focus:outline-none focus:border-[#181715]"
          />
          <button
            disabled={submittingReview}
            type="submit"
            className="w-full py-3 rounded-full editorial-btn text-xs font-medium cursor-pointer disabled:opacity-50"
          >
            {submittingReview ? '...' : isAr ? 'إرسال التقييم' : 'Submit Review'}
          </button>
        </form>
      </div>

      {/* Related Formulations */}
      {product.relatedProducts?.length > 0 && (
        <div className="space-y-4">
          <h2 className="font-display text-xl font-bold text-zinc-900">
            {isAr ? 'منتجات مكملة لروتينك' : 'Related Formulations'}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {product.relatedProducts.map((rel: any) => (
              <button
                key={rel.id}
                onClick={() => setLocation(`/product/${rel.id}`)}
                className="p-4 rounded-2xl border border-zinc-200 bg-white hover:border-zinc-400 text-start flex items-center gap-3 cursor-pointer transition-colors"
              >
                <img src={rel.imageUrl} alt={rel.name} className="w-16 h-16 rounded-xl object-contain bg-zinc-50" />
                <div>
                  <div className="text-xs font-semibold text-zinc-900 line-clamp-2">
                    {isAr ? rel.nameAr : rel.name}
                  </div>
                  <div className="text-xs text-fuchsia-700 font-semibold mt-1">{rel.priceEgp} EGP</div>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
