import {
  AlertTriangle,
  Archive,
  ArrowUpDown,
  CalendarDays,
  Edit3,
  ExternalLink,
  LayoutGrid,
  Link2,
  Loader2,
  LogOut,
  Package,
  Plus,
  RefreshCw,
  Search,
  Settings,
  Trash2,
  X,
} from 'lucide-react';
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AuthGate } from './components/AuthGate';
import { BrandLogo } from './components/BrandLogo';
import { PlatformIcon } from './components/PlatformIcon';
import { ProductCard, type PublishStatePatch } from './components/ProductCard';
import type { EditorTab } from './components/ProductEditorModal';
import { StorageUsageBar } from './components/StorageUsageBar';
import { PLATFORMS } from './constants/platforms';
import {
  archiveProductImages,
  cancelMetaPublishRequest,
  convertProductImagesToJpeg,
  createProduct,
  deleteProduct,
  deleteProductCloudVideos,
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
import { isVideoMedia } from './utils/imageUtils';
import { formatArabicSchedule, getSocialLifecycleState, isScheduledInPast, normalizeScheduledAt, validateProductForMeta } from './utils/scheduleUtils';
import { getStoreReadinessInfo } from './utils/storeUtils';

const PlatformLinksModal = lazy(() =>
  import('./components/PlatformLinksModal').then((m) => ({ default: m.PlatformLinksModal })),
);
const ProductDetailModal = lazy(() =>
  import('./components/ProductDetailModal').then((m) => ({ default: m.ProductDetailModal })),
);
const ProductEditorModal = lazy(() =>
  import('./components/ProductEditorModal').then((m) => ({ default: m.ProductEditorModal })),
);
const SettingsModal = lazy(() =>
  import('./components/SettingsModal').then((m) => ({ default: m.SettingsModal })),
);
const WeeklyScheduleView = lazy(() =>
  import('./components/WeeklyScheduleView').then((m) => ({ default: m.WeeklyScheduleView })),
);

type StatusFilter =
  | 'all'
  | 'social_unpublished'
  | 'social_scheduled'
  | 'social_published'
  | 'store_pending'
  | 'meta_pending'
  | 'completed';

type SortMode = 'updated' | 'schedule';
const SORT_MODE_STORAGE_KEY = 'pch_sort_mode_v1';

function loadSavedSortMode(): SortMode {
  try {
    const saved = localStorage.getItem(SORT_MODE_STORAGE_KEY);
    if (saved === 'updated' || saved === 'schedule') return saved;
  } catch {
    // Ignore storage access errors and use default
  }
  return 'schedule';
}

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
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [storeReadinessFilter, setStoreReadinessFilter] = useState<'all' | 'ready' | 'needs_prep'>('all');
  const [targetFilter, setTargetFilter] = useState<'all' | PublishTarget>('all');
  const [sortMode, setSortMode] = useState<SortMode>(() => loadSavedSortMode());
  const [viewMode, setViewMode] = useState<'cards' | 'week'>('cards');
  const [refreshing, setRefreshing] = useState(false);
  const [bulkCleanupProgress, setBulkCleanupProgress] = useState<{
    done: number;
    total: number;
  } | null>(null);
  const [nowTick, setNowTick] = useState<Date>(() => new Date());

  const [activeProductId, setActiveProductId] = useState<string | null>(null);
  const [editingProduct, setEditingProduct] = useState<Product | null | undefined>(undefined);
  const [editorInitialTab, setEditorInitialTab] = useState<EditorTab>('basics');
  const [editorNotice, setEditorNotice] = useState<string | null>(null);
  const [deletingProduct, setDeletingProduct] = useState<Product | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [linksOpen, setLinksOpen] = useState(false);
  const [linksPopoverOpen, setLinksPopoverOpen] = useState(false);

  const linksPopoverRef = useRef<HTMLDivElement>(null);
  const lastSyncAtRef = useRef<number>(0);

  const cloudMode = isCloudConfigured(cloudSettings);
  const needsAuth = cloudMode && cloudSettings.requireAuth && !userEmail;

  const openEditor = useCallback(
    (product: Product | null, tab: EditorTab = 'basics', notice: string | null = null) => {
      setEditorInitialTab(tab);
      setEditorNotice(notice);
      setEditingProduct(product);
    },
    [],
  );

  const refreshStorageUsage = useCallback(
    async (settingsOverride?: CloudSettings) => {
      const targetSettings = settingsOverride ?? cloudSettings;
      const usage = await fetchCloudStorageUsage(targetSettings);
      setStorageUsage(usage);
    },
    [cloudSettings],
  );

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
      if (e.key === 'Escape' && !deleteLoading) setDeletingProduct(null);
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [deletingProduct, deleteLoading]);

  useEffect(() => {
    if (!linksPopoverOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (linksPopoverRef.current && !linksPopoverRef.current.contains(e.target as Node)) {
        setLinksPopoverOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLinksPopoverOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleKey);
    };
  }, [linksPopoverOpen]);

  // Tick every 60s so scheduled posts flip automatically to "تم النشر على السوشيال" once their Cairo time passes
  useEffect(() => {
    const id = window.setInterval(() => setNowTick(new Date()), 60_000);
    return () => window.clearInterval(id);
  }, []);

  const silentRefresh = useCallback(
    async (manual = false) => {
      if (!manual && Date.now() - lastSyncAtRef.current < 15_000) return;
      if (needsAuth) return;
      lastSyncAtRef.current = Date.now();
      if (manual) setRefreshing(true);
      try {
        const [list, usage] = await Promise.all([
          fetchProducts(cloudSettings),
          fetchCloudStorageUsage(cloudSettings),
        ]);
        setProducts(list);
        setStorageUsage(usage);
        setNowTick(new Date());
      } catch (err) {
        if (manual) {
          setError(err instanceof Error ? err.message : 'تعذر تحديث البيانات.');
        }
      } finally {
        if (manual) setRefreshing(false);
      }
    },
    [cloudSettings, needsAuth],
  );

  // Silently sync when returning to this browser tab (e.g. after CopyWriter uploads a product or Meta schedules a post)
  useEffect(() => {
    if (!cloudMode || needsAuth) return;
    const onFocus = () => {
      if (document.visibilityState === 'visible') {
        void silentRefresh(false);
      }
    };
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onFocus);
    return () => {
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onFocus);
    };
  }, [cloudMode, needsAuth, silentRefresh]);

  const activeProduct = useMemo(
    () => products.find((p) => p.id === activeProductId) ?? null,
    [products, activeProductId],
  );

  const counts = useMemo(() => {
    let socialUnpublished = 0;
    let socialScheduled = 0;
    let socialPublished = 0;
    let storePending = 0;
    let storeReady = 0;
    let storeNeedsPrep = 0;
    let metaPending = 0;
    let completed = 0;

    for (const p of products) {
      if (p.isPublished) completed += 1;
      if (p.publishTarget === 'social_store' && !p.storePublished) {
        storePending += 1;
        const r = getStoreReadinessInfo(p);
        if (r.status === 'ready') storeReady += 1;
        else storeNeedsPrep += 1;
      }

      const isReschedulePending = Boolean(
        p.socialPublished && (p.metaStatus === 'ready' || p.metaStatus === 'awaiting_approval'),
      );
      const state = isReschedulePending ? 'meta_pending' : getSocialLifecycleState(p, nowTick);

      if (state === 'published_live') socialPublished += 1;
      else if (state === 'scheduled_future') socialScheduled += 1;
      else if (state === 'meta_pending') metaPending += 1;
      else socialUnpublished += 1;
    }

    return {
      all: products.length,
      socialUnpublished,
      socialScheduled,
      socialPublished,
      storePending,
      storeReady,
      storeNeedsPrep,
      metaPending,
      completed,
    };
  }, [products, nowTick]);

  const bulkCleanupStats = useMemo(() => {
    if (!cloudMode) {
      return { eligible: [] as Product[], webpProducts: 0, videoProducts: 0, videoBytes: 0 };
    }
    const eligible: Product[] = [];
    let webpProducts = 0;
    let videoProducts = 0;
    let videoBytes = 0;

    for (const p of products) {
      const isReschedulePending = Boolean(
        p.socialPublished && (p.metaStatus === 'ready' || p.metaStatus === 'awaiting_approval'),
      );
      if (isReschedulePending || getSocialLifecycleState(p, nowTick) !== 'published_live') {
        continue;
      }
      const needsWebp =
        !p.imagesArchived && p.images.some((img) => Boolean(img.path) && !isVideoMedia(img));
      const cloudVideos = p.images.filter((img) => Boolean(img.path) && isVideoMedia(img));
      const hasVideos = cloudVideos.length > 0;
      if (!needsWebp && !hasVideos) continue;
      eligible.push(p);
      if (needsWebp) webpProducts += 1;
      if (hasVideos) {
        videoProducts += 1;
        videoBytes += cloudVideos.reduce((sum, v) => sum + (v.sizeBytes ?? 0), 0);
      }
    }

    return { eligible, webpProducts, videoProducts, videoBytes };
  }, [cloudMode, products, nowTick]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = products.filter((p) => {
      const isReschedulePending = Boolean(
        p.socialPublished && (p.metaStatus === 'ready' || p.metaStatus === 'awaiting_approval'),
      );
      const state = isReschedulePending ? 'meta_pending' : getSocialLifecycleState(p, nowTick);

      if (statusFilter === 'completed' && !p.isPublished) return false;
      if (statusFilter === 'social_unpublished' && state !== 'unpublished') return false;
      if (statusFilter === 'social_scheduled' && state !== 'scheduled_future') return false;
      if (statusFilter === 'social_published' && state !== 'published_live') return false;
      if (statusFilter === 'meta_pending' && state !== 'meta_pending') return false;
      if (statusFilter === 'store_pending') {
        if (p.publishTarget !== 'social_store' || p.storePublished) return false;
        if (storeReadinessFilter !== 'all') {
          const r = getStoreReadinessInfo(p);
          if (storeReadinessFilter === 'ready' && r.status !== 'ready') return false;
          if (storeReadinessFilter === 'needs_prep' && r.status !== 'needs_prep') return false;
        }
      }

      if (targetFilter !== 'all' && p.publishTarget !== targetFilter) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.notes.toLowerCase().includes(q) ||
        PLATFORMS.some((platform) => p.content[platform.key].toLowerCase().includes(q))
      );
    });

    if (sortMode === 'schedule') {
      return [...list].sort((a, b) => {
        if (a.scheduledAt && b.scheduledAt) {
          const diff = b.scheduledAt.localeCompare(a.scheduledAt);
          if (diff !== 0) return diff;
          return b.updatedAt.localeCompare(a.updatedAt);
        }
        if (a.scheduledAt) return -1;
        if (b.scheduledAt) return 1;
        return b.updatedAt.localeCompare(a.updatedAt);
      });
    }

    return [...list].sort((a, b) => {
      const diff = b.updatedAt.localeCompare(a.updatedAt);
      if (diff !== 0) return diff;
      return b.createdAt.localeCompare(a.createdAt);
    });
  }, [products, searchQuery, statusFilter, storeReadinessFilter, targetFilter, sortMode, nowTick]);

  const handleSaveProduct = async (draft: ProductDraft, existingId?: string) => {
    setEditorNotice(null);
    if (existingId) {
      const updated = await updateProduct(existingId, draft, cloudSettings);
      setProducts((prev) => prev.map((p) => (p.id === existingId ? updated : p)));
    } else {
      const created = await createProduct(draft, cloudSettings);
      setProducts((prev) => [created, ...prev]);
      if (created.metaStatus === 'ready') {
        const slotText = created.scheduledAt ? ` (${formatArabicSchedule(created.scheduledAt)})` : '';
        setNoticeBanner({
          type: 'info',
          text: `تم حفظ «${created.name}» وإرساله تلقائياً للجدولة على Meta${slotText}.`,
        });
      }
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
          ...(product.previousScheduledAt ? { previousScheduledAt: product.previousScheduledAt } : {}),
          ...(product.fbPostId ? { fbPostId: product.fbPostId } : {}),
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

    const { errors, warnings, firstMissingTab } = validateProductForMeta(product);
    if (errors.length > 0) {
      setActiveProductId(null);
      openEditor(
        product,
        firstMissingTab ?? 'basics',
        `قبل إرسال «${product.name}» للنشر يلزم: ${errors.join(' • ')}`,
      );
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
      const { product: updated, savedBytes, archivedCount, format } = await archiveProductImages(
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
      const formatLabel = format === 'webp' ? 'WebP (جاهزة للمتجر)' : 'صور خفيفة';
      setNoticeBanner({
        type: 'info',
        text:
          archivedCount > 0 && savedText
            ? `تم تحويل صور «${product.name}» إلى ${formatLabel} وتوفير ${savedText} من مساحة Supabase.`
            : `تم تأكيد تجهيز صور «${product.name}» بصيغة ${formatLabel} بنجاح.`,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تحويل الصور إلى WebP.');
    }
  };

  const handleDeleteProductCloudVideos = async (product: Product) => {
    setError(null);
    setNoticeBanner(null);
    try {
      const { product: updated, freedBytes, removedCount } = await deleteProductCloudVideos(
        product,
        cloudSettings,
      );
      setProducts((prev) => prev.map((p) => (p.id === product.id ? updated : p)));
      void refreshStorageUsage();
      const freedText =
        freedBytes >= 1024 * 1024
          ? `${(freedBytes / (1024 * 1024)).toFixed(2)} MB`
          : freedBytes > 0
            ? `${Math.round(freedBytes / 1024)} KB`
            : '';
      setNoticeBanner({
        type: 'info',
        text: freedText
          ? `تم حذف ${removedCount > 1 ? `${removedCount} فيديوهات` : 'الفيديو'} من السحابة للمنتج «${product.name}» وتوفير ${freedText} (النسخة الأصلية ما زالت محفوظة على جهازك).`
          : `تم حذف الفيديو السحابي للمنتج «${product.name}» بنجاح (النسخة الأصلية ما زالت محفوظة على جهازك).`,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر حذف الفيديو من السحابة.');
    }
  };

  const handleConvertProductToJpeg = async (product: Product) => {
    setError(null);
    setNoticeBanner(null);
    try {
      const { product: updated, convertedCount } = await convertProductImagesToJpeg(
        product,
        cloudSettings,
      );
      setProducts((prev) => prev.map((p) => (p.id === product.id ? updated : p)));
      void refreshStorageUsage();
      setNoticeBanner({
        type: 'info',
        text:
          convertedCount > 0
            ? `تم تحويل ${convertedCount.toLocaleString('ar-EG')} صورة للمنتج «${product.name}» إلى JPEG عالية الجودة لتوافق النشر التلقائي على إنستجرام.`
            : `جميع صور «${product.name}» متوافقة بالفعل بصيغة JPEG.`,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تحويل الصور إلى JPEG.');
    }
  };

  const handleQuickSchedule = async (product: Product, scheduledAt: string) => {
    setError(null);
    setNoticeBanner(null);
    const normalized = normalizeScheduledAt(scheduledAt);
    if (!normalized) return;
    const prevNorm = normalizeScheduledAt(product.scheduledAt);
    const wasQueued = Boolean(
      product.socialPublished ||
        product.metaStatus === 'scheduled' ||
        product.metaStatus === 'ready' ||
        product.metaStatus === 'awaiting_approval',
    );
    const shouldReschedule = Boolean(
      wasQueued && normalized !== prevNorm && !isScheduledInPast(normalized),
    );
    try {
      const updated = await updateProductPublishState(
        product.id,
        {
          publishTarget: product.publishTarget,
          socialPublished: product.socialPublished,
          storePublished: product.storePublished,
          scheduledAt: normalized,
          ...(shouldReschedule && prevNorm
            ? { previousScheduledAt: prevNorm }
            : product.previousScheduledAt
              ? { previousScheduledAt: product.previousScheduledAt }
              : {}),
          ...(product.fbPostId ? { fbPostId: product.fbPostId } : {}),
          metaStatus: shouldReschedule ? 'ready' : product.metaStatus,
          imagesArchived: Boolean(product.imagesArchived),
          ...(product.storeData ? { storeData: product.storeData } : {}),
          ...(shouldReschedule
            ? {
                metaRequestId:
                  typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
                    ? crypto.randomUUID()
                    : `req-${Date.now()}`,
                metaRequestedAt: new Date().toISOString(),
              }
            : {
                ...(product.metaRequestId ? { metaRequestId: product.metaRequestId } : {}),
                ...(product.metaRequestedAt ? { metaRequestedAt: product.metaRequestedAt } : {}),
              }),
        },
        cloudSettings,
      );
      setProducts((prev) => prev.map((p) => (p.id === product.id ? updated : p)));
      setNoticeBanner({
        type: 'info',
        text: `تم تعيين موعد «${product.name}» بنجاح.`,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تعيين موعد المنشور.');
    }
  };

  const handleBulkCloudCleanup = async () => {
    const queue = bulkCleanupStats.eligible;
    if (queue.length === 0 || bulkCleanupProgress) return;
    setError(null);
    setNoticeBanner(null);
    setBulkCleanupProgress({ done: 0, total: queue.length });

    let totalSavedBytes = 0;
    let totalVideosRemoved = 0;
    let totalWebpConverted = 0;
    const errors: string[] = [];

    for (let i = 0; i < queue.length; i += 1) {
      let current = queue[i];
      try {
        const needsWebp =
          !current.imagesArchived &&
          current.images.some((img) => Boolean(img.path) && !isVideoMedia(img));
        if (needsWebp) {
          const res = await archiveProductImages(current, cloudSettings);
          current = res.product;
          totalSavedBytes += res.savedBytes;
          totalWebpConverted += res.archivedCount;
          setProducts((prev) => prev.map((p) => (p.id === current.id ? current : p)));
        }

        const hasVideos = current.images.some((img) => Boolean(img.path) && isVideoMedia(img));
        if (hasVideos) {
          const res = await deleteProductCloudVideos(current, cloudSettings);
          current = res.product;
          totalSavedBytes += res.freedBytes;
          totalVideosRemoved += res.removedCount;
          setProducts((prev) => prev.map((p) => (p.id === current.id ? current : p)));
        }
      } catch (err) {
        errors.push(`«${current.name}»: ${err instanceof Error ? err.message : 'خطأ'}`);
      }
      setBulkCleanupProgress({ done: i + 1, total: queue.length });
    }

    setBulkCleanupProgress(null);
    void refreshStorageUsage();

    const savedText =
      totalSavedBytes >= 1024 * 1024
        ? `${(totalSavedBytes / (1024 * 1024)).toFixed(2)} MB`
        : totalSavedBytes > 0
          ? `${Math.round(totalSavedBytes / 1024)} KB`
          : '';
    const summaryParts: string[] = [];
    if (totalWebpConverted > 0) {
      summaryParts.push(`تحويل ${totalWebpConverted.toLocaleString('ar-EG')} صورة إلى WebP`);
    }
    if (totalVideosRemoved > 0) {
      summaryParts.push(`حذف ${totalVideosRemoved.toLocaleString('ar-EG')} فيديو سحابي`);
    }
    if (errors.length > 0) {
      setError(`تعذر تنظيف بعض المنتجات: ${errors.join(' • ')}`);
    }
    if (summaryParts.length > 0) {
      setNoticeBanner({
        type: 'info',
        text: `اكتمل التنظيف المجمّع (${summaryParts.join(' + ')})${savedText ? ` وتوفير ${savedText} من مساحة Supabase` : ''}.`,
      });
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
          <Suspense fallback={null}>
            <SettingsModal
              settings={cloudSettings}
              productCount={products.length}
              onClose={() => setSettingsOpen(false)}
              onSaveSettings={handleSaveSettings}
              onExportJson={() => exportProductsJson(products)}
              onImportJson={(txt) => setProducts(importLocalProductsJson(txt))}
              onResetDemo={() => setProducts(resetLocalDemoProducts())}
            />
          </Suspense>
        )}
      </>
    );
  }

  const statusTabs: { key: StatusFilter; label: string; count: number; dotClass?: string }[] = [
    { key: 'all', label: 'الكل', count: counts.all },
    {
      key: 'social_unpublished',
      label: 'لم يُنشر سوشيال',
      count: counts.socialUnpublished,
      dotClass: 'bg-amber-500',
    },
    {
      key: 'social_scheduled',
      label: 'مجدول',
      count: counts.socialScheduled,
      dotClass: 'bg-sky-500',
    },
    {
      key: 'social_published',
      label: 'تم النشر سوشيال',
      count: counts.socialPublished,
      dotClass: 'bg-emerald-500',
    },
    {
      key: 'store_pending',
      label: 'باقي المتجر',
      count: counts.storePending,
      dotClass: 'bg-stone-500',
    },
    ...(counts.metaPending > 0 || statusFilter === 'meta_pending'
      ? [
          {
            key: 'meta_pending' as const,
            label: 'قيد Meta',
            count: counts.metaPending,
            dotClass: 'bg-[#EA580C]',
          },
        ]
      : []),
    { key: 'completed', label: 'مكتمل', count: counts.completed },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F7F5] text-[#18181B]">
      {/* 1. Clean Single-Line Header */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-xl border-b border-stone-200/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between gap-3">
          {/* Brand */}
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#EA580C] text-white flex items-center justify-center shrink-0 shadow-2xs">
              <BrandLogo className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h1 dir="auto" className="text-sm sm:text-base font-black text-zinc-900 leading-tight truncate text-right">
                {cloudSettings.workspaceName}
              </h1>
              <p className="hidden sm:block text-[11px] text-stone-500">
                مركز تجهيز منتجات السوشيال والمتجر
              </p>
            </div>
          </div>

          {/* Left Controls */}
          <div className="flex items-center gap-2 shrink-0">
            {/* Calm Supabase Storage Pill */}
            {cloudMode && (
              <div className="hidden md:block">
                <StorageUsageBar usage={storageUsage} variant="pill" />
              </div>
            )}

            {/* Quick 1-Click Sync / Refresh Button */}
            {cloudMode && (
              <button
                type="button"
                disabled={refreshing}
                onClick={() => void silentRefresh(true)}
                title="تحديث المنتجات وحالة النشر من السحابة"
                aria-label="تحديث البيانات"
                className="p-2 rounded-xl border border-stone-200/80 bg-white hover:bg-stone-50 text-stone-600 hover:text-zinc-900 transition-colors disabled:opacity-60"
              >
                <RefreshCw className={`w-4 h-4 sm:w-3.5 sm:h-3.5 ${refreshing ? 'animate-spin text-[#EA580C]' : ''}`} />
              </button>
            )}

            {/* Quick Social Links Popover */}
            <div ref={linksPopoverRef} className="relative">
              <button
                type="button"
                onClick={() => setLinksPopoverOpen((prev) => !prev)}
                title="روابط صفحات فيسبوك وإنستجرام"
                aria-expanded={linksPopoverOpen}
                className="inline-flex items-center gap-1.5 p-2 sm:px-3 sm:py-2 rounded-xl border border-stone-200/80 bg-white hover:bg-stone-50 text-stone-600 hover:text-zinc-900 text-xs font-bold transition-colors"
              >
                <Link2 className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                <span className="hidden sm:inline">الصفحات</span>
              </button>

              {linksPopoverOpen && (
                <div className="absolute left-0 top-full mt-2 w-60 rounded-2xl bg-white border border-stone-200/90 shadow-xl p-2 z-40 space-y-1">
                  <div className="px-2.5 py-1.5 flex items-center justify-between">
                    <span className="text-[11px] font-bold text-stone-400">صفحاتنا السريعة</span>
                    <button
                      type="button"
                      onClick={() => {
                        setLinksPopoverOpen(false);
                        setLinksOpen(true);
                      }}
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-[#EA580C] hover:underline"
                    >
                      <Edit3 className="w-3 h-3" />
                      <span>تعديل</span>
                    </button>
                  </div>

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
                          onClick={() => setLinksPopoverOpen(false)}
                          className="w-full px-2.5 py-2 rounded-xl hover:bg-stone-50 flex items-center justify-between gap-2 text-xs font-bold text-zinc-800 transition-colors"
                        >
                          <span className="inline-flex items-center gap-2">
                            <PlatformIcon platform={platform.key} className="w-4 h-4 text-stone-500" />
                            <span>{platform.label}</span>
                          </span>
                          <ExternalLink className="w-3.5 h-3.5 text-stone-400" />
                        </a>
                      );
                    }
                    return (
                      <button
                        key={platform.key}
                        type="button"
                        onClick={() => {
                          setLinksPopoverOpen(false);
                          setLinksOpen(true);
                        }}
                        className="w-full px-2.5 py-2 rounded-xl hover:bg-stone-50 flex items-center justify-between gap-2 text-xs font-semibold text-stone-500 transition-colors"
                      >
                        <span className="inline-flex items-center gap-2">
                          <PlatformIcon platform={platform.key} className="w-4 h-4 text-stone-400" />
                          <span>إضافة رابط {platform.label}</span>
                        </span>
                        <Plus className="w-3.5 h-3.5 text-stone-400" />
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Settings Button */}
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              title="الإعدادات والمزامنة والنسخ الاحتياطي"
              className="inline-flex items-center gap-1.5 p-2 sm:px-3 sm:py-2 rounded-xl border border-stone-200/80 bg-white hover:bg-stone-50 text-stone-600 hover:text-zinc-900 text-xs font-bold transition-colors"
            >
              {cloudMode && <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />}
              <span className="hidden sm:inline">{cloudMode ? 'متزامن' : 'الإعدادات'}</span>
              <Settings className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
            </button>

            {userEmail && (
              <button
                type="button"
                onClick={() => void handleSignOut()}
                title={`تسجيل الخروج (${userEmail})`}
                aria-label="تسجيل الخروج"
                className="p-2 rounded-xl border border-stone-200/80 bg-white hover:bg-rose-50 text-stone-500 hover:text-rose-600 transition-colors"
              >
                <LogOut className="w-4 h-4" />
              </button>
            )}

            {/* Single Prominent Brand CTA */}
            <button
              type="button"
              onClick={() => openEditor(null, 'basics')}
              className="inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-2 rounded-xl bg-[#EA580C] hover:bg-[#C2410C] active:scale-[0.99] text-white text-xs sm:text-sm font-extrabold shadow-xs transition-all"
            >
              <Plus className="w-4 h-4" />
              <span className="hidden sm:inline">منتج جديد</span>
              <span className="sm:hidden">جديد</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Workspace */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-5 space-y-5">
        {/* 2. Single Clean Search & Filter Row */}
        <section className="bg-white rounded-2xl border border-stone-200/80 p-2.5 flex flex-col lg:flex-row lg:items-center gap-2.5 shadow-[0_1px_2px_rgba(24,24,27,0.03)]">
          {/* Search Input */}
          <div className="relative lg:w-72 shrink-0">
            <Search className="w-4 h-4 text-stone-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ابحث باسم المنتج أو النص..."
              className="w-full rounded-xl bg-stone-50 focus:bg-white border border-stone-200/70 focus:border-zinc-900 pr-9 pl-8 py-2 text-sm sm:text-xs text-zinc-900 placeholder:text-stone-400 focus:outline-none transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="مسح البحث"
                className="absolute left-2 top-1/2 -translate-y-1/2 p-1 rounded-full bg-stone-200/80 text-stone-600"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>

          {/* Status Tabs */}
          <div className="flex items-center gap-1 p-1 rounded-xl bg-stone-100 overflow-x-auto custom-scrollbar flex-1 min-w-0">
            {statusTabs.map((tab) => {
              const isActive = statusFilter === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setStatusFilter(tab.key)}
                  className={`py-1.5 px-2.5 rounded-lg text-xs font-bold whitespace-nowrap transition-all inline-flex items-center gap-1.5 ${
                    isActive
                      ? 'bg-white text-zinc-900 shadow-2xs'
                      : 'text-stone-600 hover:text-zinc-900'
                  }`}
                >
                  {tab.dotClass && (
                    <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${tab.dotClass}`} />
                  )}
                  <span>{tab.label}</span>
                  <span
                    className={`text-[11px] tabular-nums ${
                      isActive ? 'text-stone-500' : 'text-stone-400'
                    }`}
                  >
                    {tab.count.toLocaleString('ar-EG')}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Quiet Secondary Controls: View Mode + Sort + Destination Filter */}
          <div className="flex items-center gap-1.5 flex-wrap shrink-0">
            <div className="flex items-center gap-0.5 p-1 rounded-xl bg-stone-100/90">
              <button
                type="button"
                onClick={() => setViewMode('cards')}
                className={`inline-flex items-center gap-1 py-1 px-2 rounded-lg text-[11px] font-bold whitespace-nowrap transition-all ${
                  viewMode === 'cards'
                    ? 'bg-white text-zinc-900 shadow-2xs'
                    : 'text-stone-600 hover:text-zinc-900'
                }`}
              >
                <LayoutGrid className="w-3 h-3" />
                <span>البطاقات</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('week')}
                className={`inline-flex items-center gap-1 py-1 px-2 rounded-lg text-[11px] font-bold whitespace-nowrap transition-all ${
                  viewMode === 'week'
                    ? 'bg-white text-zinc-900 shadow-2xs'
                    : 'text-stone-600 hover:text-zinc-900'
                }`}
              >
                <CalendarDays className="w-3 h-3" />
                <span>جدول الأسبوع</span>
              </button>
            </div>

            {viewMode === 'cards' && (
              <button
                type="button"
                onClick={() => {
                  setSortMode((prev) => {
                    const next: SortMode = prev === 'updated' ? 'schedule' : 'updated';
                    try {
                      localStorage.setItem(SORT_MODE_STORAGE_KEY, next);
                    } catch {
                      // Ignore storage write errors
                    }
                    return next;
                  });
                }}
                title={
                  sortMode === 'updated'
                    ? 'الترتيب الحالي: الأحدث — اضغط للترتيب حسب الموعد (الأحدث فوق والأقدم تحت)'
                    : 'الترتيب الحالي: حسب الموعد (الأحدث فوق والأقدم تحت) — اضغط للعودة للأحدث'
                }
                className={`inline-flex items-center gap-1 py-1.5 px-2.5 rounded-xl border text-[11px] font-bold transition-colors ${
                  sortMode === 'schedule'
                    ? 'bg-[#18181B] border-[#18181B] text-white'
                    : 'bg-stone-50 border-stone-200/80 text-stone-600 hover:text-zinc-900'
                }`}
              >
                <ArrowUpDown className="w-3 h-3" />
                <span>{sortMode === 'schedule' ? 'حسب الموعد' : 'الأحدث'}</span>
              </button>
            )}

            <div className="flex items-center gap-1 p-1 rounded-xl bg-stone-100/80">
              {(
                [
                  { key: 'all', label: 'الكل' },
                  { key: 'social_store', label: 'سوشيال + المتجر' },
                  { key: 'social', label: 'سوشيال فقط' },
                ] as const
              ).map((opt) => {
                const active = targetFilter === opt.key;
                return (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => setTargetFilter(opt.key)}
                    className={`py-1 px-2 rounded-lg text-[11px] font-bold whitespace-nowrap transition-all ${
                      active
                        ? 'bg-[#18181B] text-white'
                        : 'text-stone-600 hover:text-zinc-900'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* Store Readiness Sub-Filter (only inside "باقي المتجر") */}
        {statusFilter === 'store_pending' && (
          <div className="flex flex-wrap items-center gap-2 px-1">
            <span className="text-xs font-bold text-stone-500">جاهزية الرفع للمتجر:</span>
            <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-white border border-stone-200/80">
              {(
                [
                  { key: 'all', label: 'الكل', count: counts.storePending },
                  { key: 'ready', label: 'جاهز للرفع للمتجر', count: counts.storeReady },
                  { key: 'needs_prep', label: 'ناقص تجهيز', count: counts.storeNeedsPrep },
                ] as const
              ).map((sub) => {
                const active = storeReadinessFilter === sub.key;
                return (
                  <button
                    key={sub.key}
                    type="button"
                    onClick={() => setStoreReadinessFilter(sub.key)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all inline-flex items-center gap-1.5 ${
                      active
                        ? sub.key === 'ready'
                          ? 'bg-emerald-600 text-white'
                          : 'bg-[#18181B] text-white'
                        : 'text-stone-600 hover:text-zinc-900'
                    }`}
                  >
                    <span>{sub.label}</span>
                    <span className={`tabular-nums text-[11px] ${active ? 'opacity-85' : 'text-stone-400'}`}>
                      {sub.count.toLocaleString('ar-EG')}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* 1-Click Bulk Cloud Cleanup Banner (only when published_live items can be optimized/cleaned) */}
        {cloudMode && bulkCleanupStats.eligible.length > 0 && (
          <div className="px-4 py-3 rounded-2xl bg-white border border-stone-200/90 shadow-[0_1px_2px_rgba(24,24,27,0.03)] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="w-8 h-8 rounded-xl bg-stone-100 text-zinc-800 flex items-center justify-center shrink-0">
                <Archive className="w-4 h-4" />
              </span>
              <div className="text-xs sm:text-sm min-w-0">
                <span className="font-extrabold text-zinc-900">صيانة سريعة للسحابة:</span>{' '}
                <span className="text-stone-600 font-semibold">
                  {[
                    bulkCleanupStats.webpProducts > 0
                      ? `${bulkCleanupStats.webpProducts.toLocaleString('ar-EG')} منتج منشور جاهز للتحويل لـ WebP`
                      : null,
                    bulkCleanupStats.videoProducts > 0
                      ? `${bulkCleanupStats.videoProducts.toLocaleString('ar-EG')} فيديو سحابي منشور${
                          bulkCleanupStats.videoBytes > 0
                            ? ` (~${(bulkCleanupStats.videoBytes / (1024 * 1024)).toFixed(1)} MB)`
                            : ''
                        }`
                      : null,
                  ]
                    .filter(Boolean)
                    .join(' • ')}
                </span>
              </div>
            </div>

            <button
              type="button"
              disabled={bulkCleanupProgress !== null}
              onClick={() => void handleBulkCloudCleanup()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#18181B] hover:bg-zinc-800 disabled:opacity-60 text-white text-xs font-extrabold transition-colors shrink-0"
            >
              {bulkCleanupProgress ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>
                    جاري التنظيف {bulkCleanupProgress.done.toLocaleString('ar-EG')}/
                    {bulkCleanupProgress.total.toLocaleString('ar-EG')}...
                  </span>
                </>
              ) : (
                <>
                  <Archive className="w-3.5 h-3.5" />
                  <span>تنظيف السحابة الآن</span>
                </>
              )}
            </button>
          </div>
        )}

        {/* Storage Danger Alert (>85%) */}
        {storageUsage && storageUsage.percent > 85 && (
          <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs sm:text-sm font-semibold flex items-center gap-2.5">
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>
              تحذير مساحة التخزين: تم استهلاك {storageUsage.totalMB.toFixed(2)} MB من أصل{' '}
              {storageUsage.limitMB} MB ({Math.round(storageUsage.percent)}%) في باقة Supabase المجانية — يمكنك تخفيف صور المنتجات المكتملة للأرشيف.
            </span>
          </div>
        )}

        {/* Friendly Notice Banner */}
        {noticeBanner && (
          <div
            className={`px-4 py-3 rounded-2xl border text-xs sm:text-sm font-semibold flex items-center justify-between gap-2 ${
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
          <div className="px-4 py-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs sm:text-sm font-semibold">
            {error}
          </div>
        )}

        {/* Products Grid */}
        {loading ? (
          <div className="py-20 flex flex-col items-center justify-center gap-3 text-stone-500">
            <Loader2 className="w-7 h-7 animate-spin text-[#EA580C]" />
            <span className="text-sm font-semibold">جاري تحميل منتجاتك...</span>
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="bg-white rounded-2xl border border-dashed border-stone-300 py-16 px-4 text-center space-y-3">
            <div className="w-12 h-12 mx-auto rounded-2xl bg-stone-100 text-stone-500 flex items-center justify-center">
              <Package className="w-6 h-6" />
            </div>
            <h3 className="text-base font-extrabold text-zinc-900">
              {products.length === 0 ? 'لا توجد منتجات بعد' : 'لا توجد منتجات مطابقة'}
            </h3>
            <p className="text-sm text-stone-500 max-w-md mx-auto">
              {products.length === 0
                ? 'اضغط «منتج جديد» لرفع الصور وتجهيز بيانات السوشيال والمتجر.'
                : 'جرّب تغيير الفلتر أو مسح كلمة البحث لعرض منتجاتك.'}
            </p>
            {products.length === 0 && (
              <button
                type="button"
                onClick={() => openEditor(null, 'basics')}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#EA580C] hover:bg-[#C2410C] text-white text-sm font-extrabold shadow-xs"
              >
                <Plus className="w-4 h-4" />
                <span>إضافة أول منتج</span>
              </button>
            )}
          </div>
        ) : viewMode === 'week' ? (
          <Suspense
            fallback={
              <div className="py-16 flex flex-col items-center justify-center gap-2 text-stone-500">
                <Loader2 className="w-6 h-6 animate-spin text-[#EA580C]" />
                <span className="text-xs font-semibold">جاري تجهيز جدول الأسبوع...</span>
              </div>
            }
          >
            <WeeklyScheduleView
              products={filteredProducts}
              now={nowTick}
              onOpen={(p) => setActiveProductId(p.id)}
              onEdit={(p, tab) => openEditor(p, tab ?? 'social')}
              onQuickSchedule={handleQuickSchedule}
            />
          </Suspense>
        ) : (
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredProducts.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                cloudMode={cloudMode}
                now={nowTick}
                onOpen={(p) => setActiveProductId(p.id)}
                onEdit={(p, tab) => openEditor(p, tab ?? 'basics')}
                onDelete={(p) => setDeletingProduct(p)}
                onUpdatePublishState={handleUpdatePublishState}
                onRequestMetaPublish={handleRequestMetaPublish}
                onCancelMetaPublish={handleCancelMetaPublish}
                onArchiveImages={handleArchiveProductImages}
                onDeleteCloudVideos={handleDeleteProductCloudVideos}
                onConvertToJpeg={handleConvertProductToJpeg}
              />
            ))}
          </section>
        )}
      </main>

      {/* Product Detail Modal */}
      {activeProduct && (
        <Suspense fallback={null}>
          <ProductDetailModal
            key={activeProduct.id}
            product={activeProduct}
            platformLinks={cloudSettings.platformLinks}
            cloudMode={cloudMode}
            now={nowTick}
            onClose={() => setActiveProductId(null)}
            onEdit={(p, tab) => {
              setActiveProductId(null);
              openEditor(p, tab ?? 'basics');
            }}
            onDelete={(p) => setDeletingProduct(p)}
            onOpenPlatformLinks={() => setLinksOpen(true)}
            onUpdatePublishState={handleUpdatePublishState}
            onRequestMetaPublish={handleRequestMetaPublish}
            onCancelMetaPublish={handleCancelMetaPublish}
            onArchiveImages={handleArchiveProductImages}
            onDeleteCloudVideos={handleDeleteProductCloudVideos}
          />
        </Suspense>
      )}

      {/* Product Add/Edit 3-Step Modal */}
      {editingProduct !== undefined && (
        <Suspense fallback={null}>
          <ProductEditorModal
            key={editingProduct ? `${editingProduct.id}-${editorInitialTab}` : `new-${editorInitialTab}`}
            initialProduct={editingProduct}
            initialTab={editorInitialTab}
            initialNotice={editorNotice}
            existingProducts={products}
            cloudSettings={cloudSettings}
            storageUsage={storageUsage}
            onStorageChanged={() => void refreshStorageUsage()}
            onClose={() => {
              setEditorNotice(null);
              setEditingProduct(undefined);
            }}
            onSave={handleSaveProduct}
          />
        </Suspense>
      )}

      {/* Fixed Platform Links Modal */}
      {linksOpen && (
        <Suspense fallback={null}>
          <PlatformLinksModal
            links={cloudSettings.platformLinks}
            onClose={() => setLinksOpen(false)}
            onSave={handleSavePlatformLinks}
          />
        </Suspense>
      )}

      {/* Settings Modal */}
      {settingsOpen && (
        <Suspense fallback={null}>
          <SettingsModal
            settings={cloudSettings}
            productCount={products.length}
            onClose={() => setSettingsOpen(false)}
            onSaveSettings={handleSaveSettings}
            onExportJson={() => exportProductsJson(products)}
            onImportJson={(txt) => setProducts(importLocalProductsJson(txt))}
            onResetDemo={() => setProducts(resetLocalDemoProducts())}
          />
        </Suspense>
      )}

      {/* Delete Confirmation Dialog */}
      {deletingProduct && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="تأكيد حذف المنتج"
          className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget && !deleteLoading) setDeletingProduct(null);
          }}
        >
          <div className="bg-white w-full max-w-md rounded-2xl border border-stone-200/80 p-6 space-y-4 shadow-2xl">
            <div className="flex items-center gap-3 text-rose-600">
              <div className="w-10 h-10 rounded-xl bg-rose-50 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <h3 className="font-extrabold text-zinc-900 text-base">تأكيد حذف المنتج</h3>
            </div>
            <p className="text-sm text-stone-600 leading-relaxed">
              هل أنت متأكد من حذف المنتج{' '}
              <strong className="text-zinc-900">«{deletingProduct.name}»</strong>؟ لا يمكن التراجع عن هذه الخطوة.
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={deleteLoading}
                onClick={() => setDeletingProduct(null)}
                className="px-4 py-2 rounded-xl border border-stone-200 bg-white text-stone-700 text-sm font-bold hover:bg-stone-50"
              >
                إلغاء
              </button>
              <button
                type="button"
                disabled={deleteLoading}
                onClick={() => void handleConfirmDelete()}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-extrabold disabled:opacity-60"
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
