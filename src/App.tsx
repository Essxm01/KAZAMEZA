import {
  CheckCircle2,
  Clock,
  Cloud,
  ExternalLink,
  HardDrive,
  Home,
  LayoutGrid,
  Link2,
  Loader2,
  LogOut,
  Moon,
  Package,
  Plus,
  Search,
  Settings,
  Sun,
  Trash2,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { AuthGate } from './components/AuthGate';
import { PagesView } from './components/PagesView';
import { PlatformIcon } from './components/PlatformIcon';
import { PlatformLinksModal } from './components/PlatformLinksModal';
import { ProductCard } from './components/ProductCard';
import { ProductDetailModal } from './components/ProductDetailModal';
import { ProductEditorModal } from './components/ProductEditorModal';
import { SettingsContent } from './components/SettingsContent';
import { SettingsModal } from './components/SettingsModal';
import { PLATFORMS } from './constants/platforms';
import {
  createProduct,
  deleteProduct,
  exportProductsJson,
  fetchProducts,
  fetchRemotePlatformLinks,
  getCurrentUser,
  importLocalProductsJson,
  isCloudConfigured,
  loadCloudSettings,
  loadThemeMode,
  normalizeUrl,
  resetLocalDemoProducts,
  saveCloudSettings,
  saveRemotePlatformLinks,
  saveThemeMode,
  signOutTeamMember,
  updateProduct,
  updateProductPublished,
} from './services/storage';
import type {
  AppTab,
  CloudSettings,
  PlatformLinks,
  Product,
  ProductDraft,
  ThemeMode,
} from './types';

const NAV_ITEMS: { id: AppTab; label: string; icon: typeof Home }[] = [
  { id: 'home', label: 'الرئيسية', icon: Home },
  { id: 'products', label: 'المنتجات', icon: LayoutGrid },
  { id: 'pages', label: 'صفحاتي', icon: Link2 },
  { id: 'settings', label: 'الإعدادات', icon: Settings },
];

export function App() {
  const [cloudSettings, setCloudSettings] = useState<CloudSettings>(() => loadCloudSettings());
  const [theme, setTheme] = useState<ThemeMode>(() => {
    const initial = loadThemeMode();
    document.documentElement.classList.toggle('dark', initial === 'dark');
    return initial;
  });
  const [activeTab, setActiveTab] = useState<AppTab>('home');

  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [authChecked, setAuthChecked] = useState(false);
  const [userEmail, setUserEmail] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [publishFilter, setPublishFilter] = useState<'all' | 'pending' | 'published'>('all');

  const [activeProductId, setActiveProductId] = useState<string | null>(null);
  const [editingProduct, setEditingProduct] = useState<Product | null | undefined>(undefined);
  const [deletingProduct, setDeletingProduct] = useState<Product | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [linksOpen, setLinksOpen] = useState(false);

  const cloudMode = isCloudConfigured(cloudSettings);
  const needsAuth = cloudMode && cloudSettings.requireAuth && !userEmail;

  const handleChangeTheme = (next: ThemeMode) => {
    setTheme(next);
    saveThemeMode(next);
  };

  const loadWorkspace = useCallback(async (settings: CloudSettings) => {
    setLoading(true);
    setError(null);
    try {
      if (isCloudConfigured(settings) && settings.requireAuth) {
        const user = await getCurrentUser(settings);
        setUserEmail(user?.email ?? null);
        setAuthChecked(true);
        if (!user) {
          setProducts([]);
          setLoading(false);
          return;
        }
      } else {
        setUserEmail(null);
        setAuthChecked(true);
      }

      const [list, remoteLinks] = await Promise.all([
        fetchProducts(settings),
        fetchRemotePlatformLinks(settings),
      ]);
      setProducts(list);
      if (remoteLinks) {
        setCloudSettings((prev) => {
          const merged = { ...prev, platformLinks: remoteLinks };
          saveCloudSettings(merged);
          return merged;
        });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تحميل المنتجات.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function init() {
      try {
        if (isCloudConfigured(cloudSettings) && cloudSettings.requireAuth) {
          const user = await getCurrentUser(cloudSettings);
          if (cancelled) return;
          setUserEmail(user?.email ?? null);
          setAuthChecked(true);
          if (!user) {
            setProducts([]);
            setLoading(false);
            return;
          }
        } else {
          setUserEmail(null);
          setAuthChecked(true);
        }

        const [list, remoteLinks] = await Promise.all([
          fetchProducts(cloudSettings),
          fetchRemotePlatformLinks(cloudSettings),
        ]);
        if (cancelled) return;
        setProducts(list);
        if (remoteLinks) {
          const merged = { ...cloudSettings, platformLinks: remoteLinks };
          saveCloudSettings(merged);
          setCloudSettings((prev) => ({ ...prev, platformLinks: remoteLinks }));
        }
      } catch (err) {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : 'تعذر تحميل المنتجات.');
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void init();
    return () => {
      cancelled = true;
    };
    // Run on mount and when cloud connection credentials/auth mode change
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cloudSettings.supabaseUrl, cloudSettings.supabaseAnonKey, cloudSettings.requireAuth]);

  useEffect(() => {
    document.title = `${cloudSettings.workspaceName} | مساحتك الشخصية`;
  }, [cloudSettings.workspaceName]);

  const activeProduct = useMemo(
    () => products.find((p) => p.id === activeProductId) ?? null,
    [products, activeProductId],
  );

  const publishedCount = useMemo(
    () => products.filter((p) => p.isPublished).length,
    [products],
  );
  const pendingCount = products.length - publishedCount;
  const progressPercent = products.length > 0 ? Math.round((publishedCount / products.length) * 100) : 0;

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      if (publishFilter === 'published' && !p.isPublished) return false;
      if (publishFilter === 'pending' && p.isPublished) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.notes.toLowerCase().includes(q) ||
        PLATFORMS.some((platform) => p.content[platform.key].toLowerCase().includes(q))
      );
    });
  }, [products, searchQuery, publishFilter]);

  const handleSaveProduct = async (draft: ProductDraft, existingId?: string) => {
    if (existingId) {
      const updated = await updateProduct(existingId, draft, cloudSettings);
      setProducts((prev) => prev.map((p) => (p.id === existingId ? updated : p)));
    } else {
      const created = await createProduct(draft, cloudSettings);
      setProducts((prev) => [created, ...prev]);
      setActiveProductId(created.id);
    }
  };

  const handleToggleProductPublished = async (product: Product) => {
    setError(null);
    try {
      const updated = await updateProductPublished(
        product.id,
        !product.isPublished,
        cloudSettings,
      );
      setProducts((prev) => prev.map((p) => (p.id === product.id ? updated : p)));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تحديث حالة النشر.');
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingProduct) return;
    setDeleteLoading(true);
    try {
      await deleteProduct(deletingProduct, cloudSettings);
      setProducts((prev) => prev.filter((p) => p.id !== deletingProduct.id));
      if (activeProductId === deletingProduct.id) {
        setActiveProductId(null);
      }
      setDeletingProduct(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر حذف المنتج.');
    } finally {
      setDeleteLoading(false);
    }
  };

  const handleSaveSettings = async (next: CloudSettings) => {
    saveCloudSettings(next);
    setLoading(true);
    setError(null);
    setCloudSettings(next);
  };

  const handleSavePlatformLinks = async (nextLinks: PlatformLinks) => {
    const updatedSettings: CloudSettings = {
      ...cloudSettings,
      platformLinks: nextLinks,
    };
    saveCloudSettings(updatedSettings);
    setCloudSettings(updatedSettings);
    await saveRemotePlatformLinks(updatedSettings, nextLinks);
  };

  const handleSignOut = async () => {
    await signOutTeamMember(cloudSettings);
    setUserEmail(null);
    setProducts([]);
  };

  if (authChecked && needsAuth) {
    return (
      <>
        <AuthGate
          settings={cloudSettings}
          onSuccess={() => void loadWorkspace(cloudSettings)}
          onOpenSettings={() => setSettingsOpen(true)}
        />
        {settingsOpen && (
          <SettingsModal
            settings={cloudSettings}
            productCount={products.length}
            theme={theme}
            onChangeTheme={handleChangeTheme}
            onClose={() => setSettingsOpen(false)}
            onSaveSettings={handleSaveSettings}
            onExportJson={() => exportProductsJson(products)}
            onImportJson={(txt) => setProducts(importLocalProductsJson(txt))}
            onResetDemo={() => setProducts(resetLocalDemoProducts())}
          />
        )}
      </>
    );
  }

  const renderSearchAndFilterBar = (showFilterPills = true) => (
    <div className="space-y-3">
      <div className="relative">
        <Search className="w-4 h-4 text-slate-400 absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="search"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="ابحث في منتجاتك..."
          className="w-full rounded-[18px] bg-white dark:bg-[#171a21] border border-black/5 dark:border-white/10 shadow-[0_2px_10px_rgba(15,23,42,0.03)] pr-11 pl-10 py-3 text-base sm:text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#FF4D00] transition-all"
        />
        {searchQuery && (
          <button
            type="button"
            onClick={() => setSearchQuery('')}
            aria-label="مسح البحث"
            className="absolute left-3 top-1/2 -translate-y-1/2 p-1 rounded-full bg-slate-200/80 dark:bg-slate-700 text-slate-600 dark:text-slate-300"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {showFilterPills && (
        <div className="flex items-center gap-1.5 p-1 rounded-2xl bg-slate-200/60 dark:bg-[#171a21] border border-black/[0.04] dark:border-white/5">
          <button
            type="button"
            onClick={() => setPublishFilter('all')}
            className={`flex-1 py-2 px-3 rounded-xl text-xs font-extrabold transition-all ${
              publishFilter === 'all'
                ? 'bg-white dark:bg-[#232833] text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            الكل ({products.length.toLocaleString('ar-EG')})
          </button>
          <button
            type="button"
            onClick={() => setPublishFilter('pending')}
            className={`flex-1 py-2 px-3 rounded-xl text-xs font-extrabold transition-all ${
              publishFilter === 'pending'
                ? 'bg-[#FF4D00] text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            لم يُنشر ({pendingCount.toLocaleString('ar-EG')})
          </button>
          <button
            type="button"
            onClick={() => setPublishFilter('published')}
            className={`flex-1 py-2 px-3 rounded-xl text-xs font-extrabold transition-all ${
              publishFilter === 'published'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50/70 dark:hover:bg-emerald-950/30'
            }`}
          >
            تم النشر ({publishedCount.toLocaleString('ar-EG')})
          </button>
        </div>
      )}
    </div>
  );

  const renderProductGrid = () => {
    if (loading) {
      return (
        <div className="py-20 flex flex-col items-center justify-center gap-3 text-slate-500 dark:text-slate-400">
          <Loader2 className="w-8 h-8 animate-spin text-[#FF4D00]" />
          <span className="text-sm font-bold">جاري تحميل منتجاتك...</span>
        </div>
      );
    }

    if (filteredProducts.length === 0) {
      return (
        <div className="bento-card rounded-[24px] border-dashed py-14 px-4 text-center space-y-3">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-orange-50 dark:bg-orange-950/50 text-[#FF4D00] flex items-center justify-center">
            <Package className="w-7 h-7" />
          </div>
          <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
            {products.length === 0 ? 'لا توجد منتجات بعد' : 'لا توجد منتجات مطابقة'}
          </h3>
          <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            {products.length === 0
              ? 'اضغط «+» لإضافة أول منتج وتجهيز صوره ونصوص إنستجرام وفيسبوك.'
              : 'جرّب تغيير الفلتر أو مسح كلمة البحث لعرض منتجاتك.'}
          </p>
          {products.length === 0 && (
            <button
              type="button"
              onClick={() => setEditingProduct(null)}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-gradient-to-l from-[#FF5500] to-[#F43F00] text-white text-sm font-extrabold shadow-md"
            >
              <Plus className="w-4 h-4" />
              إضافة أول منتج
            </button>
          )}
        </div>
      );
    }

    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredProducts.map((product) => (
          <ProductCard
            key={product.id}
            product={product}
            onOpen={(p) => setActiveProductId(p.id)}
            onEdit={(p) => setEditingProduct(p)}
            onDelete={(p) => setDeletingProduct(p)}
            onTogglePublished={handleToggleProductPublished}
          />
        ))}
      </div>
    );
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F3F4F6] dark:bg-[#0e1015] text-slate-900 dark:text-slate-100 pb-24 md:pb-8">
      {/* Desktop Top Navigation Bar */}
      <header className="hidden md:block sticky top-0 z-30 bg-white/90 dark:bg-[#171a21]/90 backdrop-blur-xl border-b border-black/5 dark:border-white/10">
        <div className="max-w-7xl mx-auto px-6 py-3 flex items-center justify-between gap-4">
          {/* Brand */}
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-[#FF5A00] to-[#EE3B00] text-white flex items-center justify-center shadow-[0_6px_16px_-4px_rgba(255,77,0,0.45)] shrink-0">
              <Package className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h1 className="text-base font-black text-slate-900 dark:text-white leading-tight truncate">
                {cloudSettings.workspaceName}
              </h1>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                مساحتك الشخصية لإنستجرام وفيسبوك
              </p>
            </div>
          </div>

          {/* Center Pill Tabs */}
          <nav className="inline-flex items-center gap-1 p-1 rounded-2xl bg-[#F3F4F6] dark:bg-[#21252d]">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-extrabold transition-all ${
                    isActive
                      ? 'bg-white dark:bg-[#171a21] text-[#FF4D00] shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Right Controls */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => handleChangeTheme(theme === 'dark' ? 'light' : 'dark')}
              title={theme === 'dark' ? 'التبديل للوضع الفاتح' : 'التبديل للوضع الليلي'}
              className="p-2.5 rounded-2xl bg-[#F3F4F6] dark:bg-[#21252d] text-slate-700 dark:text-slate-200 hover:bg-slate-200/80 dark:hover:bg-slate-700 transition-colors"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('settings')}
              title={cloudMode ? 'متزامن مع Supabase' : 'تخزين محلي'}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-2xl text-xs font-bold border transition-colors ${
                cloudMode
                  ? 'bg-emerald-50/90 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-900 text-emerald-700 dark:text-emerald-300'
                  : 'bg-[#F3F4F6] dark:bg-[#21252d] border-transparent text-slate-600 dark:text-slate-300'
              }`}
            >
              {cloudMode ? <Cloud className="w-3.5 h-3.5" /> : <HardDrive className="w-3.5 h-3.5" />}
              <span>{cloudMode ? 'متزامن' : 'محلي'}</span>
            </button>

            <button
              type="button"
              onClick={() => setEditingProduct(null)}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-2xl bg-gradient-to-l from-[#FF5500] to-[#F43F00] hover:from-[#EB4E00] hover:to-[#DC3800] text-white text-xs font-extrabold shadow-[0_6px_16px_-4px_rgba(255,77,0,0.45)] transition-all"
            >
              <Plus className="w-4 h-4" />
              <span>منتج جديد</span>
            </button>
          </div>
        </div>
      </header>

      {/* TAB 1: HOME (Orange Curved Hero + Pull-up Bento Sheet inspired by Screenshots 1, 3, 4) */}
      {activeTab === 'home' && (
        <div className="flex-1 flex flex-col">
          {/* Signature Orange Gradient Hero */}
          <section className="relative bg-gradient-to-b from-[#FF5500] via-[#FA4505] to-[#ED3900] text-white pt-4 sm:pt-7 pb-12 sm:pb-14 overflow-hidden">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-5 relative z-10">
              {/* Mobile Header inside Orange Hero */}
              <div className="flex md:hidden items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-9 h-9 rounded-2xl bg-white/20 backdrop-blur-md flex items-center justify-center shrink-0">
                    <Package className="w-5 h-5 text-white" />
                  </div>
                  <div className="min-w-0">
                    <h1 className="text-sm font-black truncate">{cloudSettings.workspaceName}</h1>
                    <p className="text-[10px] text-white/80 font-semibold">مساحتك الشخصية</p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleChangeTheme(theme === 'dark' ? 'light' : 'dark')}
                    aria-label="تبديل المظهر"
                    className="p-2 rounded-full bg-white/15 hover:bg-white/25 backdrop-blur-md text-white transition-colors"
                  >
                    {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('settings')}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-white/15 backdrop-blur-md text-[11px] font-bold"
                  >
                    {cloudMode ? <Cloud className="w-3.5 h-3.5" /> : <HardDrive className="w-3.5 h-3.5" />}
                    <span>{cloudMode ? 'متزامن' : 'محلي'}</span>
                  </button>
                </div>
              </div>

              {/* Hero Filter Pills (Modeled after Screenshot 3 top pills) */}
              <div className="flex items-center justify-center gap-2 overflow-x-auto pb-0.5">
                <button
                  type="button"
                  onClick={() => setPublishFilter('all')}
                  className={`px-4 py-1.5 rounded-full text-xs font-extrabold transition-all shrink-0 ${
                    publishFilter === 'all'
                      ? 'bg-white/25 ring-1 ring-white text-white shadow-xs'
                      : 'text-white/80 hover:text-white hover:bg-white/10'
                  }`}
                >
                  الكل ({products.length.toLocaleString('ar-EG')})
                </button>
                <button
                  type="button"
                  onClick={() => setPublishFilter('pending')}
                  className={`px-4 py-1.5 rounded-full text-xs font-extrabold transition-all shrink-0 ${
                    publishFilter === 'pending'
                      ? 'bg-white/25 ring-1 ring-white text-white shadow-xs'
                      : 'text-white/80 hover:text-white hover:bg-white/10'
                  }`}
                >
                  بانتظار النشر ({pendingCount.toLocaleString('ar-EG')})
                </button>
                <button
                  type="button"
                  onClick={() => setPublishFilter('published')}
                  className={`px-4 py-1.5 rounded-full text-xs font-extrabold transition-all shrink-0 ${
                    publishFilter === 'published'
                      ? 'bg-white/25 ring-1 ring-white text-white shadow-xs'
                      : 'text-white/80 hover:text-white hover:bg-white/10'
                  }`}
                >
                  تم النشر ({publishedCount.toLocaleString('ar-EG')})
                </button>
              </div>

              {/* Big Hero Metric */}
              <div className="text-center space-y-1 pb-2">
                <div className="text-xs font-bold text-white/85">
                  {publishFilter === 'published'
                    ? 'المنتجات المنشورة بنجاح'
                    : publishFilter === 'pending'
                      ? 'المنتجات المتبقية للنشر'
                      : 'إنجاز النشر الكلي'}
                </div>
                <div className="text-4xl sm:text-5xl font-black tracking-tight tabular-nums flex items-baseline justify-center gap-2">
                  <span>
                    {publishFilter === 'published'
                      ? publishedCount.toLocaleString('ar-EG')
                      : publishFilter === 'pending'
                        ? pendingCount.toLocaleString('ar-EG')
                        : `${publishedCount.toLocaleString('ar-EG')} / ${products.length.toLocaleString('ar-EG')}`}
                  </span>
                  <span className="text-base sm:text-lg font-bold text-white/80">منتج</span>
                </div>
                <div className="text-xs font-semibold text-white/80 tabular-nums">
                  نسبة الإنجاز: {progressPercent}% — جاهز للنسخ والنشر على إنستجرام وفيسبوك
                </div>
              </div>
            </div>

            {/* Subtle Glowing Decorative Wave Curve (just like Screenshot 3/4) */}
            <svg
              viewBox="0 0 1200 120"
              preserveAspectRatio="none"
              aria-hidden="true"
              className="absolute bottom-0 inset-x-0 w-full h-16 pointer-events-none opacity-30"
            >
              <path
                d="M0,78 C240,65 420,45 680,42 C880,40 1040,26 1200,18 L1200,120 L0,120 Z"
                fill="rgba(255,255,255,0.22)"
              />
              <path
                d="M0,78 C240,65 420,45 680,42 C880,40 1040,26 1200,18"
                fill="none"
                stroke="#ffffff"
                strokeWidth="3"
              />
            </svg>
          </section>

          {/* Pull-Up Rounded Bento Sheet */}
          <div className="relative z-10 -mt-6 rounded-t-[28px] bg-[#F3F4F6] dark:bg-[#0e1015] flex-1">
            <div className="max-w-7xl mx-auto px-3.5 sm:px-6 pt-3 pb-6 space-y-4">
              {/* Signature Sheet Handle Pill */}
              <div className="w-10 h-1 rounded-full bg-slate-300/90 dark:bg-slate-700 mx-auto" />

              {/* 2-Column Side-by-Side Bento Summary Cards + Social Pages Strip */}
              <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                {/* Stat Card 1: Pending */}
                <button
                  type="button"
                  onClick={() => setPublishFilter(publishFilter === 'pending' ? 'all' : 'pending')}
                  className={`bento-card rounded-[22px] p-3.5 sm:p-4 text-right transition-all flex flex-col justify-between gap-2 ${
                    publishFilter === 'pending' ? 'ring-2 ring-[#FF4D00]' : 'hover:border-slate-300/80'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 w-full">
                    <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
                      بانتظار النشر
                    </span>
                    <span className="w-8 h-8 rounded-full bg-orange-50 dark:bg-orange-950/60 text-[#FF4D00] flex items-center justify-center shrink-0">
                      <Clock className="w-4 h-4" />
                    </span>
                  </div>
                  <div className="text-2xl font-black text-slate-900 dark:text-white tabular-nums">
                    {pendingCount.toLocaleString('ar-EG')}
                  </div>
                </button>

                {/* Stat Card 2: Published */}
                <button
                  type="button"
                  onClick={() => setPublishFilter(publishFilter === 'published' ? 'all' : 'published')}
                  className={`bento-card rounded-[22px] p-3.5 sm:p-4 text-right transition-all flex flex-col justify-between gap-2 ${
                    publishFilter === 'published' ? 'ring-2 ring-emerald-500' : 'hover:border-slate-300/80'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 w-full">
                    <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
                      تم النشر
                    </span>
                    <span className="w-8 h-8 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                      <CheckCircle2 className="w-4 h-4" />
                    </span>
                  </div>
                  <div className="flex items-baseline gap-2">
                    <span className="text-2xl font-black text-slate-900 dark:text-white tabular-nums">
                      {publishedCount.toLocaleString('ar-EG')}
                    </span>
                    <span dir="ltr" className="text-[11px] font-extrabold text-emerald-600 dark:text-emerald-400 tabular-nums">
                      {progressPercent}%
                    </span>
                  </div>
                </button>

                {/* Direct Quick Launch Cards: Instagram & Facebook */}
                {PLATFORMS.map((platform) => {
                  const rawLink = cloudSettings.platformLinks[platform.key]?.trim() || '';
                  const pageUrl = rawLink ? normalizeUrl(rawLink) : '';

                  if (pageUrl) {
                    return (
                      <a
                        key={platform.key}
                        href={pageUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="bento-card rounded-[22px] p-3.5 sm:p-4 flex flex-col justify-between gap-2 hover:shadow-md transition-all"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-extrabold text-slate-900 dark:text-white">
                            صفحة {platform.label}
                          </span>
                          <span className={`w-8 h-8 rounded-full ${platform.iconBgClass} flex items-center justify-center shrink-0`}>
                            <PlatformIcon platform={platform.key} className="w-4 h-4" />
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-1 text-[11px] font-bold text-[#FF4D00]">
                          <span className="truncate">فتح الصفحة الآن</span>
                          <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                        </div>
                      </a>
                    );
                  }

                  return (
                    <button
                      key={platform.key}
                      type="button"
                      onClick={() => setLinksOpen(true)}
                      className="bento-card rounded-[22px] p-3.5 sm:p-4 flex flex-col justify-between gap-2 text-right hover:border-[#FF4D00]/40 transition-all"
                    >
                      <div className="flex items-center justify-between gap-2 w-full">
                        <span className="text-xs font-extrabold text-slate-700 dark:text-slate-200">
                          {platform.label}
                        </span>
                        <span className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-400 flex items-center justify-center shrink-0">
                          <PlatformIcon platform={platform.key} className="w-4 h-4" />
                        </span>
                      </div>
                      <div className="text-[11px] font-bold text-slate-400 dark:text-slate-500">
                        + أضف رابط صفحتك
                      </div>
                    </button>
                  );
                })}
              </section>

              {/* Search Bar */}
              {renderSearchAndFilterBar(false)}

              {error && (
                <div className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-900 text-rose-800 dark:text-rose-200 text-sm font-semibold">
                  {error}
                </div>
              )}

              {/* Product Grid */}
              {renderProductGrid()}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: PRODUCTS (Modeled after Screenshot 9 "العمليات") */}
      {activeTab === 'products' && (
        <main className="flex-1 max-w-7xl w-full mx-auto px-3.5 sm:px-6 pt-5 pb-6 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-2xl font-black text-slate-900 dark:text-white">المنتجات</h2>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setLinksOpen(true)}
                className="p-2.5 rounded-full bg-white dark:bg-[#171a21] border border-black/5 dark:border-white/10 text-slate-700 dark:text-slate-200 shadow-xs"
                title="روابط الصفحات"
              >
                <Link2 className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setEditingProduct(null)}
                className="p-2.5 rounded-full bg-[#181A1F] dark:bg-white text-white dark:text-slate-900 shadow-xs"
                title="إضافة منتج جديد"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
          </div>

          {renderSearchAndFilterBar(true)}

          {error && (
            <div className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-900 text-rose-800 dark:text-rose-200 text-sm font-semibold">
              {error}
            </div>
          )}

          {renderProductGrid()}
        </main>
      )}

      {/* TAB 3: PAGES (Dedicated Instagram & Facebook Links Hub) */}
      {activeTab === 'pages' && (
        <main className="flex-1 max-w-4xl w-full mx-auto px-3.5 sm:px-6 pt-5 pb-6">
          <PagesView
            key={`${cloudSettings.platformLinks.instagram}::${cloudSettings.platformLinks.facebook}`}
            links={cloudSettings.platformLinks}
            onSave={handleSavePlatformLinks}
          />
        </main>
      )}

      {/* TAB 4: SETTINGS (Modeled after Screenshots 14, 15, 16) */}
      {activeTab === 'settings' && (
        <main className="flex-1 max-w-3xl w-full mx-auto px-3.5 sm:px-6 pt-5 pb-6 space-y-4">
          <div className="flex items-center justify-between px-1">
            <h2 className="text-2xl font-black text-slate-900 dark:text-white">الإعدادات</h2>
            {userEmail && (
              <button
                type="button"
                onClick={() => void handleSignOut()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400 text-xs font-extrabold"
              >
                <LogOut className="w-4 h-4" />
                <span>تسجيل الخروج</span>
              </button>
            )}
          </div>

          <SettingsContent
            settings={cloudSettings}
            productCount={products.length}
            theme={theme}
            onChangeTheme={handleChangeTheme}
            onSaveSettings={handleSaveSettings}
            onExportJson={() => exportProductsJson(products)}
            onImportJson={(txt) => setProducts(importLocalProductsJson(txt))}
            onResetDemo={() => setProducts(resetLocalDemoProducts())}
          />
        </main>
      )}

      {/* Mobile Floating Circular Orange "+" Button (Exact position & feel from Screenshots 1, 3, 9) */}
      <button
        type="button"
        onClick={() => setEditingProduct(null)}
        aria-label="إضافة منتج جديد"
        className="md:hidden fixed left-4 bottom-20 z-30 w-14 h-14 rounded-full bg-gradient-to-br from-[#FF5A00] to-[#EE3B00] hover:from-[#EB4E00] hover:to-[#DC3800] active:scale-95 text-white flex items-center justify-center shadow-[0_10px_25px_rgba(255,77,0,0.45)] transition-transform"
      >
        <Plus className="w-7 h-7 stroke-[2.5]" />
      </button>

      {/* Mobile Bottom Navigation Bar (Modeled after Screenshots 1, 9, 10, 11) */}
      <nav
        aria-label="التنقل الرئيسي"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 dark:bg-[#171a21]/95 backdrop-blur-xl border-t border-black/5 dark:border-white/10 safe-bottom"
      >
        <div className="grid grid-cols-4 px-2 py-1.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-2xl transition-colors ${
                  isActive
                    ? 'text-[#FF4D00]'
                    : 'text-slate-400 dark:text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
                }`}
              >
                <Icon className={`w-5 h-5 ${isActive ? 'stroke-[2.5]' : 'stroke-[1.9]'}`} />
                <span className={`text-[11px] ${isActive ? 'font-extrabold' : 'font-semibold'}`}>
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Product Detail Modal */}
      {activeProduct && (
        <ProductDetailModal
          key={activeProduct.id}
          product={activeProduct}
          platformLinks={cloudSettings.platformLinks}
          onClose={() => setActiveProductId(null)}
          onEdit={(p) => {
            setActiveProductId(null);
            setEditingProduct(p);
          }}
          onOpenPlatformLinks={() => setLinksOpen(true)}
        />
      )}

      {/* Product Add/Edit Modal */}
      {editingProduct !== undefined && (
        <ProductEditorModal
          initialProduct={editingProduct}
          cloudSettings={cloudSettings}
          onClose={() => setEditingProduct(undefined)}
          onSave={handleSaveProduct}
        />
      )}

      {/* Fixed Platform Links Modal */}
      {linksOpen && (
        <PlatformLinksModal
          links={cloudSettings.platformLinks}
          onClose={() => setLinksOpen(false)}
          onSave={handleSavePlatformLinks}
        />
      )}

      {/* Settings Modal (used when triggered outside Settings tab, e.g. AuthGate) */}
      {settingsOpen && (
        <SettingsModal
          settings={cloudSettings}
          productCount={products.length}
          theme={theme}
          onChangeTheme={handleChangeTheme}
          onClose={() => setSettingsOpen(false)}
          onSaveSettings={handleSaveSettings}
          onExportJson={() => exportProductsJson(products)}
          onImportJson={(txt) => setProducts(importLocalProductsJson(txt))}
          onResetDemo={() => setProducts(resetLocalDemoProducts())}
        />
      )}

      {/* Delete Confirmation Dialog */}
      {deletingProduct && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="تأكيد حذف المنتج"
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div className="bento-card w-full max-w-md rounded-[28px] p-6 space-y-4 shadow-2xl">
            <div className="flex items-center gap-3 text-rose-600 dark:text-rose-400">
              <div className="w-10 h-10 rounded-2xl bg-rose-50 dark:bg-rose-950/60 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <h3 className="font-extrabold text-slate-900 dark:text-white text-base">
                تأكيد حذف المنتج
              </h3>
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              هل أنت متأكد من حذف المنتج{' '}
              <strong className="text-slate-900 dark:text-white">«{deletingProduct.name}»</strong>؟ لا يمكن التراجع عن هذه الخطوة.
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={deleteLoading}
                onClick={() => setDeletingProduct(null)}
                className="px-4 py-2.5 rounded-2xl bg-[#F3F4F6] dark:bg-[#21252d] text-slate-700 dark:text-slate-200 text-sm font-bold hover:bg-slate-200 dark:hover:bg-slate-700"
              >
                إلغاء
              </button>
              <button
                type="button"
                disabled={deleteLoading}
                onClick={() => void handleConfirmDelete()}
                className="px-5 py-2.5 rounded-2xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-extrabold disabled:opacity-60"
              >
                {deleteLoading ? 'جاري الحذف...' : 'نعم، احذف المنتج'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
