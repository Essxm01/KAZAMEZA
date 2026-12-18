import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Cloud,
  Edit3,
  ExternalLink,
  HardDrive,
  Loader2,
  LogOut,
  Package,
  Plus,
  Search,
  Send,
  Settings,
  Share2,
  Store,
  Trash2,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { AuthGate } from './components/AuthGate';
import { BrandLogo } from './components/BrandLogo';
import { PlatformIcon } from './components/PlatformIcon';
import { PlatformLinksModal } from './components/PlatformLinksModal';
import { ProductCard, type PublishStatePatch } from './components/ProductCard';
import { ProductDetailModal } from './components/ProductDetailModal';
import { ProductEditorModal } from './components/ProductEditorModal';
import { SettingsModal } from './components/SettingsModal';
import { StorageUsageBar } from './components/StorageUsageBar';
import { PLATFORMS, PUBLISH_TARGETS } from './constants/platforms';
import {
  archiveProductImages,
  cancelMetaPublishRequest,
  createProduct,
  deleteProduct,
  exportProductsJson,
  fetchCloudStorageUsage,
  fetchProducts,
  fetchRemotePlatformLinks,
  getCurrentUser,
  importLocalProductsJson,
  isCloudConfigured,
  loadCloudSettings,
  normalizeUrl,
  requestMetaPublish,
  resetLocalDemoProducts,
  saveCloudSettings,
  saveRemotePlatformLinks,
  signOutTeamMember,
  updateProduct,
  updateProductPublishState,
} from './services/storage';
import type {
  CloudSettings,
  PlatformLinks,
  Product,
  ProductDraft,
  PublishTarget,
  StorageUsageStats,
} from './types';
import { validateProductForMeta } from './utils/scheduleUtils';

export function App() {
  const [cloudSettings, setCloudSettings] = useState<CloudSettings>(() => loadCloudSettings());

  const [products, setProducts] = useState<Product[]>([]);
  const [storageUsage, setStorageUsage] = useState<StorageUsageStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [noticeBanner, setNoticeBanner] = useState<{ type: 'info' | 'warn'; text: string } | null>(
    null,
  );

  const [authChecked, setAuthChecked] = useState(false);
  const [userEmail, setUserEmail] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [publishFilter, setPublishFilter] = useState<'all' | 'pending' | 'published'>('all');
  const [targetFilter, setTargetFilter] = useState<'all' | PublishTarget>('all');
  const [metaPendingOnly, setMetaPendingOnly] = useState(false);

  const [activeProductId, setActiveProductId] = useState<string | null>(null);
  const [editingProduct, setEditingProduct] = useState<Product | null | undefined>(undefined);
  const [editorNotice, setEditorNotice] = useState<string | null>(null);
  const [deletingProduct, setDeletingProduct] = useState<Product | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [linksOpen, setLinksOpen] = useState(false);

  const cloudMode = isCloudConfigured(cloudSettings);
  const needsAuth = cloudMode && cloudSettings.requireAuth && !userEmail;

  const refreshStorageUsage = useCallback(async (settingsOverride?: CloudSettings) => {
    const targetSettings = settingsOverride ?? cloudSettings;
    const usage = await fetchCloudStorageUsage(targetSettings);
    setStorageUsage(usage);
  }, [cloudSettings]);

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
          setStorageUsage(null);
          setLoading(false);
          return;
        }
      } else {
        setUserEmail(null);
        setAuthChecked(true);
      }

      const [list, remoteLinks, usage] = await Promise.all([
        fetchProducts(settings),
        fetchRemotePlatformLinks(settings),
        fetchCloudStorageUsage(settings),
      ]);
      setProducts(list);
      setStorageUsage(usage);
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
            setStorageUsage(null);
            setLoading(false);
            return;
          }
        } else {
          setUserEmail(null);
          setAuthChecked(true);
        }

        const [list, remoteLinks, usage] = await Promise.all([
          fetchProducts(cloudSettings),
          fetchRemotePlatformLinks(cloudSettings),
          fetchCloudStorageUsage(cloudSettings),
        ]);
        if (cancelled) return;
        setProducts(list);
        setStorageUsage(usage);
        if (remoteLinks) {
          setCloudSettings((prev) => {
            const merged = { ...prev, platformLinks: remoteLinks };
            saveCloudSettings(merged);
            return merged;
          });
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
    document.title = cloudSettings.workspaceName;
  }, [cloudSettings.workspaceName]);

  useEffect(() => {
    if (!deletingProduct) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !deleteLoading) {
        setDeletingProduct(null);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [deletingProduct, deleteLoading]);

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

  const targetCounts = useMemo(
    () => ({
      social_store: products.filter((p) => p.publishTarget === 'social_store').length,
      social: products.filter((p) => p.publishTarget === 'social').length,
    }),
    [products],
  );

  const metaPendingCount = useMemo(
    () =>
      products.filter(
        (p) => !p.socialPublished && (p.metaStatus === 'ready' || p.metaStatus === 'awaiting_approval'),
      ).length,
    [products],
  );

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      if (publishFilter === 'published' && !p.isPublished) return false;
      if (publishFilter === 'pending' && p.isPublished) return false;
      if (targetFilter !== 'all' && p.publishTarget !== targetFilter) return false;
      if (
        metaPendingOnly &&
        (p.socialPublished || (p.metaStatus !== 'ready' && p.metaStatus !== 'awaiting_approval'))
      ) {
        return false;
      }
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.notes.toLowerCase().includes(q) ||
        PLATFORMS.some((platform) => p.content[platform.key].toLowerCase().includes(q))
      );
    });
  }, [products, searchQuery, publishFilter, targetFilter, metaPendingOnly]);

  const handleSaveProduct = async (draft: ProductDraft, existingId?: string) => {
    setEditorNotice(null);
    if (existingId) {
      const updated = await updateProduct(existingId, draft, cloudSettings);
      setProducts((prev) => prev.map((p) => (p.id === existingId ? updated : p)));
    } else {
      const created = await createProduct(draft, cloudSettings);
      setProducts((prev) => [created, ...prev]);
      setActiveProductId(created.id);
    }
    void refreshStorageUsage();
  };

  const handleUpdatePublishState = async (product: Product, nextState: PublishStatePatch) => {
    setError(null);
    const nextMetaStatus = nextState.socialPublished
      ? 'scheduled'
      : product.metaStatus === 'scheduled'
        ? 'draft'
        : product.metaStatus;
    try {
      const updated = await updateProductPublishState(
        product.id,
        {
          ...nextState,
          scheduledAt: product.scheduledAt,
          metaStatus: nextMetaStatus,
          imagesArchived: Boolean(product.imagesArchived),
          ...(product.storeData ? { storeData: product.storeData } : {}),
          ...(product.metaRequestId ? { metaRequestId: product.metaRequestId } : {}),
          ...(product.metaRequestedAt ? { metaRequestedAt: product.metaRequestedAt } : {}),
        },
        cloudSettings,
      );
      setProducts((prev) => prev.map((p) => (p.id === product.id ? updated : p)));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تحديث حالة وأماكن النشر.');
    }
  };

  const handleRequestMetaPublish = async (product: Product) => {
    setError(null);
    setNoticeBanner(null);

    const { errors, warnings } = validateProductForMeta(product);
    if (errors.length > 0) {
      setActiveProductId(null);
      setEditorNotice(`قبل إرسال «${product.name}» للنشر على Meta يلزم: ${errors.join(' • ')}`);
      setEditingProduct(product);
      return;
    }

    try {
      const updated = await requestMetaPublish(product, cloudSettings);
      setProducts((prev) => prev.map((p) => (p.id === product.id ? updated : p)));
      if (warnings.length > 0) {
        setNoticeBanner({
          type: 'warn',
          text: `تم إرسال «${product.name}» إلى Meta بنجاح. ملاحظة: ${warnings.join(' ')}`,
        });
      } else {
        setNoticeBanner({
          type: 'info',
          text: `تم إرسال طلب النشر للمنتج «${product.name}» إلى Meta بنجاح.`,
        });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر إرسال طلب النشر إلى Meta.');
    }
  };

  const handleCancelMetaPublish = async (product: Product) => {
    setError(null);
    setNoticeBanner(null);
    try {
      const updated = await cancelMetaPublishRequest(product, cloudSettings);
      setProducts((prev) => prev.map((p) => (p.id === product.id ? updated : p)));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر إلغاء طلب Meta.');
    }
  };

  const handleArchiveProductImages = async (product: Product) => {
    setError(null);
    setNoticeBanner(null);
    try {
      const { product: updated, savedBytes, archivedCount } = await archiveProductImages(
        product,
        cloudSettings,
      );
      setProducts((prev) => prev.map((p) => (p.id === product.id ? updated : p)));
      void refreshStorageUsage();
      const savedMB = savedBytes / (1024 * 1024);
      const savedText =
        savedBytes >= 1024 * 1024
          ? `${savedMB.toFixed(2)} MB`
          : savedBytes > 0
            ? `${Math.round(savedBytes / 1024)} KB`
            : '';
      setNoticeBanner({
        type: 'info',
        text:
          archivedCount > 0 && savedText
            ? `تم تخفيف صور الأرشيف للمنتج «${product.name}» بنجاح وتوفير ${savedText} من مساحة Supabase.`
            : `تم تأكيد أرشفة صور المنتج «${product.name}» بنجاح (الصور خفيفة بالفعل).`,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تخفيف صور الأرشيف.');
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
      void refreshStorageUsage();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر حذف المنتج.');
    } finally {
      setDeleteLoading(false);
    }
  };

  const handleSaveSettings = async (next: CloudSettings) => {
    const connectionChanged =
      next.supabaseUrl !== cloudSettings.supabaseUrl ||
      next.supabaseAnonKey !== cloudSettings.supabaseAnonKey ||
      next.requireAuth !== cloudSettings.requireAuth;
    saveCloudSettings(next);
    setError(null);
    if (connectionChanged) {
      setLoading(true);
    }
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
    <div className="min-h-screen flex flex-col bg-[#F3F4F6] text-slate-900">
      {/* Compact Single Top Header (Light Mode Only) */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-xl border-b border-black/5">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 py-2 sm:py-2.5 flex items-center justify-between gap-2">
          {/* Kitchenware & Bridal Brand Logo */}
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl sm:rounded-2xl bg-gradient-to-br from-[#FF5E00] to-[#EE3B00] text-white flex items-center justify-center shadow-[0_6px_14px_-4px_rgba(255,77,0,0.45)] shrink-0">
              <BrandLogo className="w-5 h-5 sm:w-6 sm:h-6" />
            </div>
            <div className="min-w-0">
              <h1 dir="auto" className="text-[13px] sm:text-base font-black text-slate-900 leading-tight truncate text-right">
                {cloudSettings.workspaceName}
              </h1>
              <p className="hidden sm:block text-[11px] text-slate-500">
                مستودع تسويق أدوات المطبخ والرفايع وتجهيز العرايس — إنستجرام وفيسبوك
              </p>
            </div>
          </div>

          {/* Right Controls */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              title="الإعدادات والمزامنة والنسخ الاحتياطي"
              className={`inline-flex items-center gap-1.5 p-2 sm:px-3 sm:py-2 rounded-xl text-xs font-bold border transition-colors ${
                cloudMode
                  ? 'bg-emerald-50/90 border-emerald-200 text-emerald-700 hover:bg-emerald-100'
                  : 'bg-[#F3F4F6] border-transparent text-slate-700 hover:bg-slate-200/80'
              }`}
            >
              {cloudMode ? <Cloud className="w-4 h-4 sm:w-3.5 sm:h-3.5" /> : <HardDrive className="w-4 h-4 sm:w-3.5 sm:h-3.5" />}
              <span className="hidden sm:inline">{cloudMode ? 'متزامن' : 'الإعدادات'}</span>
              <Settings className="hidden sm:inline w-3.5 h-3.5 opacity-75" />
            </button>

            {userEmail && (
              <button
                type="button"
                onClick={() => void handleSignOut()}
                title={`تسجيل الخروج (${userEmail})`}
                aria-label="تسجيل الخروج"
                className="p-2 rounded-xl bg-rose-50 text-rose-600 hover:bg-rose-100 transition-colors"
              >
                <LogOut className="w-4 h-4" />
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                setEditorNotice(null);
                setEditingProduct(null);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-2 rounded-xl bg-gradient-to-l from-[#FF5500] to-[#F43F00] hover:from-[#EB4E00] hover:to-[#DC3800] active:scale-[0.98] text-white text-xs sm:text-sm font-extrabold shadow-[0_6px_14px_-4px_rgba(255,77,0,0.45)] transition-all"
            >
              <Plus className="w-4 h-4" />
              <span className="hidden sm:inline">إضافة منتج</span>
              <span className="sm:hidden">جديد</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Single-Page Workspace */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-6 py-3 sm:py-4 space-y-3 sm:space-y-4">
        {/* Compact Bento Row: Search+Filter (Right) | Quick Pages (Middle) | Orange Summary (Left) */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-2.5 sm:gap-3 items-stretch">
          {/* Tile 1 (Right in RTL): Search & 3 Filter Tabs */}
          <div className="lg:col-span-5 bento-card rounded-[20px] sm:rounded-[22px] p-2.5 sm:p-3 flex flex-col justify-between gap-2">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ابحث باسم المنتج أو النص..."
                className="w-full rounded-xl bg-[#F6F7F9] focus:bg-white border border-transparent focus:border-[#FF4D00] pr-9 pl-8 py-1.5 text-base sm:text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none transition-colors"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="مسح البحث"
                  className="absolute left-2 top-1/2 -translate-y-1/2 p-1 rounded-full bg-slate-200/80 text-slate-600"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>

            <div className="grid grid-cols-3 gap-1 p-0.5 rounded-xl bg-[#F3F4F6]">
              <button
                type="button"
                onClick={() => setPublishFilter('all')}
                className={`py-1.5 px-2 rounded-[10px] text-[11px] font-extrabold transition-all ${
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
                className={`py-1.5 px-2 rounded-[10px] text-[11px] font-extrabold transition-all ${
                  publishFilter === 'pending'
                    ? 'bg-[#FF4D00] text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                لم يُنشر ({pendingCount.toLocaleString('ar-EG')})
              </button>
              <button
                type="button"
                onClick={() => setPublishFilter('published')}
                className={`py-1.5 px-2 rounded-[10px] text-[11px] font-extrabold transition-all ${
                  publishFilter === 'published'
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'text-emerald-700 hover:bg-emerald-50/70'
                }`}
              >
                تم النشر ({publishedCount.toLocaleString('ar-EG')})
              </button>
            </div>

            {/* Destination Filter Pills */}
            <div className="flex items-center gap-1 flex-wrap pt-0.5">
              <button
                type="button"
                onClick={() => {
                  setTargetFilter('all');
                  setMetaPendingOnly(false);
                }}
                className={`py-1 px-2.5 rounded-lg text-[11px] font-extrabold transition-all ${
                  targetFilter === 'all' && !metaPendingOnly
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'bg-[#F3F4F6] text-slate-600 hover:text-slate-900'
                }`}
              >
                كل الأماكن
              </button>
              {PUBLISH_TARGETS.map((target) => {
                const active = targetFilter === target.key;
                const count = targetCounts[target.key];
                const Icon = target.key === 'social_store' ? Store : Share2;
                return (
                  <button
                    key={target.key}
                    type="button"
                    onClick={() => setTargetFilter(active ? 'all' : target.key)}
                    className={`inline-flex items-center gap-1 py-1 px-2.5 rounded-lg text-[11px] font-extrabold transition-all ${
                      active
                        ? target.activeTabClass
                        : 'bg-[#F3F4F6] text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Icon className="w-3 h-3" />
                    <span>
                      {target.shortLabel} ({count.toLocaleString('ar-EG')})
                    </span>
                  </button>
                );
              })}
              {(metaPendingCount > 0 || metaPendingOnly) && (
                <button
                  type="button"
                  onClick={() => setMetaPendingOnly((prev) => !prev)}
                  className={`inline-flex items-center gap-1 py-1 px-2.5 rounded-lg text-[11px] font-extrabold transition-all ${
                    metaPendingOnly
                      ? 'bg-indigo-600 text-white shadow-xs'
                      : 'bg-indigo-50 text-indigo-700 hover:bg-indigo-100'
                  }`}
                >
                  <Send className="w-3 h-3" />
                  <span>قيد Meta ({metaPendingCount.toLocaleString('ar-EG')})</span>
                </button>
              )}
            </div>
          </div>

          {/* Tile 2 (Middle): Direct Quick Social Pages */}
          <div className="lg:col-span-3 bento-card rounded-[20px] sm:rounded-[22px] p-2.5 sm:p-3 flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between px-1">
              <span className="text-[11px] font-extrabold text-slate-500">
                صفحاتك السريعة
              </span>
              <button
                type="button"
                onClick={() => setLinksOpen(true)}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-[#FF4D00] hover:underline"
              >
                <Edit3 className="w-3 h-3" />
                <span>تعديل الروابط</span>
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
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
                      title={`فتح صفحتك على ${platform.label}`}
                      className={`px-2.5 py-2 rounded-xl border ${platform.borderAccent} ${platform.softSurfaceClass} hover:shadow-xs transition-all flex items-center justify-between gap-1.5 min-w-0`}
                    >
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className={`w-6 h-6 rounded-lg ${platform.iconBgClass} flex items-center justify-center shrink-0`}>
                          <PlatformIcon platform={platform.key} className="w-3.5 h-3.5" />
                        </span>
                        <span className="text-xs font-extrabold text-slate-900 truncate">
                          {platform.label}
                        </span>
                      </div>
                      <ExternalLink className="w-3 h-3 text-slate-400 shrink-0" />
                    </a>
                  );
                }

                return (
                  <button
                    key={platform.key}
                    type="button"
                    onClick={() => setLinksOpen(true)}
                    className="px-2.5 py-2 rounded-xl border border-dashed border-slate-200 bg-[#F6F7F9] hover:border-[#FF4D00]/50 transition-colors flex items-center justify-between gap-1.5 text-right min-w-0"
                  >
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="w-6 h-6 rounded-lg bg-slate-200/80 text-slate-500 flex items-center justify-center shrink-0">
                        <PlatformIcon platform={platform.key} className="w-3.5 h-3.5" />
                      </span>
                      <span className="text-xs font-bold text-slate-600 truncate">
                        {platform.label}
                      </span>
                    </div>
                    <Plus className="w-3 h-3 text-slate-400 shrink-0" />
                  </button>
                );
              })}
            </div>
          </div>

          {/* Tile 3 (Left in RTL): Compact Orange Summary Card */}
          <div className="lg:col-span-4 rounded-[20px] sm:rounded-[22px] bg-gradient-to-l from-[#FF5500] to-[#ED3900] text-white p-3 sm:p-3.5 shadow-[0_8px_22px_-8px_rgba(255,77,0,0.45)] flex flex-col justify-between gap-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={() => setPublishFilter(publishFilter === 'pending' ? 'all' : 'pending')}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-[11px] sm:text-xs font-extrabold transition-colors ${
                    publishFilter === 'pending'
                      ? 'bg-white text-[#FF4D00]'
                      : 'bg-white/15 hover:bg-white/25 text-white'
                  }`}
                >
                  <Clock className="w-3.5 h-3.5" />
                  <span>بانتظار النشر: {pendingCount.toLocaleString('ar-EG')}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setPublishFilter(publishFilter === 'published' ? 'all' : 'published')}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-[11px] sm:text-xs font-extrabold transition-colors ${
                    publishFilter === 'published'
                      ? 'bg-white text-emerald-700'
                      : 'bg-white/15 hover:bg-white/25 text-white'
                  }`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>تم النشر: {publishedCount.toLocaleString('ar-EG')}</span>
                </button>
              </div>

              <span dir="ltr" className="text-xs font-black text-white/95 tabular-nums shrink-0">
                {progressPercent}%
              </span>
            </div>

            <div className="w-full h-1.5 rounded-full bg-white/25 overflow-hidden">
              <div
                className="h-full rounded-full bg-white transition-all duration-500"
                style={{ width: `${progressPercent}%` }}
              />
            </div>

            {cloudMode && <StorageUsageBar usage={storageUsage} compact tone="orange" />}
          </div>
        </section>

        {storageUsage && storageUsage.percent > 85 && (
          <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs sm:text-sm font-bold flex items-center gap-2.5">
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>
              تحذير مساحة التخزين: تم استهلاك {storageUsage.totalMB.toFixed(2)} MB من أصل{' '}
              {storageUsage.limitMB} MB ({Math.round(storageUsage.percent)}%) في باقة Supabase المجانية. يُنصح بحذف صور المنتجات القديمة المنتهية.
            </span>
          </div>
        )}

        {noticeBanner && (
          <div
            className={`p-3.5 rounded-2xl border text-xs sm:text-sm font-semibold flex items-center justify-between gap-2 ${
              noticeBanner.type === 'warn'
                ? 'bg-amber-50 border-amber-200 text-amber-900'
                : 'bg-emerald-50 border-emerald-200 text-emerald-800'
            }`}
          >
            <span>{noticeBanner.text}</span>
            <button
              type="button"
              onClick={() => setNoticeBanner(null)}
              aria-label="إغلاق التنبيه"
              className="p-1 rounded-lg hover:bg-black/5 shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {error && (
          <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-sm font-semibold">
            {error}
          </div>
        )}

        {/* Products Grid Immediately Visible Above the Fold */}
        {loading ? (
          <div className="py-16 flex flex-col items-center justify-center gap-3 text-slate-500">
            <Loader2 className="w-8 h-8 animate-spin text-[#FF4D00]" />
            <span className="text-sm font-bold">جاري تحميل منتجاتك...</span>
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="bento-card rounded-[24px] border-dashed py-14 px-4 text-center space-y-3">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-orange-50 text-[#FF4D00] flex items-center justify-center">
              <Package className="w-7 h-7" />
            </div>
            <h3 className="text-base font-extrabold text-slate-900">
              {products.length === 0 ? 'لا توجد منتجات بعد' : 'لا توجد منتجات مطابقة'}
            </h3>
            <p className="text-sm text-slate-500 max-w-md mx-auto">
              {products.length === 0
                ? 'اضغط «إضافة منتج» لرفع الصور وتجهيز محتوى إنستجرام وفيسبوك.'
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
        ) : (
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredProducts.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                cloudMode={cloudMode}
                onOpen={(p) => setActiveProductId(p.id)}
                onEdit={(p) => {
                  setEditorNotice(null);
                  setEditingProduct(p);
                }}
                onDelete={(p) => setDeletingProduct(p)}
                onUpdatePublishState={handleUpdatePublishState}
                onRequestMetaPublish={handleRequestMetaPublish}
                onCancelMetaPublish={handleCancelMetaPublish}
                onArchiveImages={handleArchiveProductImages}
              />
            ))}
          </section>
        )}
      </main>

      {/* Product Detail Modal */}
      {activeProduct && (
        <ProductDetailModal
          key={activeProduct.id}
          product={activeProduct}
          platformLinks={cloudSettings.platformLinks}
          cloudMode={cloudMode}
          onClose={() => setActiveProductId(null)}
          onEdit={(p) => {
            setActiveProductId(null);
            setEditorNotice(null);
            setEditingProduct(p);
          }}
          onOpenPlatformLinks={() => setLinksOpen(true)}
          onUpdatePublishState={handleUpdatePublishState}
          onRequestMetaPublish={handleRequestMetaPublish}
          onCancelMetaPublish={handleCancelMetaPublish}
          onArchiveImages={handleArchiveProductImages}
        />
      )}

      {/* Product Add/Edit Modal */}
      {editingProduct !== undefined && (
        <ProductEditorModal
          initialProduct={editingProduct}
          initialNotice={editorNotice}
          cloudSettings={cloudSettings}
          storageUsage={storageUsage}
          onStorageChanged={() => void refreshStorageUsage()}
          onClose={() => {
            setEditorNotice(null);
            setEditingProduct(undefined);
          }}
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
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget && !deleteLoading) {
              setDeletingProduct(null);
            }
          }}
        >
          <div className="bento-card w-full max-w-md rounded-[28px] p-6 space-y-4 shadow-2xl">
            <div className="flex items-center gap-3 text-rose-600">
              <div className="w-10 h-10 rounded-2xl bg-rose-50 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <h3 className="font-extrabold text-slate-900 text-base">
                تأكيد حذف المنتج
              </h3>
            </div>
            <p className="text-sm text-slate-600 leading-relaxed">
              هل أنت متأكد من حذف المنتج{' '}
              <strong className="text-slate-900">«{deletingProduct.name}»</strong>؟ لا يمكن التراجع عن هذه الخطوة.
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={deleteLoading}
                onClick={() => setDeletingProduct(null)}
                className="px-4 py-2.5 rounded-2xl bg-[#F3F4F6] text-slate-700 text-sm font-bold hover:bg-slate-200"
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
