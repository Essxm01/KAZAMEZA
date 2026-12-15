import {
  Cloud,
  HardDrive,
  Link2,
  Loader2,
  LogOut,
  Package,
  Plus,
  Search,
  Settings,
  Trash2,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { AuthGate } from './components/AuthGate';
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
    document.title = `${cloudSettings.workspaceName} | محتوى السوشيال ميديا`;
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

  const configuredLinksCount = useMemo(
    () => PLATFORMS.filter((p) => cloudSettings.platformLinks[p.key].trim().length > 0).length,
    [cloudSettings.platformLinks],
  );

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
    <div className="min-h-screen flex flex-col bg-white text-slate-900">
      {/* Clean White Header */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-3.5 sm:px-6 py-2.5 sm:py-3.5 flex items-center justify-between gap-2.5">
          {/* Brand */}
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl sm:rounded-2xl bg-slate-900 text-white flex items-center justify-center shadow-xs shrink-0">
              <Package className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
            <div className="min-w-0">
              <h1 className="text-sm sm:text-lg font-extrabold text-slate-900 leading-tight truncate">
                {cloudSettings.workspaceName}
              </h1>
              <p className="hidden sm:block text-xs text-slate-500">
                اختر المنتج ← حمّل صوره ← انسخ محتوى كل منصة وانشر مباشرة
              </p>
            </div>
          </div>

          {/* Controls */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setLinksOpen(true)}
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-xs sm:text-sm font-bold transition-colors"
            >
              <Link2 className="w-4 h-4 text-slate-600" />
              <span className="hidden sm:inline">روابط المنصات</span>
              <span className="sm:hidden">الروابط</span>
              <span dir="ltr" className="tabular-nums">({configuredLinksCount}/{PLATFORMS.length})</span>
            </button>

            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              title="إعدادات السحابة والنسخ الاحتياطي"
              className={`inline-flex items-center gap-1.5 p-2 sm:px-3 sm:py-2 rounded-xl border text-xs font-bold transition-colors ${
                cloudMode
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-emerald-100'
                  : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              {cloudMode ? <Cloud className="w-4 h-4" /> : <HardDrive className="w-4 h-4" />}
              <Settings className="w-3.5 h-3.5 hidden sm:inline" />
            </button>

            {userEmail && (
              <button
                type="button"
                onClick={() => void handleSignOut()}
                title={`تسجيل الخروج (${userEmail})`}
                className="inline-flex items-center gap-1.5 p-2 sm:px-3 sm:py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-xs font-bold"
              >
                <LogOut className="w-4 h-4" />
                <span className="hidden sm:inline">خروج</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setEditingProduct(null)}
              className="hidden sm:inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-bold shadow-xs transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>إضافة منتج جديد</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-3.5 sm:px-6 pt-4 pb-24 sm:py-6 space-y-4 sm:space-y-6">
        {/* Mobile 1-line helper */}
        <p className="sm:hidden text-xs text-slate-600 bg-slate-50 border border-slate-200/80 rounded-xl px-3 py-2 text-center font-medium">
          اضغط على المنتج ← اسحب الصور ← انسخ نص كل منصة
        </p>

        {/* Simple Count + Filter + Search Strip */}
        <section className="bg-white rounded-2xl border border-slate-200 p-3 sm:p-4 flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3 sm:gap-4">
          <div className="flex flex-wrap items-center justify-between sm:justify-start gap-2.5">
            <div className="px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 flex items-center gap-2">
              <Package className="w-4 h-4 text-slate-700" />
              <span className="text-xs sm:text-sm font-bold text-slate-700">المنتجات:</span>
              <span className="text-sm sm:text-base font-extrabold text-slate-900 tabular-nums">
                {products.length.toLocaleString('ar-EG')}
              </span>
            </div>

            <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-100 border border-slate-200">
              <button
                type="button"
                onClick={() => setPublishFilter('all')}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition-colors ${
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
                className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition-colors ${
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
                className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                  publishFilter === 'published'
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'text-emerald-700 hover:bg-emerald-50'
                }`}
              >
                تم النشر ({publishedCount.toLocaleString('ar-EG')})
              </button>
            </div>
          </div>

          <div className="relative flex-1 lg:max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ابحث باسم المنتج..."
              className="w-full rounded-xl border border-slate-200 bg-white pr-10 pl-4 py-2.5 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-slate-900 focus:border-slate-900"
            />
          </div>
        </section>

        {error && (
          <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-sm font-semibold">
            {error}
          </div>
        )}

        {/* Product Grid */}
        {loading ? (
          <div className="py-20 flex flex-col items-center justify-center gap-3 text-slate-500">
            <Loader2 className="w-8 h-8 animate-spin text-slate-800" />
            <span className="text-sm font-bold">جاري تحميل المنتجات...</span>
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="bg-white rounded-3xl border border-dashed border-slate-300 py-16 px-4 text-center space-y-3">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center">
              <Package className="w-7 h-7" />
            </div>
            <h3 className="text-base font-extrabold text-slate-900">
              {products.length === 0 ? 'لا توجد منتجات بعد' : 'لا توجد منتجات مطابقة'}
            </h3>
            <p className="text-sm text-slate-500 max-w-md mx-auto">
              {products.length === 0
                ? 'اضغط «إضافة منتج جديد» لرفع الصور وكتابة محتوى إنستجرام وفيسبوك.'
                : 'جرّب تغيير الفلتر أو مسح كلمة البحث لعرض المنتجات.'}
            </p>
            {products.length === 0 && (
              <button
                type="button"
                onClick={() => setEditingProduct(null)}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-bold"
              >
                <Plus className="w-4 h-4" />
                إضافة أول منتج
              </button>
            )}
          </div>
        ) : (
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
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
      <footer className="hidden sm:block border-t border-slate-200 bg-white py-4 px-4 text-center text-xs text-slate-500">
        {cloudSettings.workspaceName} — اختر أي منتج لتحميل صوره ونسخ محتوى المنصات الجاهز للنشر
      </footer>

      {/* Mobile Floating Action Button (thumb-friendly) */}
      <button
        type="button"
        onClick={() => setEditingProduct(null)}
        className="sm:hidden fixed bottom-5 left-4 z-30 inline-flex items-center gap-2 px-5 py-3.5 rounded-2xl bg-slate-900 hover:bg-slate-800 active:scale-95 text-white text-sm font-extrabold shadow-xl transition-all"
      >
        <Plus className="w-5 h-5" />
        <span>إضافة منتج</span>
      </button>

      {/* Product Handover Modal */}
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
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="bg-white w-full max-w-md rounded-2xl border border-slate-200 shadow-xl p-6 space-y-4">
            <div className="flex items-center gap-3 text-rose-600">
              <div className="w-10 h-10 rounded-xl bg-rose-50 flex items-center justify-center shrink-0">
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
                className="px-4 py-2 rounded-xl border border-slate-300 text-slate-700 text-sm font-bold hover:bg-slate-100"
              >
                إلغاء
              </button>
              <button
                type="button"
                disabled={deleteLoading}
                onClick={() => void handleConfirmDelete()}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-bold disabled:opacity-60"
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
