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

  const handleQuickCopy = async (
    e: React.MouseEvent<HTMLButtonElement>,
    platformKey: PlatformKey,
    text: string,
  ) => {
    e.stopPropagation();
    if (!text.trim()) return;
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
      className={`group bento-card rounded-3xl transition-all duration-200 overflow-hidden flex flex-col hover:-translate-y-0.5 hover:shadow-[0_12px_30px_-8px_rgba(15,23,42,0.1)] ${
        product.isPublished
          ? '!border-emerald-300/90 ring-1 ring-emerald-100/90'
          : 'hover:border-slate-300'
      }`}
    >
      {/* Bento Padded Image Frame */}
      <div className="p-2.5 pb-0">
        <div
          onClick={handlePreviewClick}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={finishDrag}
          onPointerCancel={finishDrag}
          className={`relative aspect-[4/3] w-full rounded-2xl bg-slate-100/80 overflow-hidden border border-slate-200/60 select-none touch-pan-y ${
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
                    product.isPublished ? 'opacity-90' : ''
                  }`}
                />
              ))}
            </div>
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center text-slate-400 gap-2">
              <Package className="w-10 h-10 stroke-[1.5]" />
              <span className="text-xs font-semibold">بدون صور</span>
            </div>
          )}

          {/* Image count / active index badge */}
          <div className="absolute top-2.5 left-2.5 pointer-events-none z-10">
            <span
              dir="ltr"
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-slate-900/75 backdrop-blur-md text-white shadow-xs tabular-nums"
            >
              <ImageIcon className="w-3 h-3 opacity-85" />
              <span>{hasMultiple ? `${safeIndex + 1} / ${images.length}` : images.length}</span>
            </span>
          </div>

          {/* Published badge */}
          {product.isPublished && (
            <div className="absolute top-2.5 right-2.5 inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-extrabold bg-emerald-600/95 backdrop-blur-md text-white shadow-xs pointer-events-none z-10">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>تم النشر</span>
            </div>
          )}

          {/* Arrows & Dots when there are multiple images */}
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
                <ChevronRight className="w-4 h-4" />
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
                <ChevronLeft className="w-4 h-4" />
              </button>

              {/* Dots */}
              <div className="absolute bottom-2 inset-x-0 flex items-center justify-center gap-1.5 z-10">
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
                        ? 'w-4 bg-white ring-1 ring-slate-900/20'
                        : 'w-1.5 bg-white/75 hover:bg-white'
                    }`}
                  />
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Card Body */}
      <div className="p-3.5 sm:p-4 flex-1 flex flex-col gap-3">
        <div className="space-y-1.5">
          <button
            type="button"
            onClick={() => onOpen(product)}
            className="text-right focus:outline-none w-full"
          >
            <h3 className="font-extrabold text-slate-900 text-[15px] sm:text-base leading-snug line-clamp-2 group-hover:text-slate-700 transition-colors">
              {product.name}
            </h3>
          </button>

          {product.notes && (
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-amber-50/80 border border-amber-200/60 text-amber-900 text-[11px] font-medium">
              <StickyNote className="w-3 h-3 text-amber-600 shrink-0" />
              <span className="truncate">{product.notes}</span>
            </div>
          )}
        </div>

        {/* 2 Bento Platform Mini-Tiles with 1-tap Quick Copy */}
        <div className="grid grid-cols-2 gap-2">
          {PLATFORMS.map((platform) => {
            const text = product.content[platform.key];
            const hasText = text.trim().length > 0;
            const isCopied = copiedPlatform === platform.key;

            return (
              <div
                key={platform.key}
                className={`rounded-2xl border p-2.5 flex items-center justify-between gap-2 transition-colors ${
                  hasText
                    ? `${platform.softSurfaceClass} ${platform.borderAccent}`
                    : 'bg-slate-50/70 border-slate-200/70'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className={`w-7 h-7 rounded-xl flex items-center justify-center shrink-0 shadow-2xs ${
                      hasText ? platform.iconBgClass : 'bg-slate-200/80 text-slate-500'
                    }`}
                  >
                    <PlatformIcon platform={platform.key} className="w-3.5 h-3.5" />
                  </span>
                  <div className="min-w-0">
                    <div className="text-xs font-extrabold text-slate-900 leading-tight truncate">
                      {platform.label}
                    </div>
                    <div
                      className={`text-[10px] font-bold leading-tight ${
                        hasText ? platform.badgeText : 'text-slate-400'
                      }`}
                    >
                      {hasText ? 'جاهز للنسخ' : 'فارغ'}
                    </div>
                  </div>
                </div>

                {hasText && (
                  <button
                    type="button"
                    onClick={(e) => void handleQuickCopy(e, platform.key, text)}
                    title={`نسخ نص ${platform.label} فوراً`}
                    className={`shrink-0 p-1.5 rounded-xl border text-[11px] font-bold transition-all ${
                      isCopied
                        ? 'bg-emerald-600 border-emerald-600 text-white'
                        : 'bg-white/90 hover:bg-white border-slate-200 text-slate-700 hover:text-slate-900 shadow-2xs'
                    }`}
                  >
                    {isCopied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                )}
              </div>
            );
          })}
        </div>

        {/* Product Published Toggle */}
        <button
          type="button"
          disabled={toggling}
          onClick={handleToggle}
          title={product.isPublished ? 'اضغط لإلغاء علامة تم النشر' : 'اضغط لتعليم المنتج أنه تم نشره'}
          className={`w-full py-2 px-3 rounded-2xl border text-xs font-bold flex items-center justify-center gap-1.5 transition-all disabled:opacity-60 ${
            product.isPublished
              ? 'bg-emerald-50/90 border-emerald-300 text-emerald-800 hover:bg-emerald-100'
              : 'bg-slate-50/90 border-slate-200/90 text-slate-700 hover:bg-emerald-50 hover:border-emerald-300 hover:text-emerald-800'
          }`}
        >
          {toggling ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : product.isPublished ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          ) : (
            <Circle className="w-4 h-4 text-slate-400" />
          )}
          <span>{product.isPublished ? 'تم النشر بنجاح (اضغط للتراجع)' : 'تعليم أنه تم النشر'}</span>
        </button>

        {/* Footer Actions */}
        <div className="mt-auto pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => onOpen(product)}
            className="flex-1 py-2.5 px-3 rounded-2xl bg-slate-900 hover:bg-slate-800 active:scale-[0.99] text-white text-xs sm:text-sm font-bold transition-all text-center shadow-xs"
          >
            فتح الصور والمحتوى
          </button>

          <button
            type="button"
            onClick={() => onEdit(product)}
            title="تعديل المنتج"
            aria-label="تعديل المنتج"
            className="p-2.5 rounded-2xl border border-slate-200/90 bg-slate-50/70 text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors"
          >
            <Edit3 className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => onDelete(product)}
            title="حذف المنتج"
            aria-label="حذف المنتج"
            className="p-2.5 rounded-2xl border border-slate-200/90 bg-slate-50/70 text-rose-600 hover:bg-rose-50 hover:border-rose-200 transition-colors"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>
    </article>
  );
}
