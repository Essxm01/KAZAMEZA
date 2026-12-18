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
  Image as ImageIcon,
  LayoutGrid,
  Link2,
  Loader2,
  RefreshCw,
  Send,
  Share2,
  StickyNote,
  Store,
  X,
  XCircle,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { getPublishTargetMeta, PLATFORMS, PUBLISH_TARGETS } from '../constants/platforms';
import { normalizeUrl } from '../services/storage';
import type { PlatformKey, PlatformLinks, Product } from '../types';
import {
  copyImageToClipboard,
  downloadAllImagesAsZip,
  downloadSingleImage,
  isMobileShareSupported,
  shareProductImages,
} from '../utils/imageUtils';
import { formatArabicSchedule, isScheduledInPast } from '../utils/scheduleUtils';
import {
  computeDiscountPercent,
  getStoreSummaryDisplay,
  getVariantFinalPrice,
} from '../utils/storeUtils';
import { PlatformIcon } from './PlatformIcon';
import type { PublishStatePatch } from './ProductCard';

interface ProductDetailModalProps {
  product: Product;
  platformLinks: PlatformLinks;
  cloudMode: boolean;
  onClose: () => void;
  onEdit: (product: Product) => void;
  onOpenPlatformLinks: () => void;
  onUpdatePublishState: (product: Product, nextState: PublishStatePatch) => Promise<void>;
  onRequestMetaPublish: (product: Product) => Promise<void>;
  onCancelMetaPublish: (product: Product) => Promise<void>;
  onArchiveImages: (product: Product) => Promise<void>;
}

export function ProductDetailModal({
  product,
  platformLinks,
  cloudMode,
  onClose,
  onEdit,
  onOpenPlatformLinks,
  onUpdatePublishState,
  onRequestMetaPublish,
  onCancelMetaPublish,
  onArchiveImages,
}: ProductDetailModalProps) {
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [dragOffset, setDragOffset] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const pointerStartXRef = useRef<number | null>(null);

  const [mobileActiveTab, setMobileActiveTab] = useState<PlatformKey | 'all'>('instagram');
  const [copiedPlatform, setCopiedPlatform] = useState<PlatformKey | null>(null);
  const [copiedImageId, setCopiedImageId] = useState<string | null>(null);
  const [zipLoading, setZipLoading] = useState(false);
  const [shareLoading, setShareLoading] = useState(false);
  const [updatingPublish, setUpdatingPublish] = useState(false);
  const [archivingImages, setArchivingImages] = useState(false);
  const [feedbackError, setFeedbackError] = useState<string | null>(null);

  const targetMeta = getPublishTargetMeta(product.publishTarget);
  const effectiveMetaStatus = product.socialPublished ? 'scheduled' : product.metaStatus;
  const formattedSchedule = formatArabicSchedule(product.scheduledAt);
  const scheduleInPast =
    effectiveMetaStatus === 'draft' &&
    Boolean(product.scheduledAt && isScheduledInPast(product.scheduledAt));
  const hasCloudImages = product.images.some((img) => Boolean(img.path));
  const canArchiveImages =
    cloudMode && product.isPublished && !product.imagesArchived && hasCloudImages;
  const storeSummary =
    product.publishTarget === 'social_store' ? getStoreSummaryDisplay(product.storeData) : null;

  const handlePublishPatch = async (patch: PublishStatePatch) => {
    if (updatingPublish) return;
    setUpdatingPublish(true);
    setFeedbackError(null);
    try {
      await onUpdatePublishState(product, patch);
    } catch (err) {
      setFeedbackError(err instanceof Error ? err.message : 'تعذر تحديث حالة وأماكن النشر.');
    } finally {
      setUpdatingPublish(false);
    }
  };

  const handleMetaAction = async (action: 'request' | 'cancel') => {
    if (updatingPublish) return;
    setUpdatingPublish(true);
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
      setUpdatingPublish(false);
    }
  };

  const handleArchiveImages = async () => {
    if (archivingImages) return;
    setArchivingImages(true);
    setFeedbackError(null);
    try {
      await onArchiveImages(product);
    } catch (err) {
      setFeedbackError(err instanceof Error ? err.message : 'تعذر تخفيف صور الأرشيف.');
    } finally {
      setArchivingImages(false);
    }
  };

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
    if ((e.target as HTMLElement).closest('button')) return;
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

  const handleCopyText = async (platform: PlatformKey, text: string) => {
    if (!text.trim()) return;
    setFeedbackError(null);
    try {
      await navigator.clipboard.writeText(text);
      setCopiedPlatform(platform);
      setTimeout(() => {
        setCopiedPlatform((prev) => (prev === platform ? null : prev));
      }, 2200);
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
      setTimeout(() => setCopiedImageId(null), 2200);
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
      if (err instanceof Error && err.name === 'AbortError') {
        return;
      }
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

  const renderPlatformCard = (platform: (typeof PLATFORMS)[number]) => {
    const text = product.content[platform.key];
    const hasText = text.trim().length > 0;
    const isCopied = copiedPlatform === platform.key;
    const rawLink = platformLinks[platform.key]?.trim() || '';
    const pageUrl = rawLink ? normalizeUrl(rawLink) : '';

    return (
      <div
        key={platform.key}
        className="bento-card rounded-[24px] overflow-hidden flex flex-col"
      >
        <div className={`px-4 py-3.5 ${platform.softSurfaceClass} border-b border-slate-100 flex items-center justify-between gap-2`}>
          <div className="flex items-center gap-2.5 min-w-0">
            <div className={`w-9 h-9 rounded-2xl ${platform.iconBgClass} flex items-center justify-center shrink-0 shadow-xs`}>
              <PlatformIcon platform={platform.key} className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="font-extrabold text-sm text-slate-900 leading-tight">
                {platform.label}
              </div>
              <div className="text-[11px] text-slate-500 truncate">
                {platform.subtitle}
              </div>
            </div>
          </div>

          {hasText && (
            <span dir="ltr" className="text-[11px] font-bold text-slate-400 tabular-nums shrink-0">
              {text.length.toLocaleString('ar-EG')} حرف
            </span>
          )}
        </div>

        {/* Direct Page Link Bar */}
        <div className="px-4 py-2.5 border-b border-slate-100 flex items-center justify-between gap-2">
          {pageUrl ? (
            <a
              href={pageUrl}
              target="_blank"
              rel="noopener noreferrer"
              title={`فتح صفحتك على ${platform.label} (${rawLink})`}
              className={`w-full sm:w-auto justify-center sm:justify-start inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-bold transition-colors min-w-0 ${platform.linkClass}`}
            >
              <ExternalLink className="w-3.5 h-3.5 shrink-0" />
              <span className="shrink-0">فتح صفحتك على {platform.label}</span>
              <span dir="ltr" className="text-[11px] opacity-75 truncate hidden lg:inline font-mono">
                ({rawLink.replace(/^https?:\/\//i, '')})
              </span>
            </a>
          ) : (
            <button
              type="button"
              onClick={onOpenPlatformLinks}
              className="inline-flex items-center gap-1.5 py-1 text-xs font-semibold text-slate-400 hover:text-slate-700 transition-colors"
            >
              <Link2 className="w-3.5 h-3.5" />
              <span>أضف رابط صفحتك على {platform.label} للفتح السريع</span>
            </button>
          )}
        </div>

        {/* Text Body */}
        <div className="p-4 flex-1 flex flex-col gap-3">
          {hasText ? (
            <div
              dir="rtl"
              className="flex-1 min-h-[150px] rounded-2xl bg-[#F6F7F9] border border-slate-200/60 p-3.5 text-[15px] sm:text-sm text-slate-900 leading-relaxed whitespace-pre-wrap text-right select-all"
            >
              {text}
            </div>
          ) : (
            <div className="flex-1 min-h-[150px] rounded-2xl bg-[#F6F7F9]/70 border border-dashed border-slate-200 p-4 flex items-center justify-center text-xs text-slate-400 text-center">
              لا يوجد نص مكتوب لمنصة {platform.label} في هذا المنتج.
            </div>
          )}

          <div className="flex items-center justify-end pt-0.5">
            <button
              type="button"
              disabled={!hasText}
              onClick={() => handleCopyText(platform.key, text)}
              className={`w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3 sm:py-2.5 rounded-2xl text-sm font-extrabold transition-all disabled:opacity-40 disabled:cursor-not-allowed ${
                isCopied ? 'bg-emerald-600 text-white' : platform.buttonClass
              }`}
            >
              {isCopied ? (
                <>
                  <Check className="w-4 h-4" />
                  <span>تم النسخ بالكامل!</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4" />
                  <span>نسخ محتوى {platform.label}</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={product.name}
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-[#F3F4F6] w-full h-[96vh] sm:h-auto sm:max-w-6xl rounded-t-[28px] sm:rounded-[28px] shadow-2xl border-0 sm:border sm:border-black/5 overflow-hidden sm:my-auto sm:max-h-[94vh] flex flex-col">
        {/* Sticky Top Header */}
        <div className="bg-white/95 backdrop-blur-md px-4 sm:px-6 py-3 sm:py-4 border-b border-slate-200/70 flex items-center justify-between gap-2 sticky top-0 z-20">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <button
              type="button"
              onClick={onClose}
              aria-label="رجوع"
              className="sm:hidden p-2 -mr-1 rounded-2xl bg-[#F3F4F6] text-slate-800 shrink-0"
            >
              <ArrowRight className="w-5 h-5" />
            </button>
            <h2 className="text-base sm:text-xl font-extrabold text-slate-900 truncate">
              {product.name}
            </h2>
            <span
              className={`hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold shrink-0 ${targetMeta.badgeClass}`}
            >
              {product.publishTarget === 'social' ? (
                <Share2 className="w-3 h-3" />
              ) : (
                <Store className="w-3 h-3" />
              )}
              <span>{targetMeta.shortLabel}</span>
            </span>
            {product.isPublished && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-700 border border-emerald-200 shrink-0">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>تم النشر</span>
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onEdit(product)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl bg-[#F3F4F6] hover:bg-slate-200/80 text-slate-800 text-xs sm:text-sm font-bold transition-colors"
            >
              <Edit3 className="w-4 h-4" />
              <span>تعديل</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق"
              className="hidden sm:inline-flex p-2 rounded-2xl bg-[#F3F4F6] hover:bg-slate-200 text-slate-700 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="p-3.5 sm:p-6 overflow-y-auto custom-scrollbar space-y-4 sm:space-y-5 flex-1">
          {feedbackError && (
            <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-sm font-semibold">
              {feedbackError}
            </div>
          )}

          {/* Destination & Publish Status Bar */}
          <div className="bento-card rounded-[22px] p-3 sm:p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex flex-col sm:flex-row sm:items-center gap-2">
              <span className="text-xs font-extrabold text-slate-500 shrink-0">مكان النشر:</span>
              <div className="grid grid-cols-2 gap-1 p-0.5 rounded-xl bg-[#F3F4F6]">
                {PUBLISH_TARGETS.map((target) => {
                  const isActive = product.publishTarget === target.key;
                  const Icon = target.key === 'social_store' ? Store : Share2;
                  return (
                    <button
                      key={target.key}
                      type="button"
                      disabled={updatingPublish}
                      onClick={() => {
                        if (!isActive) {
                          void handlePublishPatch({
                            publishTarget: target.key,
                            socialPublished: product.socialPublished,
                            storePublished: product.storePublished,
                          });
                        }
                      }}
                      className={`py-1.5 px-3 rounded-[10px] text-[11px] font-extrabold transition-all inline-flex items-center justify-center gap-1.5 disabled:opacity-70 ${
                        isActive
                          ? target.activeTabClass
                          : 'text-slate-600 hover:text-slate-900 hover:bg-white/70'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{target.shortLabel}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-extrabold text-slate-500 shrink-0">حالة التنفيذ:</span>
              <button
                type="button"
                disabled={updatingPublish}
                onClick={() =>
                  void handlePublishPatch({
                    publishTarget: product.publishTarget,
                    socialPublished: !product.socialPublished,
                    storePublished: product.storePublished,
                  })
                }
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-extrabold transition-all disabled:opacity-60 ${
                  product.socialPublished
                    ? 'bg-emerald-600 hover:bg-emerald-700 border-emerald-600 text-white shadow-xs'
                    : 'bg-[#F3F4F6] hover:bg-emerald-50 border-slate-200 text-slate-700 hover:text-emerald-700'
                }`}
              >
                {updatingPublish ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : product.socialPublished ? (
                  <CheckCircle2 className="w-3.5 h-3.5" />
                ) : (
                  <Circle className="w-3.5 h-3.5 text-slate-400" />
                )}
                <span>{product.socialPublished ? 'تم النشر سوشيال' : 'تعليم منشور سوشيال'}</span>
              </button>

              {product.publishTarget === 'social_store' && (
                <button
                  type="button"
                  disabled={updatingPublish}
                  onClick={() =>
                    void handlePublishPatch({
                      publishTarget: product.publishTarget,
                      socialPublished: product.socialPublished,
                      storePublished: !product.storePublished,
                    })
                  }
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-extrabold transition-all disabled:opacity-60 ${
                    product.storePublished
                      ? 'bg-violet-600 hover:bg-violet-700 border-violet-600 text-white shadow-xs'
                      : 'bg-[#F3F4F6] hover:bg-violet-50 border-slate-200 text-slate-700 hover:text-violet-700'
                  }`}
                >
                  {updatingPublish ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : product.storePublished ? (
                    <CheckCircle2 className="w-3.5 h-3.5" />
                  ) : (
                    <Store className="w-3.5 h-3.5 text-slate-400" />
                  )}
                  <span>{product.storePublished ? 'تمت الإضافة للمتجر' : 'تعليم أُضيف للمتجر'}</span>
                </button>
              )}
            </div>
          </div>

          {/* Schedule & Meta Publishing Action Bar */}
          <div className="bento-card rounded-[22px] p-3 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start sm:items-center gap-2.5 min-w-0">
              <div
                className={`w-9 h-9 rounded-2xl flex items-center justify-center shrink-0 ${
                  scheduleInPast ? 'bg-amber-100 text-amber-700' : 'bg-orange-50 text-[#FF4D00]'
                }`}
              >
                <CalendarClock className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-[11px] font-bold text-slate-500">موعد الجدولة (بتوقيت مصر)</div>
                {formattedSchedule ? (
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs sm:text-sm font-extrabold text-slate-900">
                      {formattedSchedule}
                    </span>
                    {scheduleInPast && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-extrabold">
                        <AlertTriangle className="w-3 h-3" />
                        <span>الموعد في الماضي</span>
                      </span>
                    )}
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => onEdit(product)}
                    className="text-xs font-extrabold text-[#FF4D00] hover:underline"
                  >
                    لم يُحدد موعد بعد — اضغط للتحديد
                  </button>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2 flex-wrap shrink-0">
              {effectiveMetaStatus === 'scheduled' ? (
                <span className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-extrabold">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>تمت الجدولة على Meta</span>
                </span>
              ) : effectiveMetaStatus === 'ready' ? (
                <>
                  <span className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-800 text-xs font-extrabold">
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-indigo-600" />
                    <span>تم إرسال الطلب إلى Meta...</span>
                  </span>
                  <button
                    type="button"
                    disabled={updatingPublish}
                    onClick={() => void handleMetaAction('cancel')}
                    className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-white hover:bg-rose-50 border border-slate-200 hover:border-rose-200 text-xs font-extrabold text-slate-700 hover:text-rose-700 transition-colors disabled:opacity-60"
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    <span>إلغاء الطلب</span>
                  </button>
                </>
              ) : effectiveMetaStatus === 'awaiting_approval' ? (
                <>
                  <span className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-extrabold">
                    <Clock className="w-3.5 h-3.5 text-amber-600" />
                    <span>بانتظار موافقتك في محادثة Meta</span>
                  </span>
                  <button
                    type="button"
                    disabled={updatingPublish}
                    onClick={() => void handleMetaAction('request')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#FF4D00] hover:bg-[#E64500] text-white text-xs font-extrabold transition-colors disabled:opacity-60"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>إعادة الإرسال بعد التعديل</span>
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  disabled={updatingPublish}
                  onClick={() => void handleMetaAction('request')}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-l from-[#FF5500] to-[#F43F00] hover:from-[#EB4E00] hover:to-[#DC3800] text-white text-xs font-extrabold shadow-xs transition-all disabled:opacity-60"
                >
                  {updatingPublish ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Send className="w-3.5 h-3.5" />
                  )}
                  <span>جاهز للنشر على Meta</span>
                </button>
              )}
            </div>
          </div>

          {product.notes && (
            <div className="p-3.5 sm:p-4 rounded-[22px] bg-amber-50/90 border border-amber-200/80 text-amber-950 flex items-start gap-3">
              <div className="w-8 h-8 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                <StickyNote className="w-4 h-4" />
              </div>
              <div className="text-sm">
                <span className="font-extrabold block mb-0.5">ملاحظتك قبل النشر:</span>
                <p className="leading-relaxed whitespace-pre-wrap text-amber-900">
                  {product.notes}
                </p>
              </div>
            </div>
          )}

          {/* Store Data Summary Section */}
          {storeSummary && (
            <section className="bento-card rounded-[24px] p-4 sm:p-5 border border-violet-200/80 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-2xl bg-violet-100 text-violet-700 flex items-center justify-center shrink-0">
                    <Store className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="font-extrabold text-slate-900 text-sm sm:text-base">
                      بيانات المتجر (Kazzameza Store)
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      حالة الإرسال:{' '}
                      <strong>
                        {storeSummary.storeStatus === 'published'
                          ? 'نشر مباشر على المتجر'
                          : 'حفظ كمسودة للمراجعة'}
                      </strong>
                    </p>
                  </div>
                </div>

                {storeSummary.finalPriceText ? (
                  <div className="flex items-center gap-2">
                    {storeSummary.originalPriceText && (
                      <span dir="ltr" className="text-xs text-slate-400 line-through font-mono font-bold">
                        {storeSummary.originalPriceText}
                      </span>
                    )}
                    <span dir="ltr" className="text-base font-black text-violet-900 font-mono">
                      {storeSummary.finalPriceText}
                    </span>
                    {storeSummary.discountBadge && (
                      <span dir="ltr" className="px-2 py-0.5 rounded-full bg-rose-600 text-white text-xs font-extrabold">
                        {storeSummary.discountBadge}
                      </span>
                    )}
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => onEdit(product)}
                    className="px-3 py-1.5 rounded-xl bg-violet-50 hover:bg-violet-100 border border-violet-200 text-violet-700 text-xs font-extrabold"
                  >
                    إكمال بيانات المتجر
                  </button>
                )}
              </div>

              {storeSummary.categoryLabels.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-xs font-bold text-slate-500">الأقسام:</span>
                  {storeSummary.categoryLabels.map((label) => (
                    <span
                      key={label}
                      className="px-2.5 py-1 rounded-xl bg-violet-50 border border-violet-200 text-violet-800 text-xs font-extrabold"
                    >
                      {label}
                    </span>
                  ))}
                  {storeSummary.badge && (
                    <span className="px-2.5 py-1 rounded-xl bg-orange-50 border border-orange-200 text-[#FF4D00] text-xs font-extrabold">
                      {storeSummary.badge}
                    </span>
                  )}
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
                            className="px-3 py-2 rounded-xl bg-[#F6F7F9] border border-slate-200/80 flex items-center justify-between gap-2 text-xs"
                          >
                            <span className="font-extrabold text-slate-800 truncate">{v.size}</span>
                            <div className="flex items-center gap-1.5 shrink-0">
                              {finalPrice < v.price && (
                                <span dir="ltr" className="text-slate-400 line-through font-mono">
                                  {Math.round(v.price).toLocaleString('en-US')}
                                </span>
                              )}
                              <span dir="ltr" className="font-black text-violet-900 font-mono">
                                {Math.round(finalPrice).toLocaleString('en-US')} ج
                              </span>
                              {pct > 0 && (
                                <span dir="ltr" className="px-1.5 py-0.5 rounded-md bg-rose-100 text-rose-700 text-[10px] font-extrabold">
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
                <div className="flex flex-wrap items-center gap-2 pt-1 text-xs text-slate-600">
                  {product.storeData.colors.length > 0 && (
                    <div className="flex items-center gap-1 flex-wrap">
                      <span className="font-bold text-slate-500">الألوان:</span>
                      {product.storeData.colors.map((color) => (
                        <span
                          key={color}
                          className="px-2 py-0.5 rounded-lg bg-slate-100 text-slate-800 font-bold"
                        >
                          {color}
                        </span>
                      ))}
                    </div>
                  )}
                  {product.storeData.materials && (
                    <span className="px-2.5 py-0.5 rounded-lg bg-slate-100 text-slate-700 font-bold">
                      الخامة: {product.storeData.materials}
                    </span>
                  )}
                  {product.storeData.sku && (
                    <span dir="ltr" className="px-2.5 py-0.5 rounded-lg bg-slate-100 text-slate-700 font-mono font-bold">
                      SKU: {product.storeData.sku}
                    </span>
                  )}
                </div>
              )}
            </section>
          )}

          {/* Product Images Bento */}
          <section className="bento-card rounded-[24px] p-3.5 sm:p-5 space-y-3.5 sm:space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-2xl bg-orange-50 text-[#FF4D00] flex items-center justify-center shrink-0">
                  <ImageIcon className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-extrabold text-slate-900 text-sm sm:text-base">
                    صور المنتج ({images.length})
                  </h3>
                  <p className="text-[11px] sm:text-xs text-slate-500">
                    {hasMultiple ? 'اسحب يميناً أو يساراً للتقليب ثم حمّل أو شارك الصور' : 'حمّل الصورة على جهازك لرفعها مع البوست'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                {product.imagesArchived ? (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 border border-slate-200 text-slate-600 text-xs font-extrabold">
                    <Archive className="w-3.5 h-3.5" />
                    <span>صور مخففة للأرشيف</span>
                  </span>
                ) : canArchiveImages ? (
                  <button
                    type="button"
                    disabled={archivingImages}
                    onClick={() => void handleArchiveImages()}
                    title="ضغط صور هذا المنتج بعد اكتمال نشره لتوفير مساحة Supabase المجانية"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl bg-teal-50 hover:bg-teal-100 border border-teal-200 text-teal-800 text-xs sm:text-sm font-extrabold transition-colors disabled:opacity-60"
                  >
                    {archivingImages ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>جاري التخفيف...</span>
                      </>
                    ) : (
                      <>
                        <Archive className="w-4 h-4" />
                        <span>تخفيف صور الأرشيف</span>
                      </>
                    )}
                  </button>
                ) : null}

                {images.length > 0 && (
                  <button
                    type="button"
                    onClick={handleDownloadZip}
                    disabled={zipLoading}
                    className="hidden sm:inline-flex items-center gap-2 px-4 py-2 rounded-2xl bg-[#FF4D00] hover:bg-[#E64500] disabled:opacity-60 text-white text-sm font-extrabold transition-colors shadow-xs"
                  >
                    <Archive className="w-4 h-4" />
                    {zipLoading ? 'جاري تجهيز الملف...' : `تحميل كل الصور (${images.length})`}
                  </button>
                )}
              </div>
            </div>

            {images.length === 0 ? (
              <div className="py-10 text-center rounded-2xl bg-[#F6F7F9] border border-dashed border-slate-300 text-slate-500 text-sm">
                لا توجد صور لهذا المنتج حالياً.
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 sm:gap-4 items-start">
                {/* Main Swipeable Active Image */}
                <div className="lg:col-span-7 space-y-3">
                  <div
                    onPointerDown={handlePointerDown}
                    onPointerMove={handlePointerMove}
                    onPointerUp={finishDrag}
                    onPointerCancel={finishDrag}
                    className={`relative aspect-[4/3] sm:aspect-[16/10] rounded-[20px] overflow-hidden bg-[#F3F4F6] select-none touch-pan-y ${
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
                      {images.map((img, idx) => (
                        <img
                          key={img.id}
                          src={img.url}
                          alt={`${product.name} - ${idx + 1}`}
                          draggable={false}
                          className="w-full h-full shrink-0 object-contain pointer-events-none select-none"
                        />
                      ))}
                    </div>

                    {hasMultiple && (
                      <>
                        <div className="absolute top-3 left-3 pointer-events-none">
                          <span
                            dir="ltr"
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-black/60 backdrop-blur-md text-white tabular-nums"
                          >
                            {safeImageIndex + 1} / {images.length}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={goPrevImage}
                          aria-label="الصورة السابقة"
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 p-2 rounded-full bg-white/95 hover:bg-white shadow-md text-slate-800"
                        >
                          <ChevronRight className="w-5 h-5" />
                        </button>
                        <button
                          type="button"
                          onClick={goNextImage}
                          aria-label="الصورة التالية"
                          className="absolute left-2.5 top-1/2 -translate-y-1/2 p-2 rounded-full bg-white/95 hover:bg-white shadow-md text-slate-800"
                        >
                          <ChevronLeft className="w-5 h-5" />
                        </button>
                      </>
                    )}
                  </div>

                  {/* Image Action Buttons */}
                  <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center justify-between gap-2 sm:bg-[#F6F7F9] sm:p-2.5 sm:rounded-2xl">
                    <span dir="ltr" className="hidden sm:inline text-xs font-bold text-slate-500 px-1.5 tabular-nums">
                      {safeImageIndex + 1} / {images.length}
                    </span>

                    <button
                      type="button"
                      onClick={() => void handleDownloadSingle(activeImage)}
                      className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 sm:py-2 rounded-2xl sm:rounded-xl bg-[#181A1F] hover:bg-slate-800 text-white text-xs font-extrabold transition-colors"
                    >
                      <Download className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                      <span>تحميل الصورة</span>
                    </button>

                    {shareAvailable ? (
                      <button
                        type="button"
                        disabled={shareLoading}
                        onClick={handleShareImages}
                        className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 sm:py-2 rounded-2xl sm:rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-xs font-bold transition-colors"
                      >
                        <Share2 className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                        <span>{shareLoading ? 'جاري...' : hasMultiple ? 'مشاركة كل الصور' : 'مشاركة الصورة'}</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={handleCopyImage}
                        className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 sm:py-2 rounded-2xl sm:rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold transition-colors"
                      >
                        {copiedImageId === activeImage.id ? (
                          <>
                            <Check className="w-4 h-4 sm:w-3.5 sm:h-3.5 text-emerald-600" />
                            <span className="text-emerald-600">تم نسخ الصورة</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                            <span>نسخ الصورة</span>
                          </>
                        )}
                      </button>
                    )}

                    {images.length > 1 && (
                      <button
                        type="button"
                        onClick={handleDownloadZip}
                        disabled={zipLoading}
                        className="col-span-2 sm:hidden inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl bg-orange-50 text-[#FF4D00] border border-orange-200/80 text-xs font-extrabold transition-colors"
                      >
                        <Archive className="w-4 h-4" />
                        <span>{zipLoading ? 'جاري التجهيز...' : `تحميل كل الصور (${images.length}) ملف مضغوط`}</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Thumbnails */}
                <div className="lg:col-span-5 flex lg:grid lg:grid-cols-3 gap-2 overflow-x-auto pb-1 lg:pb-0 custom-scrollbar">
                  {images.map((img, idx) => {
                    const isActive = idx === safeImageIndex;
                    return (
                      <div
                        key={img.id}
                        className={`group relative rounded-2xl overflow-hidden border-2 transition-all bg-[#F3F4F6] shrink-0 w-16 h-16 sm:w-20 sm:h-20 lg:w-auto lg:h-auto lg:aspect-square ${
                          isActive
                            ? 'border-[#FF4D00] ring-2 ring-orange-200'
                            : 'border-transparent hover:border-slate-300'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => setActiveImageIndex(idx)}
                          className="w-full h-full block overflow-hidden"
                        >
                          <img src={img.url} alt={img.name} className="w-full h-full object-cover" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDownloadSingle(img)}
                          title="تحميل هذه الصورة"
                          className="hidden lg:block absolute bottom-1.5 left-1.5 p-1.5 rounded-xl bg-black/75 hover:bg-black text-white opacity-0 group-hover:opacity-100 transition-opacity"
                        >
                          <Download className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </section>

          {/* Platform Content Section */}
          <section className="space-y-3">
            <h3 className="font-extrabold text-slate-900 text-sm sm:text-base px-1">
              المحتوى الجاهز للنشر (انسخ النص ثم افتح صفحتك مباشرة)
            </h3>

            {/* Mobile Tabs */}
            <div className="md:hidden space-y-3">
              <div className="grid grid-cols-3 gap-1.5 bento-card p-1.5 rounded-2xl sticky top-0 z-10">
                {PLATFORMS.map((platform) => {
                  const isActive = mobileActiveTab === platform.key;
                  return (
                    <button
                      key={platform.key}
                      type="button"
                      onClick={() => setMobileActiveTab(platform.key)}
                      className={`relative flex items-center justify-center gap-1.5 py-2.5 px-2 rounded-xl text-xs font-extrabold transition-all ${
                        isActive
                          ? `${platform.topBarClass} text-white shadow-xs`
                          : 'text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      <PlatformIcon platform={platform.key} className="w-4 h-4" />
                      <span className="truncate">{platform.label}</span>
                    </button>
                  );
                })}

                <button
                  type="button"
                  onClick={() => setMobileActiveTab('all')}
                  className={`flex items-center justify-center gap-1.5 py-2.5 px-2 rounded-xl text-xs font-extrabold transition-all ${
                    mobileActiveTab === 'all'
                      ? 'bg-[#FF4D00] text-white shadow-xs'
                      : 'text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <LayoutGrid className="w-4 h-4" />
                  <span>الكل</span>
                </button>
              </div>

              <div className="space-y-3.5">
                {(mobileActiveTab === 'all'
                  ? PLATFORMS
                  : PLATFORMS.filter((p) => p.key === mobileActiveTab)
                ).map((platform) => renderPlatformCard(platform))}
              </div>
            </div>

            {/* Desktop 2-Column Grid */}
            <div className="hidden md:grid md:grid-cols-2 gap-4">
              {PLATFORMS.map((platform) => renderPlatformCard(platform))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
