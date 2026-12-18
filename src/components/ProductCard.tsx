import {
  AlertTriangle,
  Archive,
  CalendarClock,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  Clock,
  Copy,
  Edit3,
  Image as ImageIcon,
  Loader2,
  Package,
  RefreshCw,
  Send,
  Share2,
  StickyNote,
  Store,
  Trash2,
  XCircle,
} from 'lucide-react';
import { useRef, useState } from 'react';
import { getPublishTargetMeta, PLATFORMS, PUBLISH_TARGETS } from '../constants/platforms';
import type { PlatformKey, Product, PublishTarget } from '../types';
import { formatArabicSchedule, isScheduledInPast } from '../utils/scheduleUtils';
import { getStoreSummaryDisplay } from '../utils/storeUtils';
import { PlatformIcon } from './PlatformIcon';

export interface PublishStatePatch {
  publishTarget: PublishTarget;
  socialPublished: boolean;
  storePublished: boolean;
}

interface ProductCardProps {
  product: Product;
  cloudMode: boolean;
  onOpen: (product: Product) => void;
  onEdit: (product: Product) => void;
  onDelete: (product: Product) => void;
  onUpdatePublishState: (product: Product, nextState: PublishStatePatch) => Promise<void>;
  onRequestMetaPublish: (product: Product) => Promise<void>;
  onCancelMetaPublish: (product: Product) => Promise<void>;
  onArchiveImages: (product: Product) => Promise<void>;
}

export function ProductCard({
  product,
  cloudMode,
  onOpen,
  onEdit,
  onDelete,
  onUpdatePublishState,
  onRequestMetaPublish,
  onCancelMetaPublish,
  onArchiveImages,
}: ProductCardProps) {
  const images = product.images;
  const hasMultiple = images.length > 1;
  const [activeIndex, setActiveIndex] = useState(0);
  const [dragOffset, setDragOffset] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [updatingKey, setUpdatingKey] = useState<'target' | 'social' | 'store' | 'meta' | 'archive' | null>(null);
  const [copiedPlatform, setCopiedPlatform] = useState<PlatformKey | null>(null);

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
  const partialStatusLabel =
    product.publishTarget === 'social_store' && !product.isPublished
      ? product.socialPublished && !product.storePublished
        ? 'نُشر سوشيال • باقي المتجر'
        : !product.socialPublished && product.storePublished
          ? 'على المتجر • باقي السوشيال'
          : null
      : null;

  const pointerStartXRef = useRef<number | null>(null);
  const didSwipeRef = useRef(false);

  const safeIndex = images.length > 0 ? Math.min(activeIndex, images.length - 1) : 0;

  const goPrev = () => {
    if (!hasMultiple) return;
    setActiveIndex((prev) => (prev - 1 + images.length) % images.length);
  };

  const goNext = () => {
    if (!hasMultiple) return;
    setActiveIndex((prev) => (prev + 1) % images.length);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!hasMultiple || e.button !== 0) return;
    if ((e.target as HTMLElement).closest('button')) return;
    pointerStartXRef.current = e.clientX;
    didSwipeRef.current = false;
    setIsDragging(true);
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging || pointerStartXRef.current === null) return;
    const delta = e.clientX - pointerStartXRef.current;
    if (Math.abs(delta) > 8) {
      didSwipeRef.current = true;
    }
    setDragOffset(delta);
  };

  const finishDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging || pointerStartXRef.current === null) return;
    const delta = e.clientX - pointerStartXRef.current;
    if (Math.abs(delta) > 36) {
      if (delta < 0) {
        goNext();
      } else {
        goPrev();
      }
    }
    pointerStartXRef.current = null;
    setIsDragging(false);
    setDragOffset(0);
  };

  const handlePreviewClick = () => {
    if (didSwipeRef.current) {
      didSwipeRef.current = false;
      return;
    }
    onOpen(product);
  };

  const applyPublishPatch = async (
    e: React.MouseEvent<HTMLButtonElement>,
    key: 'target' | 'social' | 'store',
    patch: PublishStatePatch,
  ) => {
    e.stopPropagation();
    if (updatingKey) return;
    setUpdatingKey(key);
    try {
      await onUpdatePublishState(product, patch);
    } finally {
      setUpdatingKey(null);
    }
  };

  const handleMetaAction = async (
    e: React.MouseEvent<HTMLButtonElement>,
    action: 'request' | 'cancel',
  ) => {
    e.stopPropagation();
    if (updatingKey) return;
    setUpdatingKey('meta');
    try {
      if (action === 'request') {
        await onRequestMetaPublish(product);
      } else {
        await onCancelMetaPublish(product);
      }
    } finally {
      setUpdatingKey(null);
    }
  };

  const handleArchiveClick = async (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (updatingKey) return;
    setUpdatingKey('archive');
    try {
      await onArchiveImages(product);
    } finally {
      setUpdatingKey(null);
    }
  };

  const handlePlatformClick = async (
    e: React.MouseEvent<HTMLButtonElement>,
    platformKey: PlatformKey,
    text: string,
  ) => {
    e.stopPropagation();
    if (!text.trim()) {
      onEdit(product);
      return;
    }
    try {
      await navigator.clipboard.writeText(text);
      setCopiedPlatform(platformKey);
      setTimeout(() => {
        setCopiedPlatform((prev) => (prev === platformKey ? null : prev));
      }, 1800);
    } catch {
      onOpen(product);
    }
  };

  return (
    <article
      className={`group bento-card rounded-[22px] transition-all duration-200 overflow-hidden flex flex-col hover:-translate-y-0.5 hover:shadow-[0_12px_26px_-8px_rgba(15,23,42,0.1)] ${
        product.isPublished
          ? '!border-emerald-300/90 ring-1 ring-emerald-100/90'
          : ''
      }`}
    >
      {/* Compact Rounded Image Frame */}
      <div className="p-2 pb-0">
        <div
          onClick={handlePreviewClick}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={finishDrag}
          onPointerCancel={finishDrag}
          className={`relative aspect-[16/10] w-full rounded-[16px] bg-[#F3F4F6] overflow-hidden select-none touch-pan-y ${
            hasMultiple ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer'
          }`}
        >
          {images.length > 0 ? (
            <div
              dir="ltr"
              className={`w-full h-full flex ${
                isDragging ? '' : 'transition-transform duration-300 ease-out'
              }`}
              style={{
                transform: `translateX(calc(-${safeIndex * 100}% + ${dragOffset}px))`,
              }}
            >
              {images.map((img, idx) => (
                <img
                  key={img.id}
                  src={img.url}
                  alt={`${product.name} - ${idx + 1}`}
                  draggable={false}
                  className={`w-full h-full shrink-0 object-cover select-none pointer-events-none transition-opacity ${
                    product.isPublished ? 'opacity-85' : ''
                  }`}
                />
              ))}
            </div>
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center text-slate-400 gap-1.5">
              <Package className="w-9 h-9 stroke-[1.5]" />
              <span className="text-xs font-semibold">بدون صور</span>
            </div>
          )}

          {/* Image count badge */}
          <div className="absolute top-2 left-2 pointer-events-none z-10">
            <span
              dir="ltr"
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-black/55 backdrop-blur-md text-white tabular-nums"
            >
              <ImageIcon className="w-3 h-3 opacity-90" />
              <span>{hasMultiple ? `${safeIndex + 1}/${images.length}` : images.length}</span>
            </span>
          </div>

          {/* Published / Partial Status Badge */}
          {product.isPublished ? (
            <div className="absolute top-2 right-2 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-emerald-600 text-white shadow-xs pointer-events-none z-10">
              <CheckCircle2 className="w-3 h-3" />
              <span>تم النشر</span>
            </div>
          ) : partialStatusLabel ? (
            <div className="absolute top-2 right-2 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-amber-500 text-white shadow-xs pointer-events-none z-10">
              <span>{partialStatusLabel}</span>
            </div>
          ) : (
            <div
              className={`absolute top-2 right-2 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold shadow-xs backdrop-blur-md pointer-events-none z-10 ${targetMeta.badgeClass}`}
            >
              {product.publishTarget === 'social' ? (
                <Share2 className="w-3 h-3" />
              ) : (
                <Store className="w-3 h-3" />
              )}
              <span>{targetMeta.shortLabel}</span>
            </div>
          )}

          {/* Arrows & Dots */}
          {hasMultiple && (
            <>
              <button
                type="button"
                aria-label="الصورة السابقة"
                onClick={(e) => {
                  e.stopPropagation();
                  goPrev();
                }}
                className="absolute right-2 top-1/2 -translate-y-1/2 z-10 p-1.5 rounded-full bg-white/90 hover:bg-white text-slate-800 shadow-md opacity-90 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                aria-label="الصورة التالية"
                onClick={(e) => {
                  e.stopPropagation();
                  goNext();
                }}
                className="absolute left-2 top-1/2 -translate-y-1/2 z-10 p-1.5 rounded-full bg-white/90 hover:bg-white text-slate-800 shadow-md opacity-90 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>

              <div className="absolute bottom-2 inset-x-0 flex items-center justify-center gap-1 z-10">
                {images.map((img, idx) => (
                  <button
                    key={img.id}
                    type="button"
                    aria-label={`عرض صورة ${idx + 1}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      setActiveIndex(idx);
                    }}
                    className={`h-1.5 rounded-full transition-all shadow-xs ${
                      idx === safeIndex
                        ? 'w-4 bg-white ring-1 ring-black/15'
                        : 'w-1.5 bg-white/75 hover:bg-white'
                    }`}
                  />
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Card Content */}
      <div className="p-3.5 flex-1 flex flex-col gap-2.5">
        {/* Title Row + Subtle Edit / Delete */}
        <div className="flex items-start justify-between gap-2">
          <button
            type="button"
            onClick={() => onOpen(product)}
            className="text-right focus:outline-none flex-1 min-w-0"
          >
            <h3 className="font-extrabold text-slate-900 text-[15px] leading-snug line-clamp-2 group-hover:text-[#FF4D00] transition-colors">
              {product.name}
            </h3>
          </button>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => onEdit(product)}
              title="تعديل المنتج"
              aria-label="تعديل المنتج"
              className="p-1.5 rounded-xl bg-[#F3F4F6] text-slate-600 hover:text-slate-900 hover:bg-slate-200/80 transition-colors"
            >
              <Edit3 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onDelete(product)}
              title="حذف المنتج"
              aria-label="حذف المنتج"
              className="p-1.5 rounded-xl bg-rose-50 text-rose-600 hover:bg-rose-100 hover:text-rose-700 transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Quick 1-Click Publish Destination Switcher */}
        <div
          className="grid grid-cols-2 gap-1 p-0.5 rounded-xl bg-[#F3F4F6]"
          aria-label="مكان نشر المنتج"
        >
          {PUBLISH_TARGETS.map((target) => {
            const isActive = product.publishTarget === target.key;
            const Icon = target.key === 'social_store' ? Store : Share2;
            return (
              <button
                key={target.key}
                type="button"
                disabled={updatingKey !== null}
                title={target.description}
                onClick={(e) => {
                  if (isActive) {
                    e.stopPropagation();
                    return;
                  }
                  void applyPublishPatch(e, 'target', {
                    publishTarget: target.key,
                    socialPublished: product.socialPublished,
                    storePublished: product.storePublished,
                  });
                }}
                className={`py-1.5 px-2 rounded-[10px] text-[11px] font-extrabold transition-all inline-flex items-center justify-center gap-1.5 truncate disabled:opacity-70 ${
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

        {/* Optional Note Pill */}
        {product.notes && (
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-amber-50/90 border border-amber-200/70 text-amber-800 text-[11px] font-semibold">
            <StickyNote className="w-3 h-3 text-amber-600 shrink-0" />
            <span className="truncate">{product.notes}</span>
          </div>
        )}

        {/* Store Data Summary Pill (when publishTarget === 'social_store') */}
        {storeSummary && (
          <div className="rounded-2xl bg-violet-50/75 border border-violet-200/80 px-2.5 py-2 space-y-1.5">
            {storeSummary.isComplete ? (
              <>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0 text-[11px] font-extrabold text-violet-900">
                    <Store className="w-3.5 h-3.5 text-violet-600 shrink-0" />
                    <span className="truncate">{storeSummary.categoryLabels.join(' • ')}</span>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    {storeSummary.discountBadge && (
                      <span
                        dir="ltr"
                        className="px-1.5 py-0.5 rounded-md bg-rose-600 text-white text-[10px] font-extrabold"
                      >
                        {storeSummary.discountBadge}
                      </span>
                    )}
                    {storeSummary.finalPriceText && (
                      <span dir="ltr" className="text-xs font-black text-violet-950 font-mono">
                        {storeSummary.finalPriceText}
                      </span>
                    )}
                  </div>
                </div>

                {(storeSummary.originalPriceText ||
                  storeSummary.variantCount > 0 ||
                  storeSummary.colorCount > 0 ||
                  storeSummary.badge) && (
                  <div className="flex items-center justify-between gap-1.5 flex-wrap text-[10.5px] font-bold text-violet-700/90">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {storeSummary.variantCount > 0 && (
                        <span className="px-1.5 py-0.5 rounded-md bg-white/85 border border-violet-200/70">
                          {storeSummary.variantCount.toLocaleString('ar-EG')} مقاسات
                        </span>
                      )}
                      {storeSummary.colorCount > 0 && (
                        <span className="px-1.5 py-0.5 rounded-md bg-white/85 border border-violet-200/70">
                          {storeSummary.colorCount.toLocaleString('ar-EG')} ألوان
                        </span>
                      )}
                      {storeSummary.badge && (
                        <span className="px-1.5 py-0.5 rounded-md bg-orange-100 text-[#FF4D00]">
                          {storeSummary.badge}
                        </span>
                      )}
                    </div>

                    {storeSummary.originalPriceText && (
                      <span dir="ltr" className="text-slate-400 line-through font-mono">
                        {storeSummary.originalPriceText}
                      </span>
                    )}
                  </div>
                )}
              </>
            ) : (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onEdit(product);
                }}
                className="w-full flex items-center justify-between gap-2 text-[11px] font-extrabold text-violet-700 hover:text-violet-900 text-right"
              >
                <span className="inline-flex items-center gap-1.5 min-w-0">
                  <Store className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">
                    {storeSummary.hasCategories
                      ? `${storeSummary.categoryLabels.join(' • ')} — أكمل السعر`
                      : 'أكمل بيانات المتجر (القسم والسعر)'}
                  </span>
                </span>
                <span className="shrink-0 underline">إكمال</span>
              </button>
            )}
          </div>
        )}

        {/* Schedule & Meta Publish Status Box */}
        <div className="rounded-2xl bg-[#F6F7F9] border border-slate-200/70 p-2.5 space-y-2">
          <div className="flex items-center justify-between gap-2 text-[11px]">
            {formattedSchedule ? (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onEdit(product);
                }}
                title="تعديل موعد الجدولة"
                className={`inline-flex items-center gap-1.5 font-bold min-w-0 text-right hover:underline ${
                  scheduleInPast ? 'text-amber-700' : 'text-slate-700'
                }`}
              >
                <CalendarClock
                  className={`w-3.5 h-3.5 shrink-0 ${
                    scheduleInPast ? 'text-amber-600' : 'text-[#FF4D00]'
                  }`}
                />
                <span className="truncate">{formattedSchedule}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onEdit(product);
                }}
                className="inline-flex items-center gap-1.5 font-bold text-slate-500 hover:text-[#FF4D00] transition-colors"
              >
                <CalendarClock className="w-3.5 h-3.5 shrink-0" />
                <span>تحديد موعد الجدولة (بتوقيت مصر)</span>
              </button>
            )}

            {scheduleInPast && (
              <span className="shrink-0 px-1.5 py-0.5 rounded-md bg-amber-100 text-amber-800 text-[10px] font-extrabold">
                موعد سابق
              </span>
            )}
          </div>

          {product.images.length > 10 && (
            <div className="flex items-center gap-1 text-[10.5px] font-bold text-amber-700">
              <AlertTriangle className="w-3 h-3 shrink-0" />
              <span>أكثر من ١٠ صور (حد إنستجرام ١٠ صور)</span>
            </div>
          )}

          {effectiveMetaStatus === 'scheduled' ? (
            <div className="w-full py-1.5 px-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-extrabold flex items-center justify-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              <span>تمت الجدولة على Meta</span>
            </div>
          ) : effectiveMetaStatus === 'ready' ? (
            <div className="flex items-center justify-between gap-1.5 py-1.5 px-2.5 rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-800">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold min-w-0">
                <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0 text-indigo-600" />
                <span className="truncate">تم إرسال الطلب إلى Meta...</span>
              </span>
              <button
                type="button"
                disabled={updatingKey !== null}
                onClick={(e) => void handleMetaAction(e, 'cancel')}
                className="shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-white hover:bg-rose-50 border border-indigo-200 hover:border-rose-200 text-[10.5px] font-extrabold text-slate-700 hover:text-rose-700 transition-colors disabled:opacity-60"
              >
                <XCircle className="w-3 h-3" />
                <span>إلغاء الطلب</span>
              </button>
            </div>
          ) : effectiveMetaStatus === 'awaiting_approval' ? (
            <div className="space-y-1.5">
              <div className="py-1.5 px-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-[11px] font-extrabold flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                <span>بانتظار موافقتك في محادثة Meta</span>
              </div>
              <button
                type="button"
                disabled={updatingKey !== null}
                onClick={(e) => void handleMetaAction(e, 'request')}
                className="w-full py-1.5 px-2.5 rounded-xl bg-white hover:bg-orange-50 border border-amber-200 hover:border-orange-300 text-[#FF4D00] text-[11px] font-extrabold inline-flex items-center justify-center gap-1.5 transition-colors disabled:opacity-60"
              >
                {updatingKey === 'meta' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <RefreshCw className="w-3.5 h-3.5" />
                )}
                <span>إعادة الإرسال بعد التعديل</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={updatingKey !== null}
              onClick={(e) => void handleMetaAction(e, 'request')}
              className="w-full py-2 px-3 rounded-xl bg-gradient-to-l from-[#FF5500] to-[#F43F00] hover:from-[#EB4E00] hover:to-[#DC3800] active:scale-[0.98] text-white text-xs font-extrabold shadow-xs inline-flex items-center justify-center gap-1.5 transition-all disabled:opacity-60"
            >
              {updatingKey === 'meta' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Send className="w-3.5 h-3.5" />
              )}
              <span>جاهز للنشر على Meta</span>
            </button>
          )}
          {/* Optional Archive Lightening (strictly after full publication) */}
          {product.imagesArchived ? (
            <div className="w-full py-1 px-2.5 rounded-xl bg-slate-200/70 text-slate-600 text-[10.5px] font-extrabold flex items-center justify-center gap-1.5">
              <Archive className="w-3 h-3 shrink-0" />
              <span>صور مخففة للأرشيف</span>
            </div>
          ) : canArchiveImages ? (
            <button
              type="button"
              disabled={updatingKey !== null}
              onClick={(e) => void handleArchiveClick(e)}
              title="ضغط صور هذا المنتج بعد اكتمال نشره لتوفير مساحة Supabase المجانية"
              className="w-full py-1.5 px-2.5 rounded-xl bg-white hover:bg-teal-50 border border-slate-200/90 hover:border-teal-300 text-slate-700 hover:text-teal-800 text-[11px] font-extrabold inline-flex items-center justify-center gap-1.5 transition-colors disabled:opacity-60"
            >
              {updatingKey === 'archive' ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-teal-600" />
                  <span>جاري تخفيف صور الأرشيف...</span>
                </>
              ) : (
                <>
                  <Archive className="w-3.5 h-3.5 text-teal-600" />
                  <span>تخفيف صور الأرشيف</span>
                </>
              )}
            </button>
          ) : null}
        </div>

        {/* 2 Full Actionable Platform Copy Buttons */}
        <div className="grid grid-cols-2 gap-2">
          {PLATFORMS.map((platform) => {
            const text = product.content[platform.key];
            const hasText = text.trim().length > 0;
            const isCopied = copiedPlatform === platform.key;

            return (
              <button
                key={platform.key}
                type="button"
                onClick={(e) => void handlePlatformClick(e, platform.key, text)}
                title={
                  hasText
                    ? `اضغط لنسخ نص ${platform.label} فوراً`
                    : `لا يوجد نص لـ ${platform.label} — اضغط للإضافة`
                }
                className={`rounded-xl px-2.5 py-2 flex items-center justify-between gap-1.5 border transition-all active:scale-[0.98] ${
                  isCopied
                    ? 'bg-emerald-600 border-emerald-600 text-white shadow-xs'
                    : hasText
                      ? `${platform.softSurfaceClass} ${platform.borderAccent} hover:shadow-xs`
                      : 'bg-[#F6F7F9] border-dashed border-slate-200 opacity-80 hover:opacity-100'
                }`}
              >
                <div className="flex items-center gap-1.5 min-w-0">
                  <span
                    className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 ${
                      isCopied
                        ? 'bg-white/20 text-white'
                        : hasText
                          ? platform.iconBgClass
                          : 'bg-slate-200/80 text-slate-500'
                    }`}
                  >
                    <PlatformIcon platform={platform.key} className="w-3.5 h-3.5" />
                  </span>
                  <span
                    className={`text-xs font-extrabold truncate ${
                      isCopied
                        ? 'text-white'
                        : hasText
                          ? 'text-slate-900'
                          : 'text-slate-500'
                    }`}
                  >
                    {isCopied ? 'تم النسخ!' : platform.label}
                  </span>
                </div>

                {isCopied ? (
                  <Check className="w-3.5 h-3.5 text-white shrink-0" />
                ) : hasText ? (
                  <Copy className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                ) : (
                  <span className="text-[10px] font-bold text-slate-400 shrink-0">فارغ</span>
                )}
              </button>
            );
          })}
        </div>

        {/* Clean Balanced Bottom Action Bar: Open Details + Publish Toggle(s) */}
        <div className="mt-auto pt-2 border-t border-slate-100 flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => onOpen(product)}
            className="flex-1 min-w-[115px] py-2 px-3 rounded-xl bg-[#181A1F] hover:bg-slate-800 active:scale-[0.98] text-white text-xs font-extrabold transition-all text-center"
          >
            عرض الصور والنص
          </button>

          {product.publishTarget === 'social_store' ? (
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                disabled={updatingKey !== null}
                onClick={(e) =>
                  void applyPublishPatch(e, 'social', {
                    publishTarget: product.publishTarget,
                    socialPublished: !product.socialPublished,
                    storePublished: product.storePublished,
                  })
                }
                title={
                  product.socialPublished
                    ? 'تم النشر على السوشيال — اضغط للإلغاء'
                    : 'تعليم أنه تم نشره على فيسبوك وإنستجرام'
                }
                className={`inline-flex items-center justify-center gap-1 px-2.5 py-2 rounded-xl border text-[11px] font-extrabold transition-all active:scale-[0.98] disabled:opacity-60 ${
                  product.socialPublished
                    ? 'bg-emerald-600 hover:bg-emerald-700 border-emerald-600 text-white shadow-xs'
                    : 'bg-[#F3F4F6] hover:bg-emerald-50 border-slate-200/80 text-slate-700 hover:text-emerald-700 hover:border-emerald-300'
                }`}
              >
                {updatingKey === 'social' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : product.socialPublished ? (
                  <CheckCircle2 className="w-3.5 h-3.5" />
                ) : (
                  <Circle className="w-3.5 h-3.5 text-slate-400" />
                )}
                <span>سوشيال</span>
              </button>

              <button
                type="button"
                disabled={updatingKey !== null}
                onClick={(e) =>
                  void applyPublishPatch(e, 'store', {
                    publishTarget: product.publishTarget,
                    socialPublished: product.socialPublished,
                    storePublished: !product.storePublished,
                  })
                }
                title={
                  product.storePublished
                    ? 'تمت الإضافة على المتجر — اضغط للإلغاء'
                    : 'تعليم أنه تمت إضافته على المتجر'
                }
                className={`inline-flex items-center justify-center gap-1 px-2.5 py-2 rounded-xl border text-[11px] font-extrabold transition-all active:scale-[0.98] disabled:opacity-60 ${
                  product.storePublished
                    ? 'bg-violet-600 hover:bg-violet-700 border-violet-600 text-white shadow-xs'
                    : 'bg-[#F3F4F6] hover:bg-violet-50 border-slate-200/80 text-slate-700 hover:text-violet-700 hover:border-violet-300'
                }`}
              >
                {updatingKey === 'store' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : product.storePublished ? (
                  <CheckCircle2 className="w-3.5 h-3.5" />
                ) : (
                  <Store className="w-3.5 h-3.5 text-slate-400" />
                )}
                <span>المتجر</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={updatingKey !== null}
              onClick={(e) =>
                void applyPublishPatch(e, 'social', {
                  publishTarget: product.publishTarget,
                  socialPublished: !product.socialPublished,
                  storePublished: product.storePublished,
                })
              }
              title={
                product.socialPublished
                  ? 'اضغط لإلغاء علامة تم النشر'
                  : 'اضغط لتعليم المنتج أنه تم نشره'
              }
              className={`shrink-0 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-extrabold transition-all active:scale-[0.98] disabled:opacity-60 ${
                product.socialPublished
                  ? 'bg-emerald-600 hover:bg-emerald-700 border-emerald-600 text-white shadow-xs'
                  : 'bg-[#F3F4F6] hover:bg-emerald-50 border-slate-200/80 text-slate-700 hover:text-emerald-700 hover:border-emerald-300'
              }`}
            >
              {updatingKey === 'social' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : product.socialPublished ? (
                <CheckCircle2 className="w-3.5 h-3.5" />
              ) : (
                <Circle className="w-3.5 h-3.5 text-slate-400" />
              )}
              <span>{product.socialPublished ? 'تم النشر' : 'تعليم منشور'}</span>
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
