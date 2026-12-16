import {
  Archive,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  Edit3,
  ExternalLink,
  Image as ImageIcon,
  LayoutGrid,
  Link2,
  Share2,
  StickyNote,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { PLATFORMS } from '../constants/platforms';
import { normalizeUrl } from '../services/storage';
import type { PlatformKey, PlatformLinks, Product } from '../types';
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
}

export function ProductDetailModal({
  product,
  platformLinks,
  onClose,
  onEdit,
  onOpenPlatformLinks,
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
        <div className={`px-4 py-3.5 ${platform.softSurfaceClass} border-b border-slate-100 dark:border-white/5 flex items-center justify-between gap-2`}>
          <div className="flex items-center gap-2.5 min-w-0">
            <div className={`w-9 h-9 rounded-2xl ${platform.iconBgClass} flex items-center justify-center shrink-0 shadow-xs`}>
              <PlatformIcon platform={platform.key} className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="font-extrabold text-sm text-slate-900 dark:text-white leading-tight">
                {platform.label}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {platform.subtitle}
              </div>
            </div>
          </div>

          {hasText && (
            <span dir="ltr" className="text-[11px] font-bold text-slate-400 dark:text-slate-500 tabular-nums shrink-0">
              {text.length.toLocaleString('ar-EG')} حرف
            </span>
          )}
        </div>

        {/* Direct Page Link Bar */}
        <div className="px-4 py-2.5 border-b border-slate-100 dark:border-white/5 flex items-center justify-between gap-2">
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
              className="inline-flex items-center gap-1.5 py-1 text-xs font-semibold text-slate-400 dark:text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 transition-colors"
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
              className="flex-1 min-h-[150px] rounded-2xl bg-[#F6F7F9] dark:bg-[#21252d] border border-slate-200/60 dark:border-white/5 p-3.5 text-[15px] sm:text-sm text-slate-900 dark:text-slate-100 leading-relaxed whitespace-pre-wrap text-right select-all"
            >
              {text}
            </div>
          ) : (
            <div className="flex-1 min-h-[150px] rounded-2xl bg-[#F6F7F9]/70 dark:bg-[#21252d]/60 border border-dashed border-slate-200 dark:border-slate-700 p-4 flex items-center justify-center text-xs text-slate-400 text-center">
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
      <div className="bg-[#F3F4F6] dark:bg-[#0e1015] w-full h-[96vh] sm:h-auto sm:max-w-6xl rounded-t-[28px] sm:rounded-[28px] shadow-2xl border-0 sm:border sm:border-black/5 dark:sm:border-white/10 overflow-hidden sm:my-auto sm:max-h-[94vh] flex flex-col">
        {/* Sticky Top Header */}
        <div className="bg-white/95 dark:bg-[#171a21]/95 backdrop-blur-md px-4 sm:px-6 py-3 sm:py-4 border-b border-slate-200/70 dark:border-white/10 flex items-center justify-between gap-2 sticky top-0 z-20">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <button
              type="button"
              onClick={onClose}
              aria-label="رجوع"
              className="sm:hidden p-2 -mr-1 rounded-2xl bg-[#F3F4F6] dark:bg-[#21252d] text-slate-800 dark:text-slate-100 shrink-0"
            >
              <ArrowRight className="w-5 h-5" />
            </button>
            <h2 className="text-base sm:text-xl font-extrabold text-slate-900 dark:text-white truncate">
              {product.name}
            </h2>
            {product.isPublished && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 shrink-0">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>تم النشر</span>
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onEdit(product)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl bg-[#F3F4F6] dark:bg-[#21252d] hover:bg-slate-200/80 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs sm:text-sm font-bold transition-colors"
            >
              <Edit3 className="w-4 h-4" />
              <span>تعديل</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق"
              className="hidden sm:inline-flex p-2 rounded-2xl bg-[#F3F4F6] dark:bg-[#21252d] hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="p-3.5 sm:p-6 overflow-y-auto custom-scrollbar space-y-4 sm:space-y-5 flex-1">
          {feedbackError && (
            <div className="p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-900 text-rose-800 dark:text-rose-200 text-sm font-semibold">
              {feedbackError}
            </div>
          )}

          {product.notes && (
            <div className="p-3.5 sm:p-4 rounded-[22px] bg-amber-50/90 dark:bg-amber-950/40 border border-amber-200/80 dark:border-amber-900/60 text-amber-950 dark:text-amber-200 flex items-start gap-3">
              <div className="w-8 h-8 rounded-xl bg-amber-100 dark:bg-amber-900/60 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0">
                <StickyNote className="w-4 h-4" />
              </div>
              <div className="text-sm">
                <span className="font-extrabold block mb-0.5">ملاحظتك قبل النشر:</span>
                <p className="leading-relaxed whitespace-pre-wrap text-amber-900 dark:text-amber-200/90">
                  {product.notes}
                </p>
              </div>
            </div>
          )}

          {/* Product Images Bento */}
          <section className="bento-card rounded-[24px] p-3.5 sm:p-5 space-y-3.5 sm:space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-2xl bg-orange-50 dark:bg-orange-950/50 text-[#FF4D00] flex items-center justify-center shrink-0">
                  <ImageIcon className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-extrabold text-slate-900 dark:text-white text-sm sm:text-base">
                    صور المنتج ({images.length})
                  </h3>
                  <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400">
                    {hasMultiple ? 'اسحب يميناً أو يساراً للتقليب ثم حمّل أو شارك الصور' : 'حمّل الصورة على جهازك لرفعها مع البوست'}
                  </p>
                </div>
              </div>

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

            {images.length === 0 ? (
              <div className="py-10 text-center rounded-2xl bg-[#F6F7F9] dark:bg-[#21252d] border border-dashed border-slate-300 dark:border-slate-700 text-slate-500 text-sm">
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
                    className={`relative aspect-[4/3] sm:aspect-[16/10] rounded-[20px] overflow-hidden bg-[#F3F4F6] dark:bg-[#21252d] select-none touch-pan-y ${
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
                  <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center justify-between gap-2 sm:bg-[#F6F7F9] dark:sm:bg-[#21252d] sm:p-2.5 sm:rounded-2xl">
                    <span dir="ltr" className="hidden sm:inline text-xs font-bold text-slate-500 dark:text-slate-400 px-1.5 tabular-nums">
                      {safeImageIndex + 1} / {images.length}
                    </span>

                    <button
                      type="button"
                      onClick={() => downloadSingleImage(activeImage, product.name)}
                      className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 sm:py-2 rounded-2xl sm:rounded-xl bg-[#181A1F] dark:bg-white hover:bg-slate-800 dark:hover:bg-slate-100 text-white dark:text-slate-900 text-xs font-extrabold transition-colors"
                    >
                      <Download className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                      <span>تحميل الصورة</span>
                    </button>

                    {shareAvailable ? (
                      <button
                        type="button"
                        disabled={shareLoading}
                        onClick={handleShareImages}
                        className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 sm:py-2 rounded-2xl sm:rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#171a21] hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 text-xs font-bold transition-colors"
                      >
                        <Share2 className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                        <span>{shareLoading ? 'جاري...' : hasMultiple ? 'مشاركة كل الصور' : 'مشاركة الصورة'}</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={handleCopyImage}
                        className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 sm:py-2 rounded-2xl sm:rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#171a21] hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold transition-colors"
                      >
                        {copiedImageId === activeImage.id ? (
                          <>
                            <Check className="w-4 h-4 sm:w-3.5 sm:h-3.5 text-emerald-600" />
                            <span className="text-emerald-600 dark:text-emerald-400">تم نسخ الصورة</span>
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
                        className="col-span-2 sm:hidden inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl bg-orange-50 dark:bg-orange-950/40 text-[#FF4D00] border border-orange-200/80 dark:border-orange-900/60 text-xs font-extrabold transition-colors"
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
                        className={`group relative rounded-2xl overflow-hidden border-2 transition-all bg-[#F3F4F6] dark:bg-[#21252d] shrink-0 w-16 h-16 sm:w-20 sm:h-20 lg:w-auto lg:h-auto lg:aspect-square ${
                          isActive
                            ? 'border-[#FF4D00] ring-2 ring-orange-200 dark:ring-orange-900/60'
                            : 'border-transparent hover:border-slate-300 dark:hover:border-slate-600'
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
                          onClick={() => downloadSingleImage(img, product.name)}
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
            <h3 className="font-extrabold text-slate-900 dark:text-white text-sm sm:text-base px-1">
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
                          : 'text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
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
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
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
