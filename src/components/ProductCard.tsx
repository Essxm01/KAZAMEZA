import {
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  Copy,
  Edit3,
  Image as ImageIcon,
  Loader2,
  Package,
  StickyNote,
  Trash2,
} from 'lucide-react';
import { useRef, useState } from 'react';
import { PLATFORMS } from '../constants/platforms';
import type { PlatformKey, Product } from '../types';
import { PlatformIcon } from './PlatformIcon';

interface ProductCardProps {
  product: Product;
  onOpen: (product: Product) => void;
  onEdit: (product: Product) => void;
  onDelete: (product: Product) => void;
  onTogglePublished: (product: Product) => Promise<void>;
}

export function ProductCard({
  product,
  onOpen,
  onEdit,
  onDelete,
  onTogglePublished,
}: ProductCardProps) {
  const images = product.images;
  const hasMultiple = images.length > 1;
  const [activeIndex, setActiveIndex] = useState(0);
  const [dragOffset, setDragOffset] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [toggling, setToggling] = useState(false);
  const [copiedPlatform, setCopiedPlatform] = useState<PlatformKey | null>(null);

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

  const handleToggle = async (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (toggling) return;
    setToggling(true);
    try {
      await onTogglePublished(product);
    } finally {
      setToggling(false);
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
          ? '!border-emerald-300/90 dark:!border-emerald-800/80 ring-1 ring-emerald-100/90 dark:ring-emerald-950/60'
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
          className={`relative aspect-[16/10] w-full rounded-[16px] bg-[#F3F4F6] dark:bg-[#21252d] overflow-hidden select-none touch-pan-y ${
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
            <div className="w-full h-full flex flex-col items-center justify-center text-slate-400 dark:text-slate-500 gap-1.5">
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

          {/* Published badge */}
          {product.isPublished && (
            <div className="absolute top-2 right-2 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-emerald-600 text-white shadow-xs pointer-events-none z-10">
              <CheckCircle2 className="w-3 h-3" />
              <span>تم النشر</span>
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
        {/* Title Row + Subtle Top Actions (Edit / Delete tucked neatly) */}
        <div className="flex items-start justify-between gap-2">
          <button
            type="button"
            onClick={() => onOpen(product)}
            className="text-right focus:outline-none flex-1 min-w-0"
          >
            <h3 className="font-extrabold text-slate-900 dark:text-white text-[15px] leading-snug line-clamp-1 group-hover:text-[#FF4D00] transition-colors">
              {product.name}
            </h3>
          </button>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => onEdit(product)}
              title="تعديل المنتج"
              aria-label="تعديل المنتج"
              className="p-1.5 rounded-xl bg-[#F3F4F6] dark:bg-[#21252d] text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/80 dark:hover:bg-slate-700 transition-colors"
            >
              <Edit3 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onDelete(product)}
              title="حذف المنتج"
              aria-label="حذف المنتج"
              className="p-1.5 rounded-xl bg-rose-50/70 dark:bg-rose-950/40 text-rose-500 dark:text-rose-400 hover:bg-rose-100 dark:hover:bg-rose-950/70 hover:text-rose-700 transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Optional Note Pill */}
        {product.notes && (
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-amber-50/85 dark:bg-amber-950/40 border border-amber-200/60 dark:border-amber-900/50 text-amber-800 dark:text-amber-300 text-[11px] font-semibold">
            <StickyNote className="w-3 h-3 text-amber-600 dark:text-amber-400 shrink-0" />
            <span className="truncate">{product.notes}</span>
          </div>
        )}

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
                      : 'bg-[#F6F7F9] dark:bg-[#21252d] border-dashed border-slate-200 dark:border-slate-700 opacity-75 hover:opacity-100'
                }`}
              >
                <div className="flex items-center gap-1.5 min-w-0">
                  <span
                    className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 ${
                      isCopied
                        ? 'bg-white/20 text-white'
                        : hasText
                          ? platform.iconBgClass
                          : 'bg-slate-200/80 dark:bg-slate-700 text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    <PlatformIcon platform={platform.key} className="w-3.5 h-3.5" />
                  </span>
                  <span
                    className={`text-xs font-extrabold truncate ${
                      isCopied
                        ? 'text-white'
                        : hasText
                          ? 'text-slate-900 dark:text-white'
                          : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {isCopied ? 'تم النسخ!' : platform.label}
                  </span>
                </div>

                {isCopied ? (
                  <Check className="w-3.5 h-3.5 text-white shrink-0" />
                ) : hasText ? (
                  <Copy className="w-3.5 h-3.5 text-slate-400 dark:text-slate-400 shrink-0" />
                ) : (
                  <span className="text-[10px] font-bold text-slate-400 shrink-0">فارغ</span>
                )}
              </button>
            );
          })}
        </div>

        {/* Clean Balanced Bottom Action Bar: Open Details + Publish Toggle */}
        <div className="mt-auto pt-2 border-t border-slate-100 dark:border-white/5 flex items-center gap-2">
          <button
            type="button"
            onClick={() => onOpen(product)}
            className="flex-1 py-2 px-3 rounded-xl bg-[#181A1F] dark:bg-white hover:bg-slate-800 dark:hover:bg-slate-100 active:scale-[0.98] text-white dark:text-slate-900 text-xs font-extrabold transition-all text-center"
          >
            عرض الصور والنص
          </button>

          <button
            type="button"
            disabled={toggling}
            onClick={handleToggle}
            title={product.isPublished ? 'اضغط لإلغاء علامة تم النشر' : 'اضغط لتعليم المنتج أنه تم نشره'}
            className={`shrink-0 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-extrabold transition-all active:scale-[0.98] disabled:opacity-60 ${
              product.isPublished
                ? 'bg-emerald-600 hover:bg-emerald-700 border-emerald-600 text-white shadow-xs'
                : 'bg-[#F3F4F6] dark:bg-[#21252d] hover:bg-emerald-50 dark:hover:bg-emerald-950/40 border-slate-200/80 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:text-emerald-700 dark:hover:text-emerald-300 hover:border-emerald-300'
            }`}
          >
            {toggling ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : product.isPublished ? (
              <CheckCircle2 className="w-3.5 h-3.5" />
            ) : (
              <Circle className="w-3.5 h-3.5 text-slate-400" />
            )}
            <span>{product.isPublished ? 'تم النشر' : 'تعليم منشور'}</span>
          </button>
        </div>
      </div>
    </article>
  );
}
