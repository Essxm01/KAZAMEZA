import {
  Archive,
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
  Link2,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { PLATFORMS } from '../constants/platforms';
import { normalizeUrl } from '../services/storage';
import type { PlatformKey, PlatformLinks, Product, PublishedStatus } from '../types';
import {
  copyImageToClipboard,
  downloadAllImagesAsZip,
  downloadSingleImage,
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
  const [copiedPlatform, setCopiedPlatform] = useState<PlatformKey | null>(null);
  const [copiedImageId, setCopiedImageId] = useState<string | null>(null);
  const [zipLoading, setZipLoading] = useState(false);
  const [feedbackError, setFeedbackError] = useState<string | null>(null);
  const [updatingPlatform, setUpdatingPlatform] = useState<PlatformKey | null>(null);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  const activeImage = product.images[activeImageIndex] || product.images[0];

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

  const handleDownloadZip = async () => {
    if (product.images.length === 0) return;
    setZipLoading(true);
    setFeedbackError(null);
    try {
      await downloadAllImagesAsZip(product.name, product.images);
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

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={product.name}
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white w-full max-w-6xl rounded-3xl shadow-2xl border border-slate-200 overflow-hidden my-auto max-h-[94vh] flex flex-col">
        {/* Top Modal Header */}
        <div className="bg-white px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 sticky top-0 z-10">
          <h2 className="text-lg sm:text-xl font-extrabold text-slate-900 truncate flex-1">
            {product.name}
          </h2>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onEdit(product)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-sm font-bold transition-colors"
            >
              <Edit3 className="w-4 h-4" />
              تعديل
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق"
              className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="p-4 sm:p-6 overflow-y-auto custom-scrollbar space-y-6 bg-slate-50/40">
          {feedbackError && (
            <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-sm font-medium">
              {feedbackError}
            </div>
          )}

          {product.notes && (
            <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 flex items-start gap-3">
              <Info className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
              <div className="text-sm">
                <span className="font-bold block mb-0.5">ملاحظة مهمة قبل النشر:</span>
                <p className="leading-relaxed whitespace-pre-wrap">{product.notes}</p>
              </div>
            </div>
          )}

          {/* Section 1: Product Images */}
          <section className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center">
                  <ImageIcon className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-extrabold text-slate-900 text-base">صور المنتج</h3>
                  <p className="text-xs text-slate-500">
                    حمّل الصور على جهازك لرفعها مع البوست
                  </p>
                </div>
              </div>

              {product.images.length > 0 && (
                <button
                  type="button"
                  onClick={handleDownloadZip}
                  disabled={zipLoading}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white text-sm font-bold transition-colors"
                >
                  <Archive className="w-4 h-4" />
                  {zipLoading
                    ? 'جاري تجهيز الملف...'
                    : `تحميل كل الصور (${product.images.length})`}
                </button>
              )}
            </div>

            {product.images.length === 0 ? (
              <div className="py-10 text-center rounded-xl bg-slate-50 border border-dashed border-slate-300 text-slate-500 text-sm">
                لا توجد صور لهذا المنتج حالياً.
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
                {/* Main Active Image */}
                <div className="lg:col-span-7 space-y-3">
                  <div className="relative aspect-[16/10] sm:aspect-[16/9] rounded-2xl overflow-hidden bg-slate-50 border border-slate-200 flex items-center justify-center">
                    <img
                      src={activeImage.url}
                      alt={activeImage.name}
                      className="w-full h-full object-contain"
                    />
                    {product.images.length > 1 && (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            setActiveImageIndex((i) => (i - 1 + product.images.length) % product.images.length)
                          }
                          aria-label="الصورة السابقة"
                          className="absolute right-3 top-1/2 -translate-y-1/2 p-2 rounded-full bg-white/95 hover:bg-white shadow-md text-slate-800"
                        >
                          <ChevronRight className="w-5 h-5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setActiveImageIndex((i) => (i + 1) % product.images.length)}
                          aria-label="الصورة التالية"
                          className="absolute left-3 top-1/2 -translate-y-1/2 p-2 rounded-full bg-white/95 hover:bg-white shadow-md text-slate-800"
                        >
                          <ChevronLeft className="w-5 h-5" />
                        </button>
                      </>
                    )}
                  </div>

                  {/* Active Image Actions */}
                  <div className="flex flex-wrap items-center justify-between gap-2 bg-white p-3 rounded-xl border border-slate-200">
                    <span className="text-xs font-medium text-slate-600 truncate max-w-[220px]">
                      صورة {activeImageIndex + 1} من {product.images.length}
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleCopyImage}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-xs font-bold transition-colors"
                      >
                        {copiedImageId === activeImage.id ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-emerald-600" />
                            <span className="text-emerald-700">تم نسخ الصورة</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            <span>نسخ الصورة</span>
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => downloadSingleImage(activeImage, product.name)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition-colors"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>تحميل الصورة</span>
                      </button>
                    </div>
                  </div>
                </div>

                {/* Thumbnails Grid */}
                <div className="lg:col-span-5 grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-3 gap-2.5">
                  {product.images.map((img, idx) => {
                    const isActive = idx === activeImageIndex;
                    return (
                      <div
                        key={img.id}
                        className={`group relative rounded-xl overflow-hidden border-2 transition-all bg-white ${
                          isActive
                            ? 'border-slate-900 ring-2 ring-slate-200'
                            : 'border-slate-200 hover:border-slate-300'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => setActiveImageIndex(idx)}
                          className="aspect-square w-full bg-slate-50 block overflow-hidden"
                        >
                          <img src={img.url} alt={img.name} className="w-full h-full object-cover" />
                        </button>
                        <button
                          type="button"
                          onClick={() => downloadSingleImage(img, product.name)}
                          title="تحميل هذه الصورة"
                          className="absolute bottom-1.5 left-1.5 p-1.5 rounded-lg bg-slate-900/80 hover:bg-slate-900 text-white opacity-90 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity"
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
              <div>
                <h3 className="font-extrabold text-slate-900 text-base sm:text-lg">
                  محتوى كل منصة (انسخ النص ثم افتح رابط الصفحة للنشر)
                </h3>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {PLATFORMS.map((platform) => {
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
                    <div
                      className={`px-4 py-3 ${platform.topBarClass} text-white flex items-center justify-between gap-2`}
                    >
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-xl bg-white/20 backdrop-blur-xs flex items-center justify-center">
                          <PlatformIcon platform={platform.key} className="w-4 h-4 text-white" />
                        </div>
                        <div>
                          <div className="font-extrabold text-sm leading-tight">{platform.label}</div>
                          <div className="text-[11px] text-white/90">{platform.subtitle}</div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleTogglePlatform(platform.key)}
                        disabled={updatingPlatform === platform.key}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold transition-colors ${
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
                          className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-bold transition-colors max-w-full min-w-0 ${platform.linkClass}`}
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
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-400 hover:text-slate-700 transition-colors"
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
                          className="flex-1 min-h-[160px] rounded-xl bg-slate-50/70 border border-slate-200 p-3.5 text-sm text-slate-900 leading-relaxed whitespace-pre-wrap text-right select-all"
                        >
                          {text}
                        </div>
                      ) : (
                        <div className="flex-1 min-h-[160px] rounded-xl bg-slate-50/60 border border-dashed border-slate-200 p-4 flex items-center justify-center text-xs text-slate-400 text-center">
                          لا يوجد نص مكتوب لمنصة {platform.label} في هذا المنتج.
                        </div>
                      )}

                      <div className="flex items-center justify-end pt-1">
                        <button
                          type="button"
                          disabled={!text.trim()}
                          onClick={() => handleCopyText(platform.key, text)}
                          className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold transition-all disabled:opacity-40 disabled:cursor-not-allowed ${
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
              })}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
