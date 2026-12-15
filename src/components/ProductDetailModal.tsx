import {
  Archive,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  Copy,
  Download,
  Edit3,
  ExternalLink,
  Image as ImageIcon,
  Info,
  LayoutGrid,
  Link2,
  Share2,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { PLATFORMS } from '../constants/platforms';
import { normalizeUrl } from '../services/storage';
import type { PlatformKey, PlatformLinks, Product, PublishedStatus } from '../types';
import {
  copyImageToClipboard,
  downloadAllImagesAsZip,
  downloadSingleImage,
  isMobileShareSupported,
  shareProductImages,
} from '../utils/imageUtils';
import { PlatformIcon } from './PlatformIcon';

interface ProductDetailModalProps {
  product: Product;
  platformLinks: PlatformLinks;
  onClose: () => void;
  onEdit: (product: Product) => void;
  onOpenPlatformLinks: () => void;
  onTogglePublished: (productId: string, published: PublishedStatus) => Promise<void>;
}

export function ProductDetailModal({
  product,
  platformLinks,
  onClose,
  onEdit,
  onOpenPlatformLinks,
  onTogglePublished,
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
  const [feedbackError, setFeedbackError] = useState<string | null>(null);
  const [updatingPlatform, setUpdatingPlatform] = useState<PlatformKey | null>(null);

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

  const handleTogglePlatform = async (platform: PlatformKey) => {
    setUpdatingPlatform(platform);
    setFeedbackError(null);
    try {
      await onTogglePublished(product.id, {
        ...product.published,
        [platform]: !product.published[platform],
      });
    } catch (err) {
      setFeedbackError(err instanceof Error ? err.message : 'تعذر تحديث حالة النشر.');
    } finally {
      setUpdatingPlatform(null);
    }
  };

  const renderPlatformCard = (platform: (typeof PLATFORMS)[number]) => {
    const text = product.content[platform.key];
    const isPublished = product.published[platform.key];
    const isCopied = copiedPlatform === platform.key;
    const rawLink = platformLinks[platform.key]?.trim() || '';
    const pageUrl = rawLink ? normalizeUrl(rawLink) : '';

    return (
      <div
        key={platform.key}
        className={`bg-white rounded-2xl border overflow-hidden flex flex-col shadow-xs transition-all ${
          isPublished ? 'border-emerald-300 ring-1 ring-emerald-100' : 'border-slate-200'
        }`}
      >
        {/* Platform Colored Top Bar */}
        <div className={`px-4 py-3 ${platform.topBarClass} text-white flex items-center justify-between gap-2`}>
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-white/20 backdrop-blur-xs flex items-center justify-center shrink-0">
              <PlatformIcon platform={platform.key} className="w-4 h-4 text-white" />
            </div>
            <div className="min-w-0">
              <div className="font-extrabold text-sm leading-tight">{platform.label}</div>
              <div className="text-[11px] text-white/90 truncate">{platform.subtitle}</div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => handleTogglePlatform(platform.key)}
            disabled={updatingPlatform === platform.key}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold transition-colors shrink-0 ${
              isPublished
                ? 'bg-emerald-500 text-white shadow-xs'
                : 'bg-white/20 hover:bg-white/30 text-white'
            }`}
          >
            {isPublished ? (
              <>
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>تم النشر</span>
              </>
            ) : (
              <>
                <Circle className="w-3.5 h-3.5" />
                <span>تحديد كمنشور</span>
              </>
            )}
          </button>
        </div>

        {/* Fixed Platform Link right under the platform header/subtitle */}
        <div className="px-4 py-2.5 bg-white border-b border-slate-100 flex items-center justify-between gap-2">
          {pageUrl ? (
            <a
              href={pageUrl}
              target="_blank"
              rel="noopener noreferrer"
              title={`فتح صفحة ${platform.label} (${rawLink}) — اضغط ببكرة الماوس لفتحها في تبويب جديد`}
              className={`w-full sm:w-auto justify-center sm:justify-start inline-flex items-center gap-2 px-3.5 py-2 sm:py-1.5 rounded-xl border text-xs font-bold transition-colors min-w-0 ${platform.linkClass}`}
            >
              <ExternalLink className="w-3.5 h-3.5 shrink-0" />
              <span className="shrink-0">فتح صفحة {platform.label} للنشر</span>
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
              <span>لم يُضف رابط صفحة {platform.label} بعد — اضغط لإضافته</span>
            </button>
          )}
        </div>

        {/* Text Body (Unlimited, Pure RTL) */}
        <div className="p-4 flex-1 flex flex-col gap-3 bg-white">
          {text.trim() ? (
            <div
              dir="rtl"
              className="flex-1 min-h-[150px] rounded-xl bg-slate-50/70 border border-slate-200 p-3.5 text-[15px] sm:text-sm text-slate-900 leading-relaxed whitespace-pre-wrap text-right select-all"
            >
              {text}
            </div>
          ) : (
            <div className="flex-1 min-h-[150px] rounded-xl bg-slate-50/60 border border-dashed border-slate-200 p-4 flex items-center justify-center text-xs text-slate-400 text-center">
              لا يوجد نص مكتوب لمنصة {platform.label} في هذا المنتج.
            </div>
          )}

          <div className="flex items-center justify-end pt-1">
            <button
              type="button"
              disabled={!text.trim()}
              onClick={() => handleCopyText(platform.key, text)}
              className={`w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3 sm:py-2.5 rounded-xl text-sm font-extrabold transition-all disabled:opacity-40 disabled:cursor-not-allowed ${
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
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-0 sm:p-4 overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white w-full h-full sm:h-auto sm:max-w-6xl sm:rounded-3xl shadow-2xl border-0 sm:border sm:border-slate-200 overflow-hidden sm:my-auto sm:max-h-[94vh] flex flex-col">
        {/* Sticky Top Modal Header */}
        <div className="bg-white px-4 sm:px-5 py-3 sm:py-4 border-b border-slate-200 flex items-center justify-between gap-2 sticky top-0 z-20">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <button
              type="button"
              onClick={onClose}
              aria-label="رجوع"
              className="sm:hidden p-2 -mr-1 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 shrink-0"
            >
              <ArrowRight className="w-5 h-5" />
            </button>
            <h2 className="text-base sm:text-xl font-extrabold text-slate-900 truncate">
              {product.name}
            </h2>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onEdit(product)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-xs sm:text-sm font-bold transition-colors"
            >
              <Edit3 className="w-4 h-4" />
              <span>تعديل</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق"
              className="hidden sm:inline-flex p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="p-3.5 sm:p-6 overflow-y-auto custom-scrollbar space-y-5 sm:space-y-6 bg-slate-50/40 flex-1">
          {feedbackError && (
            <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-sm font-medium">
              {feedbackError}
            </div>
          )}

          {product.notes && (
            <div className="p-3.5 sm:p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 flex items-start gap-3">
              <Info className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
              <div className="text-sm">
                <span className="font-bold block mb-0.5">ملاحظة مهمة قبل النشر:</span>
                <p className="leading-relaxed whitespace-pre-wrap">{product.notes}</p>
              </div>
            </div>
          )}

          {/* Section 1: Product Images */}
          <section className="bg-white rounded-2xl border border-slate-200 p-3.5 sm:p-5 space-y-3.5 sm:space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
                  <ImageIcon className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-extrabold text-slate-900 text-sm sm:text-base">
                    صور المنتج ({images.length})
                  </h3>
                  <p className="text-[11px] sm:text-xs text-slate-500">
                    {hasMultiple ? 'اسحب يميناً أو يساراً للتقليب ثم حمّل الصور' : 'حمّل الصورة على جهازك لرفعها مع البوست'}
                  </p>
                </div>
              </div>

              {images.length > 0 && (
                <button
                  type="button"
                  onClick={handleDownloadZip}
                  disabled={zipLoading}
                  className="hidden sm:inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white text-sm font-bold transition-colors"
                >
                  <Archive className="w-4 h-4" />
                  {zipLoading ? 'جاري تجهيز الملف...' : `تحميل كل الصور (${images.length})`}
                </button>
              )}
            </div>

            {images.length === 0 ? (
              <div className="py-10 text-center rounded-xl bg-slate-50 border border-dashed border-slate-300 text-slate-500 text-sm">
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
                    className={`relative aspect-[4/3] sm:aspect-[16/9] rounded-2xl overflow-hidden bg-slate-50 border border-slate-200 select-none touch-pan-y ${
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
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-white/95 text-slate-800 shadow-xs tabular-nums"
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

                  {/* Mobile-Friendly Action Buttons */}
                  <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center justify-between gap-2 bg-white sm:p-3 sm:rounded-xl sm:border sm:border-slate-200">
                    <span dir="ltr" className="hidden sm:inline text-xs font-semibold text-slate-600">
                      {safeImageIndex + 1} / {images.length}
                    </span>

                    <button
                      type="button"
                      onClick={() => downloadSingleImage(activeImage, product.name)}
                      className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 sm:py-1.5 rounded-xl sm:rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition-colors"
                    >
                      <Download className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                      <span>تحميل الصورة</span>
                    </button>

                    {shareAvailable ? (
                      <button
                        type="button"
                        disabled={shareLoading}
                        onClick={handleShareImages}
                        className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 sm:py-1.5 rounded-xl sm:rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-800 text-xs font-bold transition-colors"
                      >
                        <Share2 className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                        <span>{shareLoading ? 'جاري...' : hasMultiple ? 'مشاركة كل الصور' : 'مشاركة الصورة'}</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={handleCopyImage}
                        className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 sm:py-1.5 rounded-xl sm:rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-xs font-bold transition-colors"
                      >
                        {copiedImageId === activeImage.id ? (
                          <>
                            <Check className="w-4 h-4 sm:w-3.5 sm:h-3.5 text-emerald-600" />
                            <span className="text-emerald-700">تم نسخ الصورة</span>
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
                        className="col-span-2 sm:hidden inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-800 text-xs font-bold transition-colors"
                      >
                        <Archive className="w-4 h-4" />
                        <span>{zipLoading ? 'جاري التجهيز...' : `تحميل كل الصور (${images.length}) ملف مضغوط`}</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Horizontal strip on mobile, neat 3-col grid on desktop */}
                <div className="lg:col-span-5 flex lg:grid lg:grid-cols-3 gap-2 overflow-x-auto pb-1 lg:pb-0 custom-scrollbar">
                  {images.map((img, idx) => {
                    const isActive = idx === safeImageIndex;
                    return (
                      <div
                        key={img.id}
                        className={`group relative rounded-xl overflow-hidden border-2 transition-all bg-white shrink-0 w-16 h-16 sm:w-20 sm:h-20 lg:w-auto lg:h-auto lg:aspect-square ${
                          isActive
                            ? 'border-slate-900 ring-2 ring-slate-200'
                            : 'border-slate-200 hover:border-slate-300'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => setActiveImageIndex(idx)}
                          className="w-full h-full bg-slate-50 block overflow-hidden"
                        >
                          <img src={img.url} alt={img.name} className="w-full h-full object-cover" />
                        </button>
                        <button
                          type="button"
                          onClick={() => downloadSingleImage(img, product.name)}
                          title="تحميل هذه الصورة"
                          className="hidden lg:block absolute bottom-1.5 left-1.5 p-1.5 rounded-lg bg-slate-900/80 hover:bg-slate-900 text-white opacity-0 group-hover:opacity-100 transition-opacity"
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

          {/* Section 2: Platform Content Cards */}
          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-extrabold text-slate-900 text-sm sm:text-lg">
                محتوى كل منصة (انسخ النص ثم افتح رابط الصفحة للنشر)
              </h3>
            </div>

            {/* Mobile-only Platform Tabs Bar (makes mobile faster & cleaner than desktop!) */}
            <div className="md:hidden space-y-3">
              <div className="grid grid-cols-3 gap-1.5 bg-white p-1.5 rounded-2xl border border-slate-200 shadow-xs sticky top-0 z-10">
                {PLATFORMS.map((platform) => {
                  const isActive = mobileActiveTab === platform.key;
                  const isPub = product.published[platform.key];
                  return (
                    <button
                      key={platform.key}
                      type="button"
                      onClick={() => setMobileActiveTab(platform.key)}
                      className={`relative flex flex-col items-center justify-center py-2 px-1 rounded-xl text-[11px] font-bold transition-all ${
                        isActive
                          ? `${platform.topBarClass} text-white shadow-xs`
                          : 'bg-white text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      <PlatformIcon platform={platform.key} className="w-4 h-4 mb-1" />
                      <span className="truncate max-w-full">{platform.label}</span>
                      {isPub && (
                        <span
                          title="تم النشر"
                          className={`absolute top-1 left-1 w-2 h-2 rounded-full ${
                            isActive ? 'bg-white' : 'bg-emerald-500'
                          }`}
                        />
                      )}
                    </button>
                  );
                })}

                <button
                  type="button"
                  onClick={() => setMobileActiveTab('all')}
                  className={`flex flex-col items-center justify-center py-2 px-1 rounded-xl text-[11px] font-bold transition-all ${
                    mobileActiveTab === 'all'
                      ? 'bg-slate-900 text-white shadow-xs'
                      : 'bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <LayoutGrid className="w-4 h-4 mb-1" />
                  <span>الكل</span>
                </button>
              </div>

              <div className="space-y-4">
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
