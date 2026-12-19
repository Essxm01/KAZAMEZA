import {
  AlertTriangle,
  Archive,
  ArrowRight,
  CalendarClock,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  Clock,
  Copy,
  Download,
  Edit3,
  ExternalLink,
  Film,
  Image as ImageIcon,
  Loader2,
  Play,
  RefreshCw,
  Send,
  Share2,
  StickyNote,
  Store,
  Trash2,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { PLATFORMS } from '../constants/platforms';
import { normalizeUrl } from '../services/storage';
import type { PlatformLinks, Product } from '../types';
import {
  copyImageToClipboard,
  downloadAllImagesAsZip,
  downloadSingleImage,
  formatBytesShort,
  isMobileShareSupported,
  isVideoMedia,
  shareProductImages,
} from '../utils/imageUtils';
import {
  formatArabicSchedule,
  getFacebookPostUrl,
  getSocialLifecycleState,
  isScheduledInPast,
} from '../utils/scheduleUtils';
import {
  computeDiscountPercent,
  formatSetSizesSummary,
  getStoreSummaryDisplay,
  getVariantFinalPrice,
} from '../utils/storeUtils';
import { PlatformIcon } from './PlatformIcon';
import type { PublishStatePatch } from './ProductCard';
import type { EditorTab } from './ProductEditorModal';

interface ProductDetailModalProps {
  product: Product;
  platformLinks: PlatformLinks;
  cloudMode: boolean;
  now?: Date;
  onClose: () => void;
  onEdit: (product: Product, initialTab?: EditorTab) => void;
  onDelete: (product: Product) => void;
  onOpenPlatformLinks: () => void;
  onUpdatePublishState: (product: Product, nextState: PublishStatePatch) => Promise<void>;
  onRequestMetaPublish: (product: Product) => Promise<void>;
  onCancelMetaPublish: (product: Product) => Promise<void>;
  onArchiveImages: (product: Product) => Promise<void>;
  onDeleteCloudVideos: (product: Product) => Promise<void>;
}

export function ProductDetailModal({
  product,
  platformLinks,
  cloudMode,
  now,
  onClose,
  onEdit,
  onDelete,
  onOpenPlatformLinks,
  onUpdatePublishState,
  onRequestMetaPublish,
  onCancelMetaPublish,
  onArchiveImages,
  onDeleteCloudVideos,
}: ProductDetailModalProps) {
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [dragOffset, setDragOffset] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const pointerStartXRef = useRef<number | null>(null);

  const [detailTab, setDetailTab] = useState<'social' | 'store'>('social');
  const [copiedKey, setCopiedKey] = useState<'unified' | 'facebook' | 'instagram' | null>(null);
  const [copiedImageId, setCopiedImageId] = useState<string | null>(null);
  const [zipLoading, setZipLoading] = useState(false);
  const [shareLoading, setShareLoading] = useState(false);
  const [busyAction, setBusyAction] = useState<'state' | 'meta' | 'archive' | 'video' | null>(null);
  const [feedbackError, setFeedbackError] = useState<string | null>(null);

  const isReschedulePending = Boolean(
    product.socialPublished &&
      (product.metaStatus === 'ready' || product.metaStatus === 'awaiting_approval'),
  );
  const effectiveMetaStatus =
    product.socialPublished && !isReschedulePending ? 'scheduled' : product.metaStatus;
  const socialState = isReschedulePending
    ? 'meta_pending'
    : getSocialLifecycleState(product, now);
  const fbPostUrl = getFacebookPostUrl(product.fbPostId);
  const formattedSchedule = formatArabicSchedule(product.scheduledAt);
  const scheduleInPast =
    effectiveMetaStatus === 'draft' &&
    Boolean(product.scheduledAt && isScheduledInPast(product.scheduledAt, now));
  const hasCloudImages = product.images.some((img) => Boolean(img.path) && !isVideoMedia(img));
  const hasCloudVideos = product.images.some((img) => Boolean(img.path) && isVideoMedia(img));
  const canConvertToWebp =
    cloudMode && socialState === 'published_live' && !product.imagesArchived && hasCloudImages;
  const canDeleteCloudVideos =
    cloudMode && socialState === 'published_live' && hasCloudVideos;
  const isStoreProduct = product.publishTarget === 'social_store';
  const storeSummary = isStoreProduct ? getStoreSummaryDisplay(product.storeData) : null;
  const safeDetailTab = detailTab === 'store' && !isStoreProduct ? 'social' : detailTab;

  const fbText = product.content.facebook;
  const igText = product.content.instagram;
  const hasDistinctCaptions =
    fbText.trim().length > 0 && igText.trim().length > 0 && fbText.trim() !== igText.trim();
  const unifiedText = fbText.trim() ? fbText : igText;

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  const images = product.images;
  const hasMultiple = images.length > 1;
  const safeImageIndex = images.length > 0 ? Math.min(activeImageIndex, images.length - 1) : 0;
  const activeImage = images[safeImageIndex];
  const shareAvailable = isMobileShareSupported();

  const goPrevImage = () => {
    if (!hasMultiple) return;
    setActiveImageIndex((i) => (i - 1 + images.length) % images.length);
  };

  const goNextImage = () => {
    if (!hasMultiple) return;
    setActiveImageIndex((i) => (i + 1) % images.length);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!hasMultiple || e.button !== 0) return;
    if ((e.target as HTMLElement).closest('button, video')) return;
    pointerStartXRef.current = e.clientX;
    setIsDragging(true);
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging || pointerStartXRef.current === null) return;
    setDragOffset(e.clientX - pointerStartXRef.current);
  };

  const finishDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging || pointerStartXRef.current === null) return;
    const delta = e.clientX - pointerStartXRef.current;
    if (Math.abs(delta) > 36) {
      if (delta < 0) goNextImage();
      else goPrevImage();
    }
    pointerStartXRef.current = null;
    setIsDragging(false);
    setDragOffset(0);
  };

  const handleCopyText = async (key: 'unified' | 'facebook' | 'instagram', text: string) => {
    if (!text.trim()) return;
    setFeedbackError(null);
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => {
        setCopiedKey((prev) => (prev === key ? null : prev));
      }, 2000);
    } catch {
      setFeedbackError('تعذر النسخ التلقائي — يمكنك تحديد النص ونسخه يدوياً.');
    }
  };

  const handleCopyImage = async () => {
    if (!activeImage) return;
    setFeedbackError(null);
    try {
      await copyImageToClipboard(activeImage.url);
      setCopiedImageId(activeImage.id);
      setTimeout(() => setCopiedImageId(null), 2000);
    } catch (err) {
      setFeedbackError(err instanceof Error ? err.message : 'تعذر نسخ الصورة، استخدم زر التحميل.');
    }
  };

  const handleShareImages = async () => {
    if (images.length === 0) return;
    setShareLoading(true);
    setFeedbackError(null);
    try {
      const ok = await shareProductImages(product.name, images);
      if (!ok) {
        setFeedbackError('المتصفح لا يدعم المشاركة المباشرة — استخدم زر التحميل.');
      }
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') return;
      setFeedbackError('تعذر فتح قائمة المشاركة — استخدم زر تحميل الصورة.');
    } finally {
      setShareLoading(false);
    }
  };

  const handleDownloadSingle = async (img: (typeof images)[number]) => {
    setFeedbackError(null);
    try {
      await downloadSingleImage(img, product.name);
    } catch (err) {
      setFeedbackError(err instanceof Error ? err.message : 'تعذر تحميل الصورة.');
    }
  };

  const handleDownloadZip = async () => {
    if (images.length === 0) return;
    setZipLoading(true);
    setFeedbackError(null);
    try {
      await downloadAllImagesAsZip(product.name, images);
    } catch (err) {
      setFeedbackError(err instanceof Error ? err.message : 'تعذر إنشاء ملف الصور المضغوط.');
    } finally {
      setZipLoading(false);
    }
  };

  const runPublishPatch = async (patch: PublishStatePatch) => {
    if (busyAction) return;
    setBusyAction('state');
    setFeedbackError(null);
    try {
      await onUpdatePublishState(product, patch);
    } catch (err) {
      setFeedbackError(err instanceof Error ? err.message : 'تعذر تحديث الحالة.');
    } finally {
      setBusyAction(null);
    }
  };

  const runMetaAction = async (action: 'request' | 'cancel') => {
    if (busyAction) return;
    setBusyAction('meta');
    setFeedbackError(null);
    try {
      if (action === 'request') {
        await onRequestMetaPublish(product);
      } else {
        await onCancelMetaPublish(product);
      }
    } catch (err) {
      setFeedbackError(err instanceof Error ? err.message : 'تعذر تحديث حالة إرسال Meta.');
    } finally {
      setBusyAction(null);
    }
  };

  const runArchive = async () => {
    if (busyAction) return;
    setBusyAction('archive');
    setFeedbackError(null);
    try {
      await onArchiveImages(product);
    } catch (err) {
      setFeedbackError(err instanceof Error ? err.message : 'تعذر تحويل الصور إلى WebP.');
    } finally {
      setBusyAction(null);
    }
  };

  const runDeleteCloudVideos = async () => {
    if (busyAction) return;
    setBusyAction('video');
    setFeedbackError(null);
    try {
      await onDeleteCloudVideos(product);
      setActiveImageIndex(0);
    } catch (err) {
      setFeedbackError(err instanceof Error ? err.message : 'تعذر حذف الفيديو من السحابة.');
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={product.name}
      className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-[#F7F7F5] w-full h-[96vh] sm:h-auto sm:max-w-4xl rounded-t-3xl sm:rounded-3xl shadow-2xl border border-stone-200/80 overflow-hidden sm:my-auto sm:max-h-[92vh] flex flex-col">
        {/* Clean Sticky Header */}
        <div className="bg-white px-4 sm:px-6 py-3.5 border-b border-stone-200/80 flex items-center justify-between gap-3 sticky top-0 z-20">
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <button
              type="button"
              onClick={onClose}
              aria-label="رجوع"
              className="sm:hidden p-2 -mr-1 rounded-xl bg-stone-100 text-stone-700 shrink-0"
            >
              <ArrowRight className="w-4 h-4" />
            </button>
            <h2 className="text-base sm:text-lg font-extrabold text-zinc-900 truncate">
              {product.name}
            </h2>
            <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-stone-100 text-stone-600 shrink-0">
              {isStoreProduct ? 'سوشيال + المتجر' : 'سوشيال فقط'}
            </span>
            {product.isPublished ? (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-600 text-white shrink-0">
                <CheckCircle2 className="w-3 h-3" />
                <span>مكتمل</span>
              </span>
            ) : socialState === 'published_live' ? (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 shrink-0">
                <CheckCircle2 className="w-3 h-3" />
                <span>تم النشر سوشيال</span>
              </span>
            ) : socialState === 'scheduled_future' ? (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-sky-50 text-sky-700 border border-sky-200 shrink-0">
                <Clock className="w-3 h-3" />
                <span>مجدول سوشيال</span>
              </span>
            ) : null}
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="hidden sm:inline-flex p-2 rounded-xl hover:bg-stone-100 text-stone-500 hover:text-zinc-900 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="p-4 sm:p-6 overflow-y-auto custom-scrollbar space-y-5 flex-1">
          {feedbackError && (
            <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs sm:text-sm font-semibold">
              {feedbackError}
            </div>
          )}

          {product.notes && (
            <div className="px-4 py-3 rounded-2xl bg-amber-50/70 border border-amber-200/70 text-amber-950 flex items-start gap-2.5 text-xs sm:text-sm">
              <StickyNote className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <p className="leading-relaxed whitespace-pre-wrap">{product.notes}</p>
            </div>
          )}

          {/* Clean Images Gallery */}
          <section className="bg-white rounded-2xl border border-stone-200/80 p-4 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ImageIcon className="w-4 h-4 text-stone-400" />
                <h3 className="font-extrabold text-zinc-900 text-sm">
                  صور المنتج ({images.length})
                </h3>
                {product.imagesArchived && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-stone-100 text-stone-500 text-[11px] font-bold">
                    <Archive className="w-3 h-3" />
                    <span>صور WebP خفيفة وجاهزة للمتجر</span>
                  </span>
                )}
              </div>

              {images.length > 0 && (
                <button
                  type="button"
                  onClick={handleDownloadZip}
                  disabled={zipLoading}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-stone-200 bg-white hover:bg-stone-50 disabled:opacity-60 text-zinc-800 text-xs font-bold transition-colors"
                >
                  <Archive className="w-3.5 h-3.5 text-stone-500" />
                  <span>{zipLoading ? 'جاري التجهيز...' : `تحميل الكل (${images.length})`}</span>
                </button>
              )}
            </div>

            {images.length === 0 ? (
              <div className="py-10 text-center rounded-xl bg-stone-50 border border-dashed border-stone-200 text-stone-500 text-sm">
                لا توجد صور لهذا المنتج حالياً.
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-start">
                <div className="lg:col-span-8 space-y-2.5">
                  <div
                    onPointerDown={handlePointerDown}
                    onPointerMove={handlePointerMove}
                    onPointerUp={finishDrag}
                    onPointerCancel={finishDrag}
                    className={`relative aspect-[16/10] rounded-xl overflow-hidden bg-stone-100 select-none touch-pan-y ${
                      hasMultiple ? 'cursor-grab active:cursor-grabbing' : ''
                    }`}
                  >
                    <div
                      dir="ltr"
                      className={`w-full h-full flex ${
                        isDragging ? '' : 'transition-transform duration-300 ease-out'
                      }`}
                      style={{
                        transform: `translateX(calc(-${safeImageIndex * 100}% + ${dragOffset}px))`,
                      }}
                    >
                      {images.map((img, idx) =>
                        isVideoMedia(img) ? (
                          <div
                            key={img.id}
                            className="w-full h-full shrink-0 bg-zinc-950 flex items-center justify-center"
                          >
                            <video
                              src={img.url}
                              controls
                              playsInline
                              preload="metadata"
                              className="w-full h-full object-contain"
                            />
                          </div>
                        ) : (
                          <img
                            key={img.id}
                            src={img.url}
                            alt={`${product.name} - ${idx + 1}`}
                            draggable={false}
                            className="w-full h-full shrink-0 object-contain pointer-events-none select-none"
                          />
                        ),
                      )}
                    </div>

                    {hasMultiple && (
                      <>
                        <span
                          dir="ltr"
                          className="absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-full text-xs font-bold bg-zinc-950/60 backdrop-blur-md text-white tabular-nums pointer-events-none"
                        >
                          {safeImageIndex + 1} / {images.length}
                        </span>
                        <button
                          type="button"
                          onClick={goPrevImage}
                          aria-label="الصورة السابقة"
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 p-2 rounded-full bg-white/95 hover:bg-white shadow-sm text-zinc-800"
                        >
                          <ChevronRight className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={goNextImage}
                          aria-label="الصورة التالية"
                          className="absolute left-2.5 top-1/2 -translate-y-1/2 p-2 rounded-full bg-white/95 hover:bg-white shadow-sm text-zinc-800"
                        >
                          <ChevronLeft className="w-4 h-4" />
                        </button>
                      </>
                    )}
                  </div>

                  {/* Media Action Row */}
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleDownloadSingle(activeImage)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#18181B] hover:bg-zinc-800 text-white text-xs font-bold transition-colors"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>
                        {isVideoMedia(activeImage)
                          ? `تحميل الفيديو${activeImage.sizeBytes ? ` (${formatBytesShort(activeImage.sizeBytes)})` : ''}`
                          : 'تحميل الصورة'}
                      </span>
                    </button>

                    {shareAvailable ? (
                      <button
                        type="button"
                        disabled={shareLoading}
                        onClick={handleShareImages}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-stone-200 bg-white hover:bg-stone-50 text-stone-700 text-xs font-bold transition-colors"
                      >
                        <Share2 className="w-3.5 h-3.5" />
                        <span>{shareLoading ? 'جاري...' : hasMultiple ? 'مشاركة كل الملفات' : 'مشاركة'}</span>
                      </button>
                    ) : !isVideoMedia(activeImage) ? (
                      <button
                        type="button"
                        onClick={handleCopyImage}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-stone-200 bg-white hover:bg-stone-50 text-stone-700 text-xs font-bold transition-colors"
                      >
                        {copiedImageId === activeImage.id ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-emerald-600" />
                            <span className="text-emerald-700">تم النسخ</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            <span>نسخ الصورة</span>
                          </>
                        )}
                      </button>
                    ) : null}
                  </div>
                </div>

                {/* Thumbnails */}
                <div className="lg:col-span-4 flex lg:grid lg:grid-cols-3 gap-2 overflow-x-auto pb-1 lg:pb-0 custom-scrollbar">
                  {images.map((img, idx) => {
                    const isActive = idx === safeImageIndex;
                    const isVid = isVideoMedia(img);
                    return (
                      <button
                        key={img.id}
                        type="button"
                        onClick={() => setActiveImageIndex(idx)}
                        className={`relative rounded-xl overflow-hidden border-2 transition-all bg-stone-100 shrink-0 w-16 h-16 lg:w-auto lg:h-auto lg:aspect-square ${
                          isActive
                            ? 'border-[#18181B]'
                            : 'border-transparent hover:border-stone-300'
                        }`}
                      >
                        {isVid ? (
                          <div className="w-full h-full bg-zinc-900 text-white flex flex-col items-center justify-center gap-0.5">
                            <Play className="w-4 h-4 fill-white" />
                            <span className="inline-flex items-center gap-0.5 text-[9.5px] font-bold text-stone-200">
                              <Film className="w-2.5 h-2.5" />
                              <span>فيديو</span>
                            </span>
                          </div>
                        ) : (
                          <img src={img.url} alt={img.name} className="w-full h-full object-cover" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </section>

          {/* Clean Tabs: Social Media | Store Data */}
          <section className="space-y-3">
            {isStoreProduct && (
              <div className="inline-grid grid-cols-2 gap-1 p-1 rounded-2xl bg-stone-200/70">
                <button
                  type="button"
                  onClick={() => setDetailTab('social')}
                  className={`inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-xs font-extrabold transition-all ${
                    safeDetailTab === 'social'
                      ? 'bg-white text-zinc-900 shadow-2xs'
                      : 'text-stone-600 hover:text-zinc-900'
                  }`}
                >
                  <Share2 className="w-3.5 h-3.5" />
                  <span>السوشيال ميديا</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDetailTab('store')}
                  className={`inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-xs font-extrabold transition-all ${
                    safeDetailTab === 'store'
                      ? 'bg-white text-zinc-900 shadow-2xs'
                      : 'text-stone-600 hover:text-zinc-900'
                  }`}
                >
                  <Store className="w-3.5 h-3.5" />
                  <span>بيانات المتجر</span>
                </button>
              </div>
            )}

            {/* SOCIAL TAB */}
            {safeDetailTab === 'social' && (
              <div className="bg-white rounded-2xl border border-stone-200/80 p-4 sm:p-5 space-y-4">
                {/* Schedule + Social Published Toggle */}
                <div className="flex flex-wrap items-center justify-between gap-3 pb-3.5 border-b border-stone-100">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <CalendarClock
                      className={`w-4 h-4 shrink-0 ${
                        scheduleInPast ? 'text-amber-600' : 'text-stone-400'
                      }`}
                    />
                    <div className="text-xs sm:text-sm flex flex-wrap items-center gap-1.5">
                      <span className="text-stone-500 font-semibold">موعد الجدولة:</span>
                      {formattedSchedule ? (
                        <>
                          <span className="font-extrabold text-zinc-900">{formattedSchedule}</span>
                          <button
                            type="button"
                            onClick={() => onEdit(product, 'social')}
                            className="px-2 py-0.5 rounded-lg border border-stone-200 bg-stone-50 hover:bg-stone-100 text-[11px] font-bold text-zinc-700 transition-colors"
                          >
                            تغيير الموعد
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onEdit(product, 'social')}
                          className="font-bold text-[#EA580C] hover:underline"
                        >
                          تحديد الموعد الآن
                        </button>
                      )}
                      {scheduleInPast && (
                        <span className="mr-2 inline-flex items-center gap-1 text-[11px] font-bold text-amber-700">
                          <AlertTriangle className="w-3 h-3" />
                          <span>موعد سابق</span>
                        </span>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={() =>
                      void runPublishPatch({
                        publishTarget: product.publishTarget,
                        socialPublished: !product.socialPublished,
                        storePublished: product.storePublished,
                      })
                    }
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold transition-colors disabled:opacity-60 ${
                      product.socialPublished
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                        : 'bg-stone-50 border-stone-200 text-stone-700 hover:bg-stone-100'
                    }`}
                  >
                    {product.socialPublished ? (
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    ) : (
                      <Circle className="w-3.5 h-3.5 text-stone-400" />
                    )}
                    <span>{product.socialPublished ? 'تم النشر سوشيال' : 'تعليم كمنشور سوشيال'}</span>
                  </button>
                </div>

                {/* Direct Social Links Bar */}
                <div className="flex flex-wrap items-center gap-2">
                  {PLATFORMS.map((platform) => {
                    const rawLink = platformLinks[platform.key]?.trim() || '';
                    const pageUrl = rawLink ? normalizeUrl(rawLink) : '';
                    return pageUrl ? (
                      <a
                        key={platform.key}
                        href={pageUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-stone-200 bg-stone-50/80 hover:bg-stone-100 text-xs font-bold text-stone-700 transition-colors"
                      >
                        <PlatformIcon platform={platform.key} className="w-3.5 h-3.5" />
                        <span>صفحة {platform.label}</span>
                        <ExternalLink className="w-3 h-3 text-stone-400" />
                      </a>
                    ) : (
                      <button
                        key={platform.key}
                        type="button"
                        onClick={onOpenPlatformLinks}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-dashed border-stone-300 text-xs font-semibold text-stone-500 hover:text-zinc-900"
                      >
                        <PlatformIcon platform={platform.key} className="w-3.5 h-3.5" />
                        <span>ربط صفحة {platform.label}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Caption(s) */}
                {!hasDistinctCaptions ? (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-stone-500">
                        نص المنشور (فيسبوك وإنستجرام)
                      </span>
                      {unifiedText.trim() && (
                        <span dir="ltr" className="text-[11px] font-semibold text-stone-400 tabular-nums">
                          {unifiedText.length.toLocaleString('ar-EG')} حرف
                        </span>
                      )}
                    </div>

                    {unifiedText.trim() ? (
                      <div
                        dir="rtl"
                        className="rounded-xl bg-stone-50 border border-stone-200/70 p-4 text-sm text-zinc-900 leading-relaxed whitespace-pre-wrap text-right select-all"
                      >
                        {unifiedText}
                      </div>
                    ) : (
                      <div className="rounded-xl bg-stone-50 border border-dashed border-stone-200 p-6 text-center text-xs text-stone-400">
                        لا يوجد نص منشور مكتوب بعد.{' '}
                        <button
                          type="button"
                          onClick={() => onEdit(product, 'social')}
                          className="text-[#EA580C] font-bold hover:underline"
                        >
                          إضافة النص الآن
                        </button>
                      </div>
                    )}

                    {unifiedText.trim() && (
                      <div className="flex justify-end">
                        <button
                          type="button"
                          onClick={() => void handleCopyText('unified', unifiedText)}
                          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-extrabold transition-colors ${
                            copiedKey === 'unified'
                              ? 'bg-emerald-600 text-white'
                              : 'bg-[#18181B] hover:bg-zinc-800 text-white'
                          }`}
                        >
                          {copiedKey === 'unified' ? (
                            <>
                              <Check className="w-3.5 h-3.5" />
                              <span>تم النسخ!</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5" />
                              <span>نسخ نص المنشور</span>
                            </>
                          )}
                        </button>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {PLATFORMS.map((platform) => {
                      const text = product.content[platform.key];
                      const isCopied = copiedKey === platform.key;
                      return (
                        <div
                          key={platform.key}
                          className="rounded-xl border border-stone-200/80 p-3.5 flex flex-col gap-2.5 bg-stone-50/50"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-zinc-900">
                              <PlatformIcon platform={platform.key} className="w-3.5 h-3.5 text-stone-500" />
                              <span>{platform.label}</span>
                            </span>
                            <span dir="ltr" className="text-[11px] text-stone-400 tabular-nums">
                              {text.length.toLocaleString('ar-EG')} حرف
                            </span>
                          </div>
                          <div
                            dir="rtl"
                            className="flex-1 min-h-[120px] rounded-lg bg-white border border-stone-200/70 p-3 text-sm text-zinc-900 leading-relaxed whitespace-pre-wrap text-right select-all"
                          >
                            {text}
                          </div>
                          <div className="flex justify-end">
                            <button
                              type="button"
                              onClick={() => void handleCopyText(platform.key, text)}
                              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                                isCopied
                                  ? 'bg-emerald-600 text-white'
                                  : 'bg-[#18181B] hover:bg-zinc-800 text-white'
                              }`}
                            >
                              {isCopied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                              <span>{isCopied ? 'تم النسخ!' : `نسخ ${platform.label}`}</span>
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* STORE DATA TAB */}
            {safeDetailTab === 'store' && storeSummary && (
              <div className="bg-white rounded-2xl border border-stone-200/80 p-4 sm:p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 pb-3.5 border-b border-stone-100">
                  <div>
                    <div className="text-sm font-extrabold text-zinc-900">
                      ملخص صفحة المنتج في المتجر
                    </div>
                    <div className="text-xs text-stone-500 mt-0.5">
                      الحالة المطلوبة:{' '}
                      <strong className="text-zinc-800">
                        {storeSummary.storeStatus === 'published'
                          ? 'نشر مباشر على المتجر'
                          : 'حفظ كمسودة للمراجعة'}
                      </strong>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={busyAction !== null}
                      onClick={() =>
                        void runPublishPatch({
                          publishTarget: product.publishTarget,
                          socialPublished: product.socialPublished,
                          storePublished: !product.storePublished,
                        })
                      }
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold transition-colors disabled:opacity-60 ${
                        product.storePublished
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                          : 'bg-stone-50 border-stone-200 text-stone-700 hover:bg-stone-100'
                      }`}
                    >
                      {product.storePublished ? (
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      ) : (
                        <Circle className="w-3.5 h-3.5 text-stone-400" />
                      )}
                      <span>{product.storePublished ? 'تمت الإضافة للمتجر' : 'تعليم كمنشور للمتجر'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onEdit(product, 'store')}
                      className="px-3 py-1.5 rounded-xl border border-stone-200 bg-white hover:bg-stone-50 text-xs font-bold text-stone-700"
                    >
                      تعديل بيانات المتجر
                    </button>
                  </div>
                </div>

                {/* Price & Categories */}
                {storeSummary.isComplete ? (
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl bg-stone-50 border border-stone-200/70">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {storeSummary.categoryLabels.map((label) => (
                          <span
                            key={label}
                            className="px-2.5 py-1 rounded-lg bg-white border border-stone-200 text-zinc-800 text-xs font-bold"
                          >
                            {label}
                          </span>
                        ))}
                        {storeSummary.badge && (
                          <span className="px-2.5 py-1 rounded-lg bg-[#18181B] text-white text-xs font-bold">
                            {storeSummary.badge}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        {storeSummary.originalPriceText && (
                          <span dir="ltr" className="text-xs text-stone-400 line-through font-mono font-bold">
                            {storeSummary.originalPriceText}
                          </span>
                        )}
                        <span dir="ltr" className="text-base font-black text-zinc-900 font-mono">
                          {storeSummary.finalPriceText}
                        </span>
                        {storeSummary.discountBadge && (
                          <span dir="ltr" className="px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 text-xs font-bold">
                            {storeSummary.discountBadge}
                          </span>
                        )}
                      </div>
                    </div>

                    {product.storeData?.pricingMode === 'single' &&
                      (product.storeData.setSizes?.length ?? 0) > 0 && (
                        <div className="p-3 rounded-xl bg-amber-50/60 border border-amber-200/70 flex flex-wrap items-center justify-between gap-2 text-xs">
                          <span className="font-bold text-amber-950">
                            مقاسات القطع داخل الطقم (بسعر واحد):
                          </span>
                          <div className="flex flex-wrap items-center gap-1.5">
                            {product.storeData.setSizes!.map((size) => (
                              <span
                                key={size}
                                className="px-2.5 py-0.5 rounded-lg bg-white border border-amber-200 text-zinc-900 font-bold"
                              >
                                {size}
                              </span>
                            ))}
                            <span className="text-[11px] font-semibold text-amber-800 mr-1">
                              ({formatSetSizesSummary(product.storeData.setSizes)})
                            </span>
                          </div>
                        </div>
                      )}

                    {product.storeData?.pricingMode === 'variants' &&
                      product.storeData.variants.length > 0 && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                          {product.storeData.variants
                            .filter((v) => v.size.trim().length > 0 && v.price > 0)
                            .map((v) => {
                              const finalPrice = getVariantFinalPrice(
                                v,
                                product.storeData?.discountMode ?? 'none',
                                product.storeData?.unifiedDiscountPercent,
                              );
                              const pct = computeDiscountPercent(v.price, finalPrice);
                              return (
                                <div
                                  key={v.id}
                                  className="px-3 py-2 rounded-xl bg-stone-50 border border-stone-200/70 flex items-center justify-between gap-2 text-xs"
                                >
                                  <span className="font-bold text-zinc-800 truncate">{v.size}</span>
                                  <div className="flex items-center gap-1.5 shrink-0">
                                    {finalPrice < v.price && (
                                      <span dir="ltr" className="text-stone-400 line-through font-mono">
                                        {Math.round(v.price).toLocaleString('en-US')}
                                      </span>
                                    )}
                                    <span dir="ltr" className="font-extrabold text-zinc-900 font-mono">
                                      {Math.round(finalPrice).toLocaleString('en-US')} ج
                                    </span>
                                    {pct > 0 && (
                                      <span dir="ltr" className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                                        -{pct}%
                                      </span>
                                    )}
                                  </div>
                                </div>
                              );
                            })}
                        </div>
                      )}

                    {(product.storeData?.colors.length ||
                      product.storeData?.materials ||
                      product.storeData?.sku) && (
                      <div className="flex flex-wrap items-center gap-2 text-xs text-stone-600 pt-1">
                        {product.storeData.colors.length > 0 && (
                          <div className="flex items-center gap-1 flex-wrap">
                            <span className="font-semibold text-stone-500">الألوان:</span>
                            {product.storeData.colors.map((color) => (
                              <span
                                key={color}
                                className="px-2 py-0.5 rounded-lg bg-stone-100 text-zinc-800 font-semibold"
                              >
                                {color}
                              </span>
                            ))}
                          </div>
                        )}
                        {product.storeData.materials && (
                          <span className="px-2.5 py-0.5 rounded-lg bg-stone-100 text-stone-700 font-semibold">
                            الخامة: {product.storeData.materials}
                          </span>
                        )}
                        {product.storeData.sku && (
                          <span dir="ltr" className="px-2.5 py-0.5 rounded-lg bg-stone-100 text-stone-700 font-mono font-semibold">
                            SKU: {product.storeData.sku}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="py-8 text-center space-y-2.5 rounded-xl bg-stone-50 border border-dashed border-stone-200">
                    <p className="text-xs sm:text-sm font-semibold text-stone-500">
                      لم تكتمل بيانات المتجر لهذا المنتج بعد (يلزم القسم والسعر).
                    </p>
                    <button
                      type="button"
                      onClick={() => onEdit(product, 'store')}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#18181B] hover:bg-zinc-800 text-white text-xs font-bold"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>إكمال بيانات المتجر</span>
                    </button>
                  </div>
                )}
              </div>
            )}
          </section>
        </div>

        {/* Calm Sticky Footer */}
        <div className="bg-white px-4 sm:px-6 py-3.5 border-t border-stone-200/80 flex flex-wrap items-center justify-between gap-2.5 sticky bottom-0 z-20">
          <div className="flex items-center gap-2 flex-wrap">
            {socialState === 'published_live' ? (
              <div className="inline-flex items-center gap-2 flex-wrap">
                <span className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-50 border border-emerald-200/90 text-emerald-800 text-xs font-extrabold">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  <span>تم النشر على السوشيال ميديا</span>
                </span>
                {fbPostUrl && (
                  <a
                    href={fbPostUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-emerald-200 bg-white hover:bg-emerald-50 text-emerald-700 text-xs font-extrabold transition-colors"
                  >
                    <span>فتح البوست على فيسبوك</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>
            ) : socialState === 'scheduled_future' ? (
              <div className="inline-flex items-center gap-2 flex-wrap">
                <span className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-sky-50 border border-sky-200/90 text-sky-800 text-xs font-extrabold">
                  <Clock className="w-4 h-4 text-sky-600" />
                  <span>مجدول على Meta</span>
                </span>
                {fbPostUrl && (
                  <a
                    href={fbPostUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-sky-200 bg-white hover:bg-sky-50 text-sky-700 text-xs font-extrabold transition-colors"
                  >
                    <span>عرض البوست المجدول</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>
            ) : effectiveMetaStatus === 'ready' ? (
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-stone-100 border border-stone-200 text-xs font-bold text-zinc-800">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-stone-500" />
                <span>تم إرسال الطلب...</span>
                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={() => void runMetaAction('cancel')}
                  className="text-stone-500 hover:text-rose-600 underline"
                >
                  إلغاء
                </button>
              </div>
            ) : effectiveMetaStatus === 'awaiting_approval' ? (
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-amber-50 border border-amber-200 text-xs font-bold text-amber-900">
                <Clock className="w-3.5 h-3.5 text-amber-600" />
                <span>بانتظار موافقتك في Meta</span>
                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={() => void runMetaAction('request')}
                  className="inline-flex items-center gap-1 text-[#EA580C] hover:underline font-extrabold"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>إعادة إرسال</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                disabled={busyAction !== null}
                onClick={() => void runMetaAction('request')}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs sm:text-sm font-extrabold transition-colors disabled:opacity-60"
              >
                {busyAction === 'meta' ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Send className="w-4 h-4" />
                )}
                <span>جاهز للنشر</span>
              </button>
            )}

            {canConvertToWebp && (
              <button
                type="button"
                disabled={busyAction !== null}
                onClick={() => void runArchive()}
                title="يحوّل صور المنتج إلى WebP خفيف وعالي الجودة لتوفير مساحة Supabase وتجهيزها للمتجر"
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-stone-200 bg-white hover:bg-stone-50 text-stone-700 text-xs font-bold transition-colors disabled:opacity-60"
              >
                {busyAction === 'archive' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Archive className="w-3.5 h-3.5 text-stone-500" />
                )}
                <span>تحويل الصور لـ WebP</span>
              </button>
            )}

            {canDeleteCloudVideos && (
              <button
                type="button"
                disabled={busyAction !== null}
                onClick={() => void runDeleteCloudVideos()}
                title="يحذف الفيديو من مساحة Supabase فقط بينما تبقى النسخة الأصلية محفوظة على جهازك"
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-amber-200 bg-amber-50/70 hover:bg-amber-50 text-amber-900 text-xs font-bold transition-colors disabled:opacity-60"
              >
                {busyAction === 'video' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-amber-600" />
                ) : (
                  <Film className="w-3.5 h-3.5 text-amber-600" />
                )}
                <span>حذف الفيديو من السحابة</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onEdit(product, 'basics')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-stone-200 bg-white hover:bg-stone-50 text-zinc-800 text-xs sm:text-sm font-bold transition-colors"
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span>تعديل</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onClose();
                onDelete(product);
              }}
              title="حذف المنتج"
              className="inline-flex items-center gap-1 px-3 py-2 rounded-xl text-rose-600 hover:bg-rose-50 text-xs sm:text-sm font-bold transition-colors"
            >
              <Trash2 className="w-4 h-4" />
              <span className="hidden sm:inline">حذف</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
