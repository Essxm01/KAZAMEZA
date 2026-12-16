import {
  CheckCircle2,
  Clock,
  Cloud,
  ExternalLink,
  HardDrive,
  Link2,
  Loader2,
  LogOut,
  Package,
  Plus,
  Search,
  Settings,
  Trash2,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { AuthGate } from './components/AuthGate';
import { PlatformIcon } from './components/PlatformIcon';
import { PlatformLinksModal } from './components/PlatformLinksModal';
import { ProductCard } from './components/ProductCard';
import { ProductDetailModal } from './components/ProductDetailModal';
import { ProductEditorModal } from './components/ProductEditorModal';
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
  normalizeUrl,
  resetLocalDemoProducts,
  saveCloudSettings,
  saveRemotePlatformLinks,
  signOutTeamMember,
  updateProduct,
  updateProductPublished,
} from './services/storage';
import type {
  CloudSettings,
  PlatformLinks,
  Product,
  ProductDraft,
} from './types';

export function App() {
  const [cloudSettings, setCloudSettings] = useState<CloudSettings>(() => loadCloudSettings());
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

  return (
    <div className="min-h-screen flex flex-col bg-[#F4F6F9] text-slate-900">
      {/* Frosted Minimal Header */}
      <header className="sticky top-0 z-30 bg-white/85 backdrop-blur-xl border-b border-slate-200/75">
        <div className="max-w-7xl mx-auto px-3.5 sm:px-6 py-2.5 sm:py-3.5 flex items-center justify-between gap-2.5">
          {/* Personal Brand */}
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-2xl bg-slate-900 text-white flex items-center justify-center shadow-xs shrink-0">
              <Package className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
            <div className="min-w-0">
              <h1 className="text-sm sm:text-lg font-extrabold text-slate-900 leading-tight truncate">
                {cloudSettings.workspaceName}
              </h1>
              <p className="hidden sm:block text-xs text-slate-500">
                مساحتك الشخصية لتجهيز صور ومحتوى منتجاتك والنشر بضغطة واحدة
              </p>
            </div>
          </div>

          {/* Controls */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              title="الإعدادات والمزامنة والنسخ الاحتياطي"
              className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-2xl border text-xs font-bold transition-colors ${
                cloudMode
                  ? 'bg-emerald-50/90 border-emerald-200 text-emerald-800 hover:bg-emerald-100'
                  : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              {cloudMode ? <Cloud className="w-4 h-4 text-emerald-600" /> : <HardDrive className="w-4 h-4 text-slate-500" />}
              <span className="hidden sm:inline">{cloudMode ? 'متزامن' : 'محلي'}</span>
              <Settings className="w-3.5 h-3.5 opacity-70" />
            </button>

            {userEmail && (
              <button
                type="button"
                onClick={() => void handleSignOut()}
                title={`تسجيل الخروج (${userEmail})`}
                className="inline-flex items-center gap-1.5 p-2 sm:px-3 sm:py-2 rounded-2xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-xs font-bold"
              >
                <LogOut className="w-4 h-4" />
                <span className="hidden sm:inline">خروج</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setEditingProduct(null)}
              className="hidden sm:inline-flex md:hidden items-center gap-1.5 px-4 py-2 rounded-2xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-bold shadow-xs transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>إضافة منتج</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-3.5 sm:px-6 pt-4 pb-24 sm:py-6 space-y-4 sm:space-y-5">
        {/* Top Bento Command Row */}
        <section className="grid grid-cols-1 md:grid-cols-12 gap-3 sm:gap-4">
          {/* Bento Tile 1: Status & Progress Overview */}
          <div className="md:col-span-5 bento-card rounded-3xl p-4 sm:p-5 flex flex-col justify-between gap-3.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs sm:text-sm font-extrabold text-slate-800">
                ملخص النشر
              </span>
              <span
                dir="ltr"
                className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-slate-100 text-slate-700 tabular-nums"
              >
                {progressPercent}% مكتمل
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setPublishFilter(publishFilter === 'pending' ? 'all' : 'pending')}
                className={`p-3 rounded-2xl border text-right transition-all ${
                  publishFilter === 'pending'
                    ? 'bg-slate-900 border-slate-900 text-white shadow-xs'
                    : 'bg-slate-50/80 border-slate-200/80 hover:border-slate-300 text-slate-900'
                }`}
              >
                <div className="flex items-center justify-between gap-1 mb-1">
                  <span className={`text-[11px] font-bold ${publishFilter === 'pending' ? 'text-slate-300' : 'text-slate-500'}`}>
                    بانتظار النشر
                  </span>
                  <Clock className={`w-3.5 h-3.5 ${publishFilter === 'pending' ? 'text-amber-300' : 'text-amber-500'}`} />
                </div>
                <div className="text-xl sm:text-2xl font-extrabold tabular-nums leading-none">
                  {pendingCount.toLocaleString('ar-EG')}
                </div>
              </button>

              <button
                type="button"
                onClick={() => setPublishFilter(publishFilter === 'published' ? 'all' : 'published')}
                className={`p-3 rounded-2xl border text-right transition-all ${
                  publishFilter === 'published'
                    ? 'bg-emerald-600 border-emerald-600 text-white shadow-xs'
                    : 'bg-emerald-50/60 border-emerald-200/80 hover:border-emerald-300 text-emerald-950'
                }`}
              >
                <div className="flex items-center justify-between gap-1 mb-1">
                  <span className={`text-[11px] font-bold ${publishFilter === 'published' ? 'text-emerald-100' : 'text-emerald-700'}`}>
                    تم النشر
                  </span>
                  <CheckCircle2 className={`w-3.5 h-3.5 ${publishFilter === 'published' ? 'text-white' : 'text-emerald-600'}`} />
                </div>
                <div className="text-xl sm:text-2xl font-extrabold tabular-nums leading-none">
                  {publishedCount.toLocaleString('ar-EG')}
                </div>
              </button>
            </div>

            <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
              <div
                className="h-full rounded-full bg-emerald-500 transition-all duration-500"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>

          {/* Bento Tile 2: Direct Quick-Launch Social Pages */}
          <div className="md:col-span-4 bento-card rounded-3xl p-4 sm:p-5 flex flex-col justify-between gap-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs sm:text-sm font-extrabold text-slate-800">
                صفحاتك للنشر السريع
              </span>
              <button
                type="button"
                onClick={() => setLinksOpen(true)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-bold transition-colors"
              >
                <Link2 className="w-3 h-3" />
                <span>تعديل الروابط</span>
              </button>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-1 gap-2">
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
                      className={`p-2.5 rounded-2xl border ${platform.borderAccent} ${platform.softSurfaceClass} hover:shadow-xs transition-all flex items-center justify-between gap-2 min-w-0`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className={`w-8 h-8 rounded-xl ${platform.iconBgClass} flex items-center justify-center shrink-0 shadow-2xs`}>
                          <PlatformIcon platform={platform.key} className="w-4 h-4" />
                        </span>
                        <div className="min-w-0">
                          <div className="text-xs font-extrabold text-slate-900 truncate">
                            فتح {platform.label}
                          </div>
                          <div dir="ltr" className="text-[10px] text-slate-500 font-mono truncate">
                            {rawLink.replace(/^https?:\/\//i, '')}
                          </div>
                        </div>
                      </div>
                      <ExternalLink className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                    </a>
                  );
                }

                return (
                  <button
                    key={platform.key}
                    type="button"
                    onClick={() => setLinksOpen(true)}
                    className="p-2.5 rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 hover:bg-slate-100/80 transition-colors flex items-center justify-between gap-2 text-right min-w-0"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="w-8 h-8 rounded-xl bg-slate-200/80 text-slate-500 flex items-center justify-center shrink-0">
                        <PlatformIcon platform={platform.key} className="w-4 h-4" />
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-slate-700 truncate">
                          {platform.label}
                        </div>
                        <div className="text-[10px] text-slate-400 truncate">
                          اضغط لإضافة الرابط
                        </div>
                      </div>
                    </div>
                    <Plus className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  </button>
                );
              })}
            </div>
          </div>

          {/* Bento Tile 3: Primary Add Product CTA (Desktop / Tablet) */}
          <button
            type="button"
            onClick={() => setEditingProduct(null)}
            className="hidden md:flex md:col-span-3 rounded-3xl bg-slate-900 hover:bg-slate-800 active:scale-[0.99] text-white p-5 flex-col justify-between text-right shadow-sm hover:shadow-md transition-all group"
          >
            <div className="flex items-center justify-between w-full">
              <div className="w-11 h-11 rounded-2xl bg-white/15 group-hover:bg-white/20 flex items-center justify-center transition-colors">
                <Plus className="w-6 h-6" />
              </div>
              <span className="text-[11px] font-bold text-slate-300 bg-white/10 px-2.5 py-1 rounded-full">
                جديد
              </span>
            </div>

            <div className="space-y-1">
              <div className="text-lg font-extrabold leading-tight">
                إضافة منتج جديد
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">
                ارفع صور المنتج وجهّز نص إنستجرام وفيسبوك
              </p>
            </div>
          </button>
        </section>

        {/* Bento Search & Filter Strip */}
        <section className="bento-card rounded-3xl p-2.5 sm:p-3 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 sm:gap-3">
          {/* Segmented Filter Pills */}
          <div className="grid grid-cols-3 sm:inline-flex items-center gap-1 p-1 rounded-2xl bg-slate-100/90 border border-slate-200/70">
            <button
              type="button"
              onClick={() => setPublishFilter('all')}
              className={`px-3 py-2 sm:py-1.5 rounded-xl text-xs font-extrabold transition-all text-center ${
                publishFilter === 'all'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              الكل ({products.length.toLocaleString('ar-EG')})
            </button>
            <button
              type="button"
              onClick={() => setPublishFilter('pending')}
              className={`px-3 py-2 sm:py-1.5 rounded-xl text-xs font-extrabold transition-all text-center ${
                publishFilter === 'pending'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              لم يُنشر ({pendingCount.toLocaleString('ar-EG')})
            </button>
            <button
              type="button"
              onClick={() => setPublishFilter('published')}
              className={`px-3 py-2 sm:py-1.5 rounded-xl text-xs font-extrabold transition-all text-center ${
                publishFilter === 'published'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-emerald-700 hover:bg-emerald-50/80'
              }`}
            >
              تم النشر ({publishedCount.toLocaleString('ar-EG')})
            </button>
          </div>

          {/* Search Input */}
          <div className="relative flex-1 sm:max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ابحث باسم المنتج أو النص..."
              className="w-full rounded-2xl border border-slate-200/90 bg-slate-50/70 focus:bg-white pr-10 pl-9 py-2.5 sm:py-2 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-slate-900 focus:border-slate-900 transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="مسح البحث"
                className="absolute left-2.5 top-1/2 -translate-y-1/2 p-1 rounded-full bg-slate-200/70 hover:bg-slate-200 text-slate-600"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </section>

        {error && (
          <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-sm font-semibold">
            {error}
          </div>
        )}

        {/* Product Bento Grid */}
        {loading ? (
          <div className="py-20 flex flex-col items-center justify-center gap-3 text-slate-500">
            <Loader2 className="w-8 h-8 animate-spin text-slate-800" />
            <span className="text-sm font-bold">جاري تحميل منتجاتك...</span>
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="bento-card rounded-3xl border-dashed py-16 px-4 text-center space-y-3">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center">
              <Package className="w-7 h-7" />
            </div>
            <h3 className="text-base font-extrabold text-slate-900">
              {products.length === 0 ? 'لا توجد منتجات بعد' : 'لا توجد منتجات مطابقة'}
            </h3>
            <p className="text-sm text-slate-500 max-w-md mx-auto">
              {products.length === 0
                ? 'اضغط «إضافة منتج جديد» لرفع الصور وكتابة محتوى إنستجرام وفيسبوك.'
                : 'جرّب تغيير الفلتر أو مسح كلمة البحث لعرض منتجاتك.'}
            </p>
            {products.length === 0 && (
              <button
                type="button"
                onClick={() => setEditingProduct(null)}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-bold"
              >
                <Plus className="w-4 h-4" />
                إضافة أول منتج
              </button>
            )}
          </div>
        ) : (
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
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
          </section>
        )}
      </main>

      {/* Footer */}
      <footer className="hidden sm:block border-t border-slate-200/75 bg-white/70 py-4 px-4 text-center text-xs text-slate-500">
        {cloudSettings.workspaceName} — مساحتك الشخصية لإدارة ونشر منتجاتك على إنستجرام وفيسبوك
      </footer>

      {/* Mobile Floating Action Pill (Thumb-friendly centered CTA) */}
      <div className="sm:hidden fixed bottom-4 inset-x-4 z-30 flex justify-center pointer-events-none">
        <button
          type="button"
          onClick={() => setEditingProduct(null)}
          className="pointer-events-auto inline-flex items-center gap-2 px-6 py-3.5 rounded-full bg-slate-900/95 backdrop-blur-md hover:bg-slate-800 active:scale-95 text-white text-sm font-extrabold shadow-[0_10px_28px_rgba(15,23,42,0.3)] transition-all"
        >
          <Plus className="w-5 h-5" />
          <span>إضافة منتج جديد</span>
        </button>
      </div>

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

      {/* Settings Modal */}
      {settingsOpen && (
        <SettingsModal
          settings={cloudSettings}
          productCount={products.length}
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
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div className="bento-card w-full max-w-md rounded-3xl p-6 space-y-4 shadow-2xl">
            <div className="flex items-center gap-3 text-rose-600">
              <div className="w-10 h-10 rounded-2xl bg-rose-50 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <h3 className="font-extrabold text-slate-900 text-base">تأكيد حذف المنتج</h3>
            </div>
            <p className="text-sm text-slate-600 leading-relaxed">
              هل أنت متأكد من حذف المنتج <strong className="text-slate-900">«{deletingProduct.name}»</strong>؟ لا يمكن التراجع عن هذه الخطوة.
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={deleteLoading}
                onClick={() => setDeletingProduct(null)}
                className="px-4 py-2.5 rounded-2xl border border-slate-200 text-slate-700 text-sm font-bold hover:bg-slate-100"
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
