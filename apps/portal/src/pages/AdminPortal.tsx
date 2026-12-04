import { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Users,
  Package,
  BookOpen,
  Cpu,
  MapPin,
  FileText,
  ShieldAlert,
  Plus,
  Copy,
  Trash2,
  Store,
  ShoppingBag,
  RefreshCw,
  Search,
  CheckCircle2,
  Sparkles,
  LogOut,
  Languages,
  ChevronRight,
  ChevronLeft,
  X,
} from 'lucide-react';
import { USER_ROLES, EGYPT_REGIONS } from '@evalyzer/shared';
import { portalFetch } from '@/lib/api';
import { usePortalLang } from '@/context/PortalLangContext';
import { ADMIN_TEXT, type AdminTab } from '@/lib/adminI18n';
import { toast } from 'sonner';

const PRODUCT_BASE_URL = 'http://localhost:5173';

export default function AdminPortal({ user, onLogout }: { user: any; onLogout: () => void }) {
  const { lang, isAr, dir, toggleLang } = usePortalLang();
  const t = ADMIN_TEXT[lang];
  const ArrowDir = isAr ? ChevronLeft : ChevronRight;

  const [tab, setTab] = useState<AdminTab>('DASHBOARD');
  const [loadingTab, setLoadingTab] = useState(false);

  // Dashboard
  const [overview, setOverview] = useState<any>(null);

  // Pharmacies
  const [pharmaciesList, setPharmaciesList] = useState<any[]>([]);
  const [pharmacySearch, setPharmacySearch] = useState('');
  const [showPharmacyForm, setShowPharmacyForm] = useState(false);
  const [newPharmacyForm, setNewPharmacyForm] = useState({
    name: '',
    code: '',
    region: 'CAIRO',
    address: '',
    phone: '',
    adminName: '',
    adminEmail: '',
    adminPassword: 'Password123!',
    adminPhone: '',
  });

  // Orders & Fulfillment
  const [orders, setOrders] = useState<any[]>([]);
  const [orderStatusFilter, setOrderStatusFilter] = useState<string>('');
  const [orderChannelFilter, setOrderChannelFilter] = useState<string>('');

  // Users
  const [usersList, setUsersList] = useState<any[]>([]);
  const [userRoleFilter, setUserRoleFilter] = useState('');
  const [userSearch, setUserSearch] = useState('');
  const [showUserForm, setShowUserForm] = useState(false);
  const [newUser, setNewUser] = useState({ name: '', email: '', password: 'Password123!', role: 'CONSUMER' });

  // Products
  const [products, setProducts] = useState<any[]>([]);
  const [productSearch, setProductSearch] = useState('');
  const [productCatFilter, setProductCatFilter] = useState('');
  const [showProductForm, setShowProductForm] = useState(false);
  const [newProd, setNewProd] = useState({
    sku: '',
    name: '',
    nameAr: '',
    category: 'SKINCARE',
    subCategory: 'SERUM',
    priceEgp: 299,
  });

  // Content
  const [articles, setArticles] = useState<any[]>([]);
  const [showArticleForm, setShowArticleForm] = useState(false);
  const [newArticle, setNewArticle] = useState({
    title: '',
    titleAr: '',
    category: 'SKINCARE',
    contentType: 'ARTICLE',
    summary: '',
    summaryAr: '',
  });

  // AI Models, Regions, Reports & Audit
  const [aiModels, setAiModels] = useState<any[]>([]);
  const [regions, setRegions] = useState<any[]>([]);
  const [reports, setReports] = useState<any[]>([]);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [auditSearch, setAuditSearch] = useState('');

  const loadActiveTab = async () => {
    setLoadingTab(true);
    try {
      if (tab === 'DASHBOARD') setOverview(await portalFetch('/admin/overview'));
      if (tab === 'PHARMACIES') setPharmaciesList(await portalFetch('/admin/pharmacies'));
      if (tab === 'ORDERS') {
        const q = new URLSearchParams();
        if (orderStatusFilter) q.set('shippingStatus', orderStatusFilter);
        if (orderChannelFilter) q.set('channel', orderChannelFilter);
        setOrders(await portalFetch(`/admin/orders?${q.toString()}`));
      }
      if (tab === 'USERS') {
        const q = new URLSearchParams();
        if (userRoleFilter) q.set('role', userRoleFilter);
        if (userSearch) q.set('search', userSearch);
        setUsersList(await portalFetch(`/admin/users?${q.toString()}`));
      }
      if (tab === 'PRODUCTS') {
        const q = new URLSearchParams();
        if (productCatFilter) q.set('category', productCatFilter);
        if (productSearch) q.set('search', productSearch);
        setProducts(await portalFetch(`/admin/products?${q.toString()}`));
      }
      if (tab === 'CONTENT') setArticles(await portalFetch('/admin/articles'));
      if (tab === 'AI_MODELS') setAiModels(await portalFetch('/admin/ai-models'));
      if (tab === 'REGIONS') setRegions(await portalFetch('/admin/regions'));
      if (tab === 'REPORTS_AUDIT') {
        const [reps, logs] = await Promise.all([
          portalFetch('/admin/reports'),
          portalFetch(`/admin/audit-logs?search=${encodeURIComponent(auditSearch)}`),
        ]);
        setReports(reps);
        setAuditLogs(logs);
      }
    } catch (err: any) {
      toast.error(err.message || (isAr ? 'تعذر تحميل البيانات' : 'Failed to load data'));
    } finally {
      setLoadingTab(false);
    }
  };

  useEffect(() => {
    void loadActiveTab();
  }, [tab, userRoleFilter, userSearch, productCatFilter, productSearch, orderStatusFilter, orderChannelFilter, auditSearch]);

  // Actions
  const handleCreatePharmacyWithAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await portalFetch('/admin/pharmacies', {
        method: 'POST',
        body: JSON.stringify(newPharmacyForm),
      });
      toast.success(
        isAr
          ? `تم إنشاء صيدلية ${res.pharmacy.name} وأدمن الفرع (${res.pharmacyAdmin.email})`
          : `Created ${res.pharmacy.name} & admin (${res.pharmacyAdmin.email})`
      );
      setNewPharmacyForm({
        name: '',
        code: '',
        region: 'CAIRO',
        address: '',
        phone: '',
        adminName: '',
        adminEmail: '',
        adminPassword: 'Password123!',
        adminPhone: '',
      });
      setShowPharmacyForm(false);
      setPharmaciesList(await portalFetch('/admin/pharmacies'));
    } catch (err: any) {
      toast.error(err.message || (isAr ? 'تعذر إنشاء الصيدلية' : 'Unable to create pharmacy'));
    }
  };

  const handleTogglePharmacyActive = async (ph: any) => {
    try {
      await portalFetch(`/admin/pharmacies/${ph.id}`, {
        method: 'PUT',
        body: JSON.stringify({ isActive: !ph.isActive }),
      });
      setPharmaciesList(await portalFetch('/admin/pharmacies'));
      toast.success(isAr ? `تم تحديث حالة ${ph.name}` : `Updated ${ph.name}`);
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const handleUpdateOrderShipping = async (orderId: string, shippingStatus: string) => {
    try {
      const updated = await portalFetch(`/admin/orders/${orderId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ shippingStatus }),
      });
      setOrders((prev) => prev.map((o) => (o.id === orderId ? updated : o)));
      toast.success(
        isAr ? `تم تحديث حالة الشحن إلى ${t.orders.statuses[shippingStatus as keyof typeof t.orders.statuses] || shippingStatus}` : `Order updated to ${shippingStatus}`
      );
    } catch (err: any) {
      toast.error(err.message || (isAr ? 'تعذر تحديث الطلب' : 'Failed to update order'));
    }
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const created = await portalFetch('/admin/users', {
        method: 'POST',
        body: JSON.stringify(newUser),
      });
      setUsersList((prev) => [created, ...prev]);
      setNewUser({ name: '', email: '', password: 'Password123!', role: 'CONSUMER' });
      setShowUserForm(false);
      toast.success(isAr ? `تم إنشاء حساب ${created.email}` : `Created account ${created.email}`);
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const handleToggleUserStatus = async (u: any) => {
    const nextStatus = u.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE';
    const updated = await portalFetch(`/admin/users/${u.id}`, {
      method: 'PUT',
      body: JSON.stringify({ status: nextStatus }),
    });
    setUsersList((prev) => prev.map((x) => (x.id === u.id ? { ...x, status: updated.status } : x)));
    toast.success(isAr ? `تم تحديث حالة ${u.name}` : `Updated ${u.email} -> ${updated.status}`);
  };

  const handleChangeRole = async (u: any, role: string) => {
    const updated = await portalFetch(`/admin/users/${u.id}`, {
      method: 'PUT',
      body: JSON.stringify({ role }),
    });
    setUsersList((prev) => prev.map((x) => (x.id === u.id ? { ...x, role: updated.role } : x)));
    toast.success(isAr ? `تم تحديث الدور إلى ${role}` : `Role updated to ${role}`);
  };

  const handleDeleteUser = async (u: any) => {
    try {
      await portalFetch(`/admin/users/${u.id}`, { method: 'DELETE' });
      setUsersList((prev) => prev.filter((x) => x.id !== u.id));
      toast.success(isAr ? 'تم حذف الحساب' : 'Account deleted');
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const created = await portalFetch('/admin/products', {
        method: 'POST',
        body: JSON.stringify(newProd),
      });
      setProducts((prev) => [created, ...prev]);
      setNewProd({ sku: '', name: '', nameAr: '', category: 'SKINCARE', subCategory: 'SERUM', priceEgp: 299 });
      setShowProductForm(false);
      toast.success(isAr ? `تمت إضافة ${created.nameAr || created.name}` : `Added ${created.name}`);
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const handleDuplicateProduct = async (id: string) => {
    const copy = await portalFetch(`/admin/products/${id}/duplicate`, { method: 'POST' });
    setProducts((prev) => [copy, ...prev]);
    toast.success(isAr ? `تم نسخ المنتج (${copy.sku})` : `Duplicated as ${copy.sku}`);
  };

  const handleToggleProductStatus = async (p: any) => {
    const nextStatus = p.status === 'ACTIVE' ? 'DRAFT' : 'ACTIVE';
    const updated = await portalFetch(`/admin/products/${p.id}`, {
      method: 'PUT',
      body: JSON.stringify({ status: nextStatus }),
    });
    setProducts((prev) => prev.map((x) => (x.id === p.id ? { ...x, status: updated.status } : x)));
  };

  const handleDeleteProduct = async (id: string) => {
    await portalFetch(`/admin/products/${id}`, { method: 'DELETE' });
    setProducts((prev) => prev.filter((x) => x.id !== id));
    toast.success(isAr ? 'تم حذف المنتج' : 'Product removed');
  };

  const handleCreateArticle = async (e: React.FormEvent) => {
    e.preventDefault();
    const created = await portalFetch('/admin/articles', {
      method: 'POST',
      body: JSON.stringify(newArticle),
    });
    setArticles((prev) => [created, ...prev]);
    setNewArticle({ title: '', titleAr: '', category: 'SKINCARE', contentType: 'ARTICLE', summary: '', summaryAr: '' });
    setShowArticleForm(false);
    toast.success(isAr ? 'تم نشر المحتوى التوعوي بنجاح' : 'Beauty content published');
  };

  const handleToggleArticle = async (art: any) => {
    const updated = await portalFetch(`/admin/articles/${art.id}`, {
      method: 'PUT',
      body: JSON.stringify({ isPublished: !art.isPublished }),
    });
    setArticles((prev) => prev.map((x) => (x.id === art.id ? updated : x)));
  };

  const handleModelAction = async (id: string, actionType: 'DEPLOY' | 'RETRAIN') => {
    const updated = await portalFetch(`/admin/ai-models/${id}`, {
      method: 'PUT',
      body: JSON.stringify({ actionType }),
    });
    setAiModels((prev) => prev.map((m) => (m.id === id ? updated : m)));
    toast.success(isAr ? `تم تنفيذ ${actionType} لـ ${updated.name}` : `${actionType} completed for ${updated.name}`);
  };

  const handleToggleRegion = async (reg: any) => {
    const updated = await portalFetch(`/admin/regions/${reg.id}`, {
      method: 'PUT',
      body: JSON.stringify({ isProductAvailable: !reg.isProductAvailable }),
    });
    setRegions((prev) => prev.map((r) => (r.id === reg.id ? updated : r)));
    toast.success(isAr ? `تم تحديث توافر ${reg.nameAr}` : `Updated availability for ${reg.nameEn}`);
  };

  const filteredPharmacies = useMemo(() => {
    const q = pharmacySearch.trim().toLowerCase();
    if (!q) return pharmaciesList;
    return pharmaciesList.filter(
      (p) =>
        p.name?.toLowerCase().includes(q) ||
        p.code?.toLowerCase().includes(q) ||
        p.region?.toLowerCase().includes(q) ||
        p.pharmacyAdmin?.email?.toLowerCase().includes(q)
    );
  }, [pharmaciesList, pharmacySearch]);

  const navConfig: Array<{ id: AdminTab; icon: any; group: keyof typeof t.groups }> = [
    { id: 'DASHBOARD', icon: Activity, group: 'MONITORING' },
    { id: 'PHARMACIES', icon: Store, group: 'NETWORK' },
    { id: 'ORDERS', icon: ShoppingBag, group: 'OPERATIONS' },
    { id: 'USERS', icon: Users, group: 'OPERATIONS' },
    { id: 'PRODUCTS', icon: Package, group: 'CATALOG' },
    { id: 'CONTENT', icon: BookOpen, group: 'CATALOG' },
    { id: 'AI_MODELS', icon: Cpu, group: 'SYSTEM' },
    { id: 'REGIONS', icon: MapPin, group: 'SYSTEM' },
    { id: 'REPORTS_AUDIT', icon: FileText, group: 'SYSTEM' },
  ];

  const groupedNav = useMemo(() => {
    const groups: Array<{ key: keyof typeof t.groups; items: typeof navConfig }> = [];
    for (const item of navConfig) {
      let existing = groups.find((g) => g.key === item.group);
      if (!existing) {
        existing = { key: item.group, items: [] };
        groups.push(existing);
      }
      existing.items.push(item);
    }
    return groups;
  }, [lang]);

  const shippingBadgeClass = (status: string) => {
    switch (status) {
      case 'DELIVERED':
        return 'bg-emerald-50 text-emerald-700 border-emerald-200';
      case 'SHIPPED':
        return 'bg-sky-50 text-sky-700 border-sky-200';
      case 'PROCESSING':
        return 'bg-amber-50 text-amber-700 border-amber-200';
      case 'CANCELLED':
        return 'bg-rose-50 text-rose-700 border-rose-200';
      default:
        return 'bg-zinc-100 text-zinc-700 border-zinc-200';
    }
  };

  return (
    <div dir={dir} className="min-h-screen flex flex-col bg-[#FAFAFC]">
      {/* Executive Header */}
      <header className="bg-white/95 backdrop-blur-xs border-b border-[#EAEAEF] sticky top-0 z-30">
        <div className="h-[3px] w-full brand-accent-bar" />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 shrink-0">
            <div className="w-9 h-9 rounded-xl bg-zinc-50 border border-zinc-200 p-1 shrink-0">
              <img src="/ai-sphere.png" alt="Evalyzer" className="w-full h-full object-contain" />
            </div>
            <div className="flex items-center gap-2.5">
              <span className="font-display font-bold text-base sm:text-lg text-zinc-900 whitespace-nowrap">
                {t.brandTitle}
              </span>
              <span className="hidden xl:inline-flex text-[11px] px-2.5 py-0.5 rounded-full bg-fuchsia-50 border border-fuchsia-200/70 text-fuchsia-800 font-semibold whitespace-nowrap">
                {t.brandBadge}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={toggleLang}
              className="px-3 py-1.5 rounded-xl soft-btn text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Languages className="w-3.5 h-3.5 text-fuchsia-600" />
              <span>{isAr ? 'English' : 'العربية'}</span>
            </button>

            <button
              onClick={() => void loadActiveTab()}
              className="p-2 rounded-xl soft-btn text-zinc-600 cursor-pointer shrink-0"
              title={t.refresh}
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingTab ? 'animate-spin' : ''}`} />
            </button>

            <div className="hidden md:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-zinc-50 border border-zinc-200 text-xs max-w-[190px]">
              <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
              <span className="font-medium text-zinc-700 truncate">{user.name}</span>
            </div>

            <button
              onClick={onLogout}
              className="px-3.5 py-1.5 rounded-xl gold-btn text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{t.logout}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Layout */}
      <div className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Clean Grouped Sidebar */}
        <aside className="lg:col-span-3 portal-card rounded-3xl p-3.5 self-start lg:sticky lg:top-24 space-y-4">
          {groupedNav.map((group) => (
            <div key={group.key} className="space-y-1">
              <div className="px-3 pt-1 pb-1 text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                {t.groups[group.key]}
              </div>
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = tab === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => setTab(item.id)}
                    className={`w-full px-3.5 py-2.5 rounded-xl text-xs font-semibold flex items-center justify-between gap-2 text-start transition-all cursor-pointer ${
                      active
                        ? 'gold-btn'
                        : 'text-zinc-600 hover:bg-zinc-100/80 hover:text-zinc-900'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-fuchsia-300' : 'text-zinc-500'}`} />
                      <span className="truncate">{t.tabs[item.id].label}</span>
                    </span>
                    {active && <ArrowDir className="w-3.5 h-3.5 opacity-80 shrink-0" />}
                  </button>
                );
              })}
            </div>
          ))}
        </aside>

        {/* Main Workspace */}
        <main className="lg:col-span-9 space-y-6 min-w-0">
          {/* 1. DASHBOARD OVERVIEW */}
          {tab === 'DASHBOARD' && (
            <div className="space-y-6">
              {/* Calm Executive Greeting Header */}
              <div className="portal-card rounded-3xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="text-xs font-semibold text-fuchsia-700">
                    {t.welcome} {user.name}
                  </div>
                  <h1 className="font-display text-2xl sm:text-3xl font-bold text-zinc-900">
                    {t.dashboard.title}
                  </h1>
                  <p className="text-xs text-zinc-500">{t.dashboard.subtitle}</p>
                </div>

                {overview && (
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold">
                      <span className="w-2 h-2 rounded-full bg-emerald-500" />
                      {t.dashboard.serverHealthy}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-semibold ${
                        overview.systemHealth.geminiTokenBridge === 'LIVE_CONFIGURED'
                          ? 'bg-fuchsia-50 border-fuchsia-200 text-fuchsia-800'
                          : 'bg-amber-50 border-amber-200 text-amber-800'
                      }`}
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      {overview.systemHealth.geminiTokenBridge === 'LIVE_CONFIGURED'
                        ? t.dashboard.geminiLive
                        : t.dashboard.geminiSim}
                    </span>
                  </div>
                )}
              </div>

              {overview ? (
                <>
                  {/* 4 Activity KPIs */}
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <div className="portal-card rounded-2xl p-5 space-y-1">
                      <div className="text-[11px] font-semibold text-zinc-500">{t.dashboard.activeAccounts}</div>
                      <div className="text-3xl font-display font-bold text-zinc-900 tabular-nums">
                        {overview.userActivity.activeUsers}
                      </div>
                      <div className="text-[11px] text-zinc-400 tabular-nums">
                        {t.dashboard.totalOf}: {overview.userActivity.totalUsers}
                      </div>
                    </div>

                    <div className="portal-card rounded-2xl p-5 space-y-1">
                      <div className="text-[11px] font-semibold text-zinc-500">{t.dashboard.consultations}</div>
                      <div className="text-3xl font-display font-bold text-zinc-900 tabular-nums">
                        {overview.userActivity.totalConsultations}
                      </div>
                      <div className="text-[11px] text-zinc-400">{t.dashboard.consultationsSub}</div>
                    </div>

                    <div className="portal-card rounded-2xl p-5 space-y-1">
                      <div className="text-[11px] font-semibold text-zinc-500">{t.dashboard.catalogSkus}</div>
                      <div className="text-3xl font-display font-bold text-zinc-900 tabular-nums">
                        {overview.userActivity.totalProducts}
                      </div>
                      <div className="text-[11px] text-zinc-400">Eva Cosmetics</div>
                    </div>

                    <div className="portal-card rounded-2xl p-5 space-y-1">
                      <div className="text-[11px] font-semibold text-zinc-500">{t.dashboard.totalOrdersLabel}</div>
                      <div className="text-3xl font-display font-bold text-zinc-900 tabular-nums">
                        {overview.userActivity.totalOrders}
                      </div>
                      <div className="text-[11px] text-emerald-700 font-medium">
                        {isAr ? 'متزامن مع الصيدليات' : 'Synced across branches'}
                      </div>
                    </div>
                  </div>

                  {/* 3 Infrastructure Telemetry Cards */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="portal-card rounded-2xl p-5 flex items-center justify-between">
                      <div>
                        <div className="text-[11px] font-semibold text-zinc-500">{t.dashboard.dbLatency}</div>
                        <div className="text-2xl font-display font-bold text-zinc-900 tabular-nums mt-1">
                          {overview.systemHealth.dbLatencyMs} ms
                        </div>
                        <div className="text-[11px] text-zinc-400 mt-0.5">Supabase PostgreSQL</div>
                      </div>
                      <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
                        <CheckCircle2 className="w-5 h-5" />
                      </div>
                    </div>

                    <div className="portal-card rounded-2xl p-5 flex items-center justify-between">
                      <div>
                        <div className="text-[11px] font-semibold text-zinc-500">{t.dashboard.apiAvg}</div>
                        <div className="text-2xl font-display font-bold text-zinc-900 tabular-nums mt-1">
                          {overview.systemHealth.apiAvgResponseMs} ms
                        </div>
                        <div className="text-[11px] text-zinc-400 mt-0.5">
                          {t.dashboard.uptime}: {overview.systemHealth.uptimeSeconds}s
                        </div>
                      </div>
                      <div className="w-10 h-10 rounded-xl bg-sky-50 text-sky-700 flex items-center justify-center">
                        <Activity className="w-5 h-5" />
                      </div>
                    </div>

                    <div className="portal-card rounded-2xl p-5 space-y-2.5">
                      <div className="text-[11px] font-semibold text-zinc-500">{t.dashboard.quickActions}</div>
                      <div className="flex flex-wrap gap-2">
                        <button
                          onClick={() => setTab('PHARMACIES')}
                          className="px-3 py-1.5 rounded-xl soft-btn text-xs font-semibold cursor-pointer"
                        >
                          {t.dashboard.quickPharmacy}
                        </button>
                        <button
                          onClick={() => setTab('ORDERS')}
                          className="px-3 py-1.5 rounded-xl soft-btn text-xs font-semibold cursor-pointer"
                        >
                          {t.dashboard.quickOrders}
                        </button>
                        <button
                          onClick={() => setTab('REPORTS_AUDIT')}
                          className="px-3 py-1.5 rounded-xl soft-btn text-xs font-semibold cursor-pointer"
                        >
                          {t.dashboard.quickAudit}
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Alerts & Recent Activity */}
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    <div className="portal-card rounded-3xl p-6 space-y-3">
                      <h3 className="font-display text-lg font-bold text-zinc-900 flex items-center gap-2">
                        <ShieldAlert className="w-5 h-5 text-amber-600" />
                        <span>{t.dashboard.alertsTitle}</span>
                      </h3>
                      <div className="space-y-2.5">
                        {overview.alerts.map((al: any) => (
                          <div
                            key={al.id}
                            className="p-3.5 rounded-2xl bg-zinc-50 border border-zinc-200/80 text-xs text-zinc-700 flex items-start gap-2.5"
                          >
                            <span
                              className={`px-2 py-0.5 rounded-md font-mono text-[10px] font-bold shrink-0 ${
                                al.severity === 'WARNING'
                                  ? 'bg-amber-100 text-amber-800'
                                  : al.severity === 'SUCCESS'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-sky-100 text-sky-800'
                              }`}
                            >
                              {al.severity}
                            </span>
                            <span className="leading-relaxed">{al.message}</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="portal-card rounded-3xl p-6 space-y-3">
                      <div className="flex items-center justify-between">
                        <h3 className="font-display text-lg font-bold text-zinc-900">{t.dashboard.recentAudit}</h3>
                        <button
                          onClick={() => setTab('REPORTS_AUDIT')}
                          className="text-xs font-semibold text-fuchsia-700 hover:underline cursor-pointer"
                        >
                          {t.all}
                        </button>
                      </div>
                      <div className="space-y-2">
                        {(overview.recentLogs || []).slice(0, 5).map((log: any) => (
                          <div
                            key={log.id}
                            className="p-3 rounded-2xl bg-zinc-50/70 border border-zinc-200/70 flex items-center justify-between gap-3 text-xs"
                          >
                            <div className="min-w-0">
                              <div className="font-mono font-bold text-[11px] text-zinc-900 truncate">{log.action}</div>
                              <div className="text-zinc-500 truncate">{log.details}</div>
                            </div>
                            <span className="text-[11px] text-zinc-400 shrink-0 tabular-nums" dir="ltr">
                              {new Date(log.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </>
              ) : (
                <div className="portal-card rounded-3xl p-12 text-center text-sm text-zinc-400">
                  {isAr ? 'جاري تحميل لوحة التحكم...' : 'Loading overview...'}
                </div>
              )}
            </div>
          )}

          {/* 2. PHARMACIES & BRANCH ADMINS */}
          {tab === 'PHARMACIES' && (
            <div className="space-y-6">
              <div className="portal-card rounded-3xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="space-y-1.5">
                  <h1 className="font-display text-2xl font-bold text-zinc-900">{t.pharmacies.title}</h1>
                  <p className="text-xs text-zinc-500">{t.pharmacies.subtitle}</p>
                  <p className="text-xs text-fuchsia-800 bg-fuchsia-50/70 border border-fuchsia-200/60 px-3 py-1.5 rounded-xl inline-block">
                    {t.pharmacies.hierarchyNote}
                  </p>
                </div>
                <button
                  onClick={() => setShowPharmacyForm((v) => !v)}
                  className="px-5 py-2.5 rounded-2xl gold-btn text-xs font-bold inline-flex items-center gap-2 shrink-0 cursor-pointer"
                >
                  {showPharmacyForm ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                  <span>{showPharmacyForm ? t.cancel : t.pharmacies.addBtn}</span>
                </button>
              </div>

              {showPharmacyForm && (
                <form
                  onSubmit={handleCreatePharmacyWithAdmin}
                  className="portal-card rounded-3xl p-6 space-y-5"
                >
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    <div className="space-y-3 p-4 rounded-2xl bg-zinc-50 border border-zinc-200">
                      <div className="text-xs font-bold text-zinc-800">{t.pharmacies.step1Title}</div>
                      <input
                        required
                        value={newPharmacyForm.name}
                        onChange={(e) => setNewPharmacyForm({ ...newPharmacyForm, name: e.target.value })}
                        placeholder={t.pharmacies.namePlaceholder}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 bg-white text-xs"
                      />
                      <div className="grid grid-cols-2 gap-2.5">
                        <input
                          dir="ltr"
                          value={newPharmacyForm.code}
                          onChange={(e) => setNewPharmacyForm({ ...newPharmacyForm, code: e.target.value.toUpperCase() })}
                          placeholder={t.pharmacies.codePlaceholder}
                          className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 bg-white text-xs font-mono"
                        />
                        <select
                          value={newPharmacyForm.region}
                          onChange={(e) => setNewPharmacyForm({ ...newPharmacyForm, region: e.target.value })}
                          className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 bg-white text-xs"
                        >
                          {EGYPT_REGIONS.map((r) => (
                            <option key={r.code} value={r.code}>
                              {isAr ? r.nameAr : r.nameEn}
                            </option>
                          ))}
                        </select>
                      </div>
                      <input
                        required
                        value={newPharmacyForm.address}
                        onChange={(e) => setNewPharmacyForm({ ...newPharmacyForm, address: e.target.value })}
                        placeholder={t.pharmacies.addressPlaceholder}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 bg-white text-xs"
                      />
                      <input
                        required
                        dir="ltr"
                        value={newPharmacyForm.phone}
                        onChange={(e) => setNewPharmacyForm({ ...newPharmacyForm, phone: e.target.value })}
                        placeholder={t.pharmacies.phonePlaceholder}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 bg-white text-xs"
                      />
                    </div>

                    <div className="space-y-3 p-4 rounded-2xl bg-fuchsia-50/40 border border-fuchsia-200/70">
                      <div className="text-xs font-bold text-fuchsia-950">{t.pharmacies.step2Title}</div>
                      <input
                        required
                        value={newPharmacyForm.adminName}
                        onChange={(e) => setNewPharmacyForm({ ...newPharmacyForm, adminName: e.target.value })}
                        placeholder={t.pharmacies.adminNamePlaceholder}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 bg-white text-xs"
                      />
                      <input
                        required
                        type="email"
                        dir="ltr"
                        value={newPharmacyForm.adminEmail}
                        onChange={(e) => setNewPharmacyForm({ ...newPharmacyForm, adminEmail: e.target.value })}
                        placeholder={t.pharmacies.adminEmailPlaceholder}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 bg-white text-xs"
                      />
                      <input
                        required
                        type="text"
                        dir="ltr"
                        value={newPharmacyForm.adminPassword}
                        onChange={(e) => setNewPharmacyForm({ ...newPharmacyForm, adminPassword: e.target.value })}
                        placeholder={t.pharmacies.adminPassPlaceholder}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 bg-white text-xs font-mono"
                      />
                      <input
                        dir="ltr"
                        value={newPharmacyForm.adminPhone}
                        onChange={(e) => setNewPharmacyForm({ ...newPharmacyForm, adminPhone: e.target.value })}
                        placeholder={t.pharmacies.adminPhonePlaceholder}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 bg-white text-xs"
                      />
                    </div>
                  </div>

                  <button type="submit" className="px-6 py-3 rounded-2xl gold-btn text-xs font-bold cursor-pointer">
                    {t.pharmacies.submitBtn}
                  </button>
                </form>
              )}

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <h2 className="font-display text-lg font-bold text-zinc-900">
                  {t.pharmacies.directoryTitle} ({filteredPharmacies.length})
                </h2>
                <div className="relative w-full sm:w-80">
                  <Search className="w-4 h-4 text-zinc-400 absolute top-1/2 -translate-y-1/2 start-3.5" />
                  <input
                    value={pharmacySearch}
                    onChange={(e) => setPharmacySearch(e.target.value)}
                    placeholder={t.pharmacies.searchPlaceholder}
                    className="w-full ps-10 pe-3.5 py-2 rounded-xl border border-zinc-200 bg-white text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {filteredPharmacies.map((ph) => (
                  <div
                    key={ph.id}
                    className="portal-card rounded-3xl p-5 space-y-3.5 flex flex-col justify-between"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-sm text-zinc-900">{ph.name}</span>
                        <span className="px-2.5 py-0.5 rounded-full bg-zinc-100 text-zinc-700 font-mono text-[11px]" dir="ltr">
                          {ph.code}
                        </span>
                      </div>
                      <p className="text-xs text-zinc-500">
                        {ph.address} · <span dir="ltr">{ph.phone}</span>
                      </p>

                      <div className="p-3.5 rounded-2xl bg-zinc-50 border border-zinc-200/80 text-xs space-y-1.5">
                        <div className="font-semibold text-zinc-800">
                          {t.pharmacies.assignedAdmin}:{' '}
                          {ph.pharmacyAdmin ? (
                            <span className="text-fuchsia-700">
                              {ph.pharmacyAdmin.name} (<span dir="ltr">{ph.pharmacyAdmin.email}</span>)
                            </span>
                          ) : (
                            <span className="text-rose-600">{t.pharmacies.unassigned}</span>
                          )}
                        </div>
                        <div className="text-[11px] text-zinc-500 flex items-center gap-3 tabular-nums">
                          <span>
                            {t.pharmacies.doctors}: <strong>{ph.doctorsCount}</strong>
                          </span>
                          <span>·</span>
                          <span>
                            {t.pharmacies.kiosks}: <strong>{ph.kiosksCount}</strong>
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-2.5 border-t border-zinc-100">
                      <span
                        className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full ${
                          ph.isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'
                        }`}
                      >
                        {ph.isActive ? t.active : t.paused}
                      </span>
                      <button
                        onClick={() => handleTogglePharmacyActive(ph)}
                        className="text-xs font-semibold text-zinc-700 hover:text-zinc-950 underline cursor-pointer"
                      >
                        {ph.isActive ? t.pharmacies.pauseBtn : t.pharmacies.activateBtn}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 3. ORDERS & SHIPPING LIFECYCLE */}
          {tab === 'ORDERS' && (
            <div className="space-y-6">
              <div className="portal-card rounded-3xl p-6 space-y-2">
                <h1 className="font-display text-2xl font-bold text-zinc-900">{t.orders.title}</h1>
                <p className="text-xs text-zinc-500">{t.orders.subtitle}</p>
                <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200/70 px-3 py-1 rounded-xl inline-block">
                  {t.orders.stockRestoredHint}
                </p>
              </div>

              <div className="portal-card rounded-3xl p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap gap-1.5">
                    {(['', 'PENDING', 'PROCESSING', 'SHIPPED', 'DELIVERED', 'CANCELLED'] as const).map((st) => (
                      <button
                        key={st || 'ALL'}
                        onClick={() => setOrderStatusFilter(st)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer transition-colors ${
                          orderStatusFilter === st
                            ? 'gold-btn'
                            : 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200'
                        }`}
                      >
                        {t.orders.statuses[(st || 'ALL') as keyof typeof t.orders.statuses]}
                      </button>
                    ))}
                  </div>

                  <select
                    value={orderChannelFilter}
                    onChange={(e) => setOrderChannelFilter(e.target.value)}
                    className="px-3.5 py-2 rounded-xl border border-zinc-200 bg-white text-xs font-semibold"
                  >
                    <option value="">{t.orders.channelAll}</option>
                    <option value="ONLINE">{t.orders.online}</option>
                    <option value="IN_STORE">{t.orders.inStore}</option>
                  </select>
                </div>

                {orders.length === 0 ? (
                  <div className="py-10 text-center text-xs text-zinc-400">{t.noResults}</div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-start text-xs">
                      <thead>
                        <tr className="border-b border-zinc-200 text-zinc-500">
                          <th className="py-3 px-2 text-start font-semibold">{t.orders.orderCol}</th>
                          <th className="py-3 px-2 text-start font-semibold">{t.orders.customerCol}</th>
                          <th className="py-3 px-2 text-start font-semibold">{t.orders.branchCol}</th>
                          <th className="py-3 px-2 text-start font-semibold">{t.orders.itemsCol}</th>
                          <th className="py-3 px-2 text-start font-semibold">{t.orders.totalCol}</th>
                          <th className="py-3 px-2 text-start font-semibold">{t.orders.shippingCol}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-zinc-100">
                        {orders.map((ord) => (
                          <tr key={ord.id} className="hover:bg-zinc-50/70">
                            <td className="py-3.5 px-2 font-mono font-bold text-zinc-900" dir="ltr">
                              {ord.orderNumber}
                              <div className="text-[10px] font-normal text-zinc-400">
                                {new Date(ord.createdAt).toLocaleDateString()}
                              </div>
                            </td>
                            <td className="py-3.5 px-2">
                              <div className="font-medium text-zinc-800" dir="ltr">
                                {ord.customerPhone || '—'}
                              </div>
                              <div className="text-[11px] text-zinc-500">{ord.region}</div>
                            </td>
                            <td className="py-3.5 px-2">
                              <div className="font-medium text-zinc-800">{ord.pharmacy?.name || 'Online'}</div>
                              <span className="text-[10px] px-2 py-0.5 rounded bg-zinc-100 text-zinc-600 font-semibold">
                                {ord.channel === 'IN_STORE' ? t.orders.inStore : t.orders.online}
                              </span>
                            </td>
                            <td className="py-3.5 px-2 text-zinc-600">
                              {(ord.items || []).map((it: any) => (
                                <div key={it.id} className="truncate max-w-[200px]">
                                  {it.quantity}× {isAr ? it.product?.nameAr || it.product?.name : it.product?.name}
                                </div>
                              ))}
                            </td>
                            <td className="py-3.5 px-2 font-bold tabular-nums text-zinc-900">
                              {ord.totalEgp} {t.egp}
                              {ord.discountEgp > 0 && (
                                <div className="text-[10px] font-medium text-emerald-700">
                                  -{ord.discountEgp} ({ord.appliedPromoTitle || t.orders.promoApplied})
                                </div>
                              )}
                            </td>
                            <td className="py-3.5 px-2">
                              <select
                                value={ord.shippingStatus}
                                onChange={(e) => void handleUpdateOrderShipping(ord.id, e.target.value)}
                                className={`px-2.5 py-1.5 rounded-xl border text-[11px] font-bold cursor-pointer ${shippingBadgeClass(
                                  ord.shippingStatus
                                )}`}
                              >
                                {(['PENDING', 'PROCESSING', 'SHIPPED', 'DELIVERED', 'CANCELLED'] as const).map((st) => (
                                  <option key={st} value={st}>
                                    {t.orders.statuses[st]}
                                  </option>
                                ))}
                              </select>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* 4. USERS & ROLES */}
          {tab === 'USERS' && (
            <div className="space-y-6">
              <div className="portal-card rounded-3xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h1 className="font-display text-2xl font-bold text-zinc-900">{t.users.title}</h1>
                  <p className="text-xs text-zinc-500 mt-1">{t.users.subtitle}</p>
                </div>
                <button
                  onClick={() => setShowUserForm((v) => !v)}
                  className="px-5 py-2.5 rounded-2xl gold-btn text-xs font-bold inline-flex items-center gap-2 shrink-0 cursor-pointer"
                >
                  {showUserForm ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                  <span>{showUserForm ? t.cancel : t.users.addBtn}</span>
                </button>
              </div>

              {showUserForm && (
                <form
                  onSubmit={handleCreateUser}
                  className="portal-card rounded-3xl p-5 grid grid-cols-1 md:grid-cols-5 gap-3 items-end"
                >
                  <input
                    required
                    value={newUser.name}
                    onChange={(e) => setNewUser({ ...newUser, name: e.target.value })}
                    placeholder={t.users.namePlaceholder}
                    className="px-3.5 py-2.5 rounded-xl border border-zinc-200 bg-zinc-50 text-xs"
                  />
                  <input
                    required
                    type="email"
                    dir="ltr"
                    value={newUser.email}
                    onChange={(e) => setNewUser({ ...newUser, email: e.target.value })}
                    placeholder={t.users.emailPlaceholder}
                    className="px-3.5 py-2.5 rounded-xl border border-zinc-200 bg-zinc-50 text-xs"
                  />
                  <input
                    required
                    dir="ltr"
                    value={newUser.password}
                    onChange={(e) => setNewUser({ ...newUser, password: e.target.value })}
                    placeholder={t.users.passPlaceholder}
                    className="px-3.5 py-2.5 rounded-xl border border-zinc-200 bg-zinc-50 text-xs font-mono"
                  />
                  <select
                    value={newUser.role}
                    onChange={(e) => setNewUser({ ...newUser, role: e.target.value })}
                    className="px-3.5 py-2.5 rounded-xl border border-zinc-200 bg-white text-xs"
                  >
                    {USER_ROLES.map((r) => (
                      <option key={r} value={r}>
                        {t.roles[r as keyof typeof t.roles] || r}
                      </option>
                    ))}
                  </select>
                  <button type="submit" className="py-2.5 px-4 rounded-xl gold-btn font-bold text-xs cursor-pointer">
                    {t.users.createBtn}
                  </button>
                </form>
              )}

              <div className="portal-card rounded-3xl p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      onClick={() => setUserRoleFilter('')}
                      className={`px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer ${
                        userRoleFilter === '' ? 'gold-btn' : 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200'
                      }`}
                    >
                      {t.all}
                    </button>
                    {USER_ROLES.map((r) => (
                      <button
                        key={r}
                        onClick={() => setUserRoleFilter(r)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer ${
                          userRoleFilter === r ? 'gold-btn' : 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200'
                        }`}
                      >
                        {t.roles[r as keyof typeof t.roles] || r}
                      </button>
                    ))}
                  </div>

                  <div className="relative w-full sm:w-64">
                    <Search className="w-4 h-4 text-zinc-400 absolute top-1/2 -translate-y-1/2 start-3" />
                    <input
                      value={userSearch}
                      onChange={(e) => setUserSearch(e.target.value)}
                      placeholder={t.users.searchPlaceholder}
                      className="w-full ps-9 pe-3 py-2 rounded-xl border border-zinc-200 text-xs"
                    />
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-start text-xs">
                    <thead>
                      <tr className="border-b border-zinc-200 text-zinc-500">
                        <th className="py-2.5 px-2 text-start font-semibold">{t.users.nameCol}</th>
                        <th className="py-2.5 px-2 text-start font-semibold">{t.users.emailCol}</th>
                        <th className="py-2.5 px-2 text-start font-semibold">{t.users.roleCol}</th>
                        <th className="py-2.5 px-2 text-start font-semibold">{t.users.statusCol}</th>
                        <th className="py-2.5 px-2 text-start font-semibold">{t.users.actionsCol}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-100">
                      {usersList.map((u) => (
                        <tr key={u.id} className="hover:bg-zinc-50/70">
                          <td className="py-3 px-2 font-bold text-zinc-900">
                            <div className="flex items-center gap-2.5">
                              <span className="w-7 h-7 rounded-full bg-zinc-100 text-zinc-700 flex items-center justify-center font-bold text-[11px] shrink-0">
                                {(u.name || 'U').slice(0, 1).toUpperCase()}
                              </span>
                              <span>{u.name}</span>
                            </div>
                          </td>
                          <td className="py-3 px-2 font-mono text-zinc-600" dir="ltr">
                            {u.email}
                          </td>
                          <td className="py-3 px-2">
                            <select
                              value={u.role}
                              onChange={(e) => void handleChangeRole(u, e.target.value)}
                              className="px-2.5 py-1 rounded-lg border border-zinc-200 bg-white text-xs font-semibold"
                            >
                              {USER_ROLES.map((r) => (
                                <option key={r} value={r}>
                                  {t.roles[r as keyof typeof t.roles] || r}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="py-3 px-2">
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                                u.status === 'ACTIVE' ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'
                              }`}
                            >
                              {u.status === 'ACTIVE' ? t.active : t.suspended}
                            </span>
                          </td>
                          <td className="py-3 px-2 flex items-center gap-2">
                            <button
                              onClick={() => void handleToggleUserStatus(u)}
                              className="px-2.5 py-1 rounded-lg soft-btn text-[11px] font-semibold cursor-pointer"
                            >
                              {u.status === 'ACTIVE' ? t.users.suspend : t.users.activate}
                            </button>
                            {u.id !== user.id && (
                              <button
                                onClick={() => void handleDeleteUser(u)}
                                className="p-1.5 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50 cursor-pointer"
                                title={t.users.delete}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* 5. PRODUCT CATALOG */}
          {tab === 'PRODUCTS' && (
            <div className="space-y-6">
              <div className="portal-card rounded-3xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h1 className="font-display text-2xl font-bold text-zinc-900">{t.products.title}</h1>
                  <p className="text-xs text-zinc-500 mt-1">{t.products.subtitle}</p>
                </div>
                <button
                  onClick={() => setShowProductForm((v) => !v)}
                  className="px-5 py-2.5 rounded-2xl gold-btn text-xs font-bold inline-flex items-center gap-2 shrink-0 cursor-pointer"
                >
                  {showProductForm ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                  <span>{showProductForm ? t.cancel : t.products.addBtn}</span>
                </button>
              </div>

              {showProductForm && (
                <form
                  onSubmit={handleCreateProduct}
                  className="portal-card rounded-3xl p-5 grid grid-cols-1 md:grid-cols-6 gap-3"
                >
                  <input
                    required
                    dir="ltr"
                    value={newProd.sku}
                    onChange={(e) => setNewProd({ ...newProd, sku: e.target.value })}
                    placeholder={t.products.skuPlaceholder}
                    className="px-3 py-2.5 rounded-xl border border-zinc-200 bg-zinc-50 text-xs font-mono"
                  />
                  <input
                    required
                    dir="ltr"
                    value={newProd.name}
                    onChange={(e) => setNewProd({ ...newProd, name: e.target.value })}
                    placeholder={t.products.nameEnPlaceholder}
                    className="px-3 py-2.5 rounded-xl border border-zinc-200 bg-zinc-50 text-xs"
                  />
                  <input
                    required
                    value={newProd.nameAr}
                    onChange={(e) => setNewProd({ ...newProd, nameAr: e.target.value })}
                    placeholder={t.products.nameArPlaceholder}
                    className="px-3 py-2.5 rounded-xl border border-zinc-200 bg-zinc-50 text-xs"
                  />
                  <select
                    value={newProd.category}
                    onChange={(e) => setNewProd({ ...newProd, category: e.target.value })}
                    className="px-3 py-2.5 rounded-xl border border-zinc-200 bg-white text-xs"
                  >
                    <option value="SKINCARE">SKINCARE</option>
                    <option value="HAIRCARE">HAIRCARE</option>
                  </select>
                  <input
                    type="number"
                    value={newProd.priceEgp}
                    onChange={(e) => setNewProd({ ...newProd, priceEgp: Number(e.target.value) })}
                    placeholder={t.products.pricePlaceholder}
                    className="px-3 py-2.5 rounded-xl border border-zinc-200 bg-zinc-50 text-xs"
                  />
                  <button type="submit" className="py-2.5 px-4 rounded-xl gold-btn font-bold text-xs cursor-pointer">
                    {t.products.createBtn}
                  </button>
                </form>
              )}

              <div className="portal-card rounded-3xl p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex gap-1.5">
                    {['', 'SKINCARE', 'HAIRCARE'].map((cat) => (
                      <button
                        key={cat || 'ALL'}
                        onClick={() => setProductCatFilter(cat)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer ${
                          productCatFilter === cat ? 'gold-btn' : 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200'
                        }`}
                      >
                        {cat || t.all}
                      </button>
                    ))}
                  </div>
                  <div className="relative w-full sm:w-64">
                    <Search className="w-4 h-4 text-zinc-400 absolute top-1/2 -translate-y-1/2 start-3" />
                    <input
                      value={productSearch}
                      onChange={(e) => setProductSearch(e.target.value)}
                      placeholder={t.products.searchPlaceholder}
                      className="w-full ps-9 pe-3 py-2 rounded-xl border border-zinc-200 text-xs"
                    />
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-start text-xs">
                    <thead>
                      <tr className="border-b border-zinc-200 text-zinc-500">
                        <th className="py-2.5 px-2 text-start font-semibold">{t.products.skuCol}</th>
                        <th className="py-2.5 px-2 text-start font-semibold">{t.products.productCol}</th>
                        <th className="py-2.5 px-2 text-start font-semibold">{t.products.categoryCol}</th>
                        <th className="py-2.5 px-2 text-start font-semibold">{t.products.priceCol}</th>
                        <th className="py-2.5 px-2 text-start font-semibold">{t.products.statusCol}</th>
                        <th className="py-2.5 px-2 text-start font-semibold">{t.products.actionsCol}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-100">
                      {products.map((p) => (
                        <tr key={p.id} className="hover:bg-zinc-50/70">
                          <td className="py-3 px-2 font-mono text-zinc-600" dir="ltr">
                            {p.sku}
                          </td>
                          <td className="py-3 px-2">
                            <div className="flex items-center gap-3">
                              <img
                                src={p.imageUrl?.startsWith('http') ? p.imageUrl : `${PRODUCT_BASE_URL}${p.imageUrl}`}
                                alt={p.name}
                                className="w-10 h-10 rounded-xl object-contain bg-white border border-zinc-200 p-0.5 shrink-0"
                              />
                              <div>
                                <div className="font-bold text-zinc-900">{isAr ? p.nameAr || p.name : p.name}</div>
                                <div className="text-[11px] text-zinc-400">{isAr ? p.name : p.nameAr}</div>
                              </div>
                            </div>
                          </td>
                          <td className="py-3 px-2 text-zinc-600">
                            {p.category} · {p.subCategory}
                          </td>
                          <td className="py-3 px-2 font-bold tabular-nums text-zinc-900">
                            {p.priceEgp} {t.egp}
                          </td>
                          <td className="py-3 px-2">
                            <button
                              onClick={() => void handleToggleProductStatus(p)}
                              className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold cursor-pointer ${
                                p.status === 'ACTIVE' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-800'
                              }`}
                            >
                              {p.status === 'ACTIVE' ? t.active : t.draft}
                            </button>
                          </td>
                          <td className="py-3 px-2 flex items-center gap-2">
                            <button
                              onClick={() => void handleDuplicateProduct(p.id)}
                              className="p-1.5 rounded-lg soft-btn cursor-pointer"
                              title={t.products.duplicate}
                            >
                              <Copy className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => void handleDeleteProduct(p.id)}
                              className="p-1.5 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50 cursor-pointer"
                              title={t.products.delete}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* 6. BEAUTY CONTENT CMS */}
          {tab === 'CONTENT' && (
            <div className="space-y-6">
              <div className="portal-card rounded-3xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h1 className="font-display text-2xl font-bold text-zinc-900">{t.content.title}</h1>
                  <p className="text-xs text-zinc-500 mt-1">{t.content.subtitle}</p>
                </div>
                <button
                  onClick={() => setShowArticleForm((v) => !v)}
                  className="px-5 py-2.5 rounded-2xl gold-btn text-xs font-bold inline-flex items-center gap-2 shrink-0 cursor-pointer"
                >
                  {showArticleForm ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                  <span>{showArticleForm ? t.cancel : t.content.addBtn}</span>
                </button>
              </div>

              {showArticleForm && (
                <form onSubmit={handleCreateArticle} className="portal-card rounded-3xl p-5 space-y-3">
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <input
                      required
                      dir="ltr"
                      value={newArticle.title}
                      onChange={(e) => setNewArticle({ ...newArticle, title: e.target.value })}
                      placeholder={t.content.titleEnPlaceholder}
                      className="px-3.5 py-2.5 rounded-xl border border-zinc-200 bg-zinc-50 text-xs"
                    />
                    <input
                      required
                      value={newArticle.titleAr}
                      onChange={(e) => setNewArticle({ ...newArticle, titleAr: e.target.value })}
                      placeholder={t.content.titleArPlaceholder}
                      className="px-3.5 py-2.5 rounded-xl border border-zinc-200 bg-zinc-50 text-xs"
                    />
                    <select
                      value={newArticle.contentType}
                      onChange={(e) => setNewArticle({ ...newArticle, contentType: e.target.value })}
                      className="px-3 py-2.5 rounded-xl border border-zinc-200 bg-white text-xs"
                    >
                      <option value="ARTICLE">ARTICLE</option>
                      <option value="TIP">TIP</option>
                      <option value="VIDEO">VIDEO</option>
                    </select>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <textarea
                      required
                      rows={2}
                      dir="ltr"
                      value={newArticle.summary}
                      onChange={(e) => setNewArticle({ ...newArticle, summary: e.target.value })}
                      placeholder={t.content.summaryEnPlaceholder}
                      className="w-full px-3.5 py-2 rounded-xl border border-zinc-200 bg-zinc-50 text-xs"
                    />
                    <textarea
                      required
                      rows={2}
                      value={newArticle.summaryAr}
                      onChange={(e) => setNewArticle({ ...newArticle, summaryAr: e.target.value })}
                      placeholder={t.content.summaryArPlaceholder}
                      className="w-full px-3.5 py-2 rounded-xl border border-zinc-200 bg-zinc-50 text-xs"
                    />
                  </div>
                  <button type="submit" className="px-5 py-2.5 rounded-xl gold-btn font-bold text-xs cursor-pointer">
                    {t.content.publishBtn}
                  </button>
                </form>
              )}

              <div className="space-y-3">
                {articles.map((art) => (
                  <div
                    key={art.id}
                    className="portal-card rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="space-y-1">
                      <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-fuchsia-50 text-fuchsia-700">
                        {art.category} · {art.contentType}
                      </span>
                      <div className="font-bold text-sm text-zinc-900 pt-1">
                        {isAr ? art.titleAr || art.title : art.title}
                      </div>
                      <p className="text-xs text-zinc-500">
                        {isAr ? art.summaryAr || art.summary : art.summary}
                      </p>
                    </div>
                    <button
                      onClick={() => void handleToggleArticle(art)}
                      className={`px-4 py-2 rounded-xl text-xs font-bold shrink-0 cursor-pointer ${
                        art.isPublished
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : 'bg-zinc-100 text-zinc-700 border border-zinc-200'
                      }`}
                    >
                      {art.isPublished ? t.published : t.draft}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 7. AI MODELS CONFIGURATION */}
          {tab === 'AI_MODELS' && (
            <div className="space-y-6">
              <div className="portal-card rounded-3xl p-6 space-y-2">
                <h1 className="font-display text-2xl font-bold text-zinc-900">{t.aiModels.title}</h1>
                <p className="text-xs text-zinc-500">{t.aiModels.subtitle}</p>
              </div>

              <div className="rounded-3xl bg-gradient-to-r from-fuchsia-50 via-pink-50/70 to-sky-50 border border-fuchsia-200/70 p-5 flex items-start gap-3">
                <Sparkles className="w-5 h-5 text-fuchsia-600 shrink-0 mt-0.5" />
                <div>
                  <div className="text-sm font-bold text-zinc-900">{t.aiModels.bannerTitle}</div>
                  <p className="text-xs text-zinc-600 mt-0.5 leading-relaxed">{t.aiModels.bannerDesc}</p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                {aiModels.map((m) => (
                  <div key={m.id} className="portal-card rounded-3xl p-6 flex flex-col justify-between gap-4">
                    <div className="space-y-3">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-bold">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                        {m.status}
                      </span>
                      <h3 className="font-display text-lg font-bold text-zinc-900">{m.name}</h3>
                      <div className="text-xs text-zinc-500">{m.provider}</div>
                      <div className="space-y-1.5 pt-1">
                        <div className="flex items-center justify-between text-xs font-mono">
                          <span className="text-zinc-500">
                            {t.aiModels.version}: <strong className="text-zinc-900">{m.version}</strong>
                          </span>
                          <span className="font-bold text-emerald-700">{m.accuracyScore}%</span>
                        </div>
                        <div className="w-full h-2 rounded-full bg-zinc-100 overflow-hidden">
                          <div
                            className="h-full rounded-full brand-accent-bar"
                            style={{ width: `${Math.min(100, Number(m.accuracyScore || 90))}%` }}
                          />
                        </div>
                      </div>
                    </div>
                    <div className="flex gap-2 pt-2">
                      <button
                        onClick={() => void handleModelAction(m.id, 'DEPLOY')}
                        className="flex-1 py-2.5 rounded-xl gold-btn font-bold text-xs cursor-pointer"
                      >
                        {t.aiModels.deployBtn}
                      </button>
                      <button
                        onClick={() => void handleModelAction(m.id, 'RETRAIN')}
                        className="flex-1 py-2.5 rounded-xl soft-btn font-bold text-xs cursor-pointer"
                      >
                        {t.aiModels.retrainBtn}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 8. REGIONAL SETTINGS */}
          {tab === 'REGIONS' && (
            <div className="space-y-6">
              <div className="portal-card rounded-3xl p-6 space-y-1">
                <h1 className="font-display text-2xl font-bold text-zinc-900">{t.regions.title}</h1>
                <p className="text-xs text-zinc-500">{t.regions.subtitle}</p>
              </div>

              <div className="portal-card rounded-3xl p-5 overflow-x-auto">
                <table className="w-full text-start text-xs">
                  <thead>
                    <tr className="border-b border-zinc-200 text-zinc-500">
                      <th className="py-2.5 px-2 text-start font-semibold">{t.regions.govCol}</th>
                      <th className="py-2.5 px-2 text-start font-semibold">{t.regions.langCurrencyCol}</th>
                      <th className="py-2.5 px-2 text-start font-semibold">{t.regions.demandCol}</th>
                      <th className="py-2.5 px-2 text-start font-semibold">{t.regions.bannerCol}</th>
                      <th className="py-2.5 px-2 text-start font-semibold">{t.regions.availCol}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100">
                    {regions.map((r) => (
                      <tr key={r.id} className="hover:bg-zinc-50/70">
                        <td className="py-3 px-2 font-bold text-zinc-900">
                          {isAr ? `${r.nameAr} (${r.nameEn})` : `${r.nameEn} (${r.nameAr})`}
                        </td>
                        <td className="py-3 px-2 font-mono text-zinc-600" dir="ltr">
                          {r.language} · {r.currency}
                        </td>
                        <td className="py-3 px-2">
                          <div className="flex items-center gap-2 w-28">
                            <div className="flex-1 h-1.5 rounded-full bg-zinc-100 overflow-hidden">
                              <div
                                className="h-full bg-zinc-900 rounded-full"
                                style={{ width: `${Math.min(100, r.demandIndex || 0)}%` }}
                              />
                            </div>
                            <span className="font-mono text-[11px] tabular-nums">{r.demandIndex}</span>
                          </div>
                        </td>
                        <td className="py-3 px-2 text-zinc-600">{r.localPromoBanner || '—'}</td>
                        <td className="py-3 px-2">
                          <button
                            onClick={() => void handleToggleRegion(r)}
                            className={`px-3 py-1 rounded-full text-[11px] font-bold cursor-pointer ${
                              r.isProductAvailable
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : 'bg-zinc-100 text-zinc-600 border border-zinc-200'
                            }`}
                          >
                            {r.isProductAvailable ? t.regions.available : t.regions.paused}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 9. REPORTS & AUDIT LOGS */}
          {tab === 'REPORTS_AUDIT' && (
            <div className="space-y-6">
              <div className="portal-card rounded-3xl p-6 space-y-1">
                <h1 className="font-display text-2xl font-bold text-zinc-900">{t.reports.title}</h1>
                <p className="text-xs text-zinc-500">{t.reports.subtitle}</p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {reports.map((rep) => (
                  <div key={rep.id} className="portal-card rounded-2xl p-5 space-y-2">
                    <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-zinc-100 text-zinc-700">
                      {rep.category}
                    </span>
                    <h3 className="font-display text-base font-bold text-zinc-900">{rep.title}</h3>
                    <p className="text-xs text-zinc-600 leading-relaxed">{rep.summary}</p>
                  </div>
                ))}
              </div>

              <div className="portal-card rounded-3xl p-6 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <h2 className="font-display text-xl font-bold text-zinc-900">{t.reports.logsTitle}</h2>
                  <div className="relative w-full sm:w-72">
                    <Search className="w-4 h-4 text-zinc-400 absolute top-1/2 -translate-y-1/2 start-3" />
                    <input
                      value={auditSearch}
                      onChange={(e) => setAuditSearch(e.target.value)}
                      placeholder={t.reports.searchPlaceholder}
                      className="w-full ps-9 pe-3 py-2 rounded-xl border border-zinc-200 text-xs"
                    />
                  </div>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-start text-xs">
                    <thead>
                      <tr className="border-b border-zinc-200 text-zinc-500">
                        <th className="py-2 px-2 text-start font-semibold">{t.reports.timeCol}</th>
                        <th className="py-2 px-2 text-start font-semibold">{t.reports.adminCol}</th>
                        <th className="py-2 px-2 text-start font-semibold">{t.reports.actionCol}</th>
                        <th className="py-2 px-2 text-start font-semibold">{t.reports.detailsCol}</th>
                        <th className="py-2 px-2 text-start font-semibold">{t.reports.ipCol}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-100">
                      {auditLogs.map((log) => (
                        <tr key={log.id} className="hover:bg-zinc-50/70">
                          <td className="py-2.5 px-2 text-zinc-500 tabular-nums" dir="ltr">
                            {new Date(log.createdAt).toLocaleString()}
                          </td>
                          <td className="py-2.5 px-2 font-medium text-zinc-800" dir="ltr">
                            {log.adminEmail}
                          </td>
                          <td className="py-2.5 px-2">
                            <span className="px-2 py-0.5 rounded-md bg-fuchsia-50 text-fuchsia-800 font-mono font-bold text-[10px]">
                              {log.action}
                            </span>
                          </td>
                          <td className="py-2.5 px-2 text-zinc-700">{log.details}</td>
                          <td className="py-2.5 px-2 font-mono text-zinc-400" dir="ltr">
                            {log.ipAddress}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
