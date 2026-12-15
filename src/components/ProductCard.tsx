import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  Edit3,
  Image as ImageIcon,
  Loader2,
  Package,
  Trash2,
} from 'lucide-react';
import { useRef, useState } from 'react';
import { PLATFORMS } from '../constants/platforms';
import type { Product } from '../types';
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
    // Ignore pointer down on carousel arrow/dot buttons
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

  return (
    <article
      className={`group bg-white rounded-2xl border shadow-xs hover:shadow-md transition-all duration-200 overflow-hidden flex flex-col ${
        product.isPublished
          ? 'border-emerald-300 ring-1 ring-emerald-100 hover:border-emerald-400'
          : 'border-slate-200 hover:border-slate-300'
      }`}
    >
      {/* Interactive Carousel Preview */}
      <div
        onClick={handlePreviewClick}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishDrag}
        onPointerCancel={finishDrag}
        className={`relative aspect-[4/3] w-full bg-slate-50 overflow-hidden border-b border-slate-100 select-none touch-pan-y ${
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
                className="w-full h-full shrink-0 object-cover select-none pointer-events-none"
              />
            ))}
          </div>
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center text-slate-400 gap-2">
            <Package className="w-10 h-10 stroke-[1.5]" />
            <span className="text-xs font-medium">بدون صور</span>
          </div>
        )}

        {/* Image count / active index badge */}
        <div className="absolute top-3 left-3 pointer-events-none z-10">
          <span
            dir="ltr"
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-white/95 text-slate-800 shadow-xs tabular-nums"
          >
            <ImageIcon className="w-3.5 h-3.5 text-slate-500" />
            <span>{hasMultiple ? `${safeIndex + 1} / ${images.length}` : images.length}</span>
          </span>
        </div>

        {/* Published badge */}
        {product.isPublished && (
          <div className="absolute top-3 right-3 inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-600 text-white shadow-xs pointer-events-none z-10">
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
              className="absolute right-2.5 top-1/2 -translate-y-1/2 z-10 p-1.5 rounded-full bg-white/90 hover:bg-white text-slate-800 shadow-md opacity-90 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity"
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
              className="absolute left-2.5 top-1/2 -translate-y-1/2 z-10 p-1.5 rounded-full bg-white/90 hover:bg-white text-slate-800 shadow-md opacity-90 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            {/* Dots */}
            <div className="absolute bottom-2.5 inset-x-0 flex items-center justify-center gap-1.5 z-10">
              {images.map((img, idx) => (
                <button
                  key={img.id}
                  type="button"
                  aria-label={`عرض صورة ${idx + 1}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    setActiveIndex(idx);
                  }}
                  className={`h-2 rounded-full transition-all shadow-xs ${
                    idx === safeIndex
                      ? 'w-5 bg-slate-900 ring-1 ring-white/80'
                      : 'w-2 bg-white/85 hover:bg-white'
                  }`}
                />
              ))}
            </div>
          </>
        )}
      </div>

      {/* Card Body */}
      <div className="p-4 flex-1 flex flex-col gap-3 bg-white">
        <button
          type="button"
          onClick={() => onOpen(product)}
          className="text-right focus:outline-none"
        >
          <h3 className="font-bold text-slate-900 text-base leading-snug line-clamp-2 group-hover:text-indigo-700 transition-colors">
            {product.name}
          </h3>
        </button>

        {/* Platform readiness pills */}
        <div className="grid grid-cols-2 gap-2">
          {PLATFORMS.map((platform) => {
            const hasText = product.content[platform.key].trim().length > 0;
            return (
              <div
                key={platform.key}
                title={`${platform.label}: ${hasText ? 'جاهز للنسخ' : 'فارغ'}`}
                className={`flex flex-col items-center justify-center py-1.5 px-1 rounded-xl border text-[11px] font-semibold transition-colors ${
                  hasText
                    ? `${platform.badgeBg} ${platform.borderAccent} ${platform.badgeText}`
                    : 'bg-white border-slate-200 text-slate-400'
                }`}
              >
                <PlatformIcon platform={platform.key} className="w-3.5 h-3.5 mb-0.5" />
                <span className="truncate max-w-full">{hasText ? 'جاهز' : 'فارغ'}</span>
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
          className={`w-full py-2 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition-colors disabled:opacity-60 ${
            product.isPublished
              ? 'bg-emerald-50 border-emerald-300 text-emerald-800 hover:bg-emerald-100'
              : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-emerald-50 hover:border-emerald-300 hover:text-emerald-800'
          }`}
        >
          {toggling ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : product.isPublished ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          ) : (
            <Circle className="w-4 h-4 text-slate-400" />
          )}
          <span>{product.isPublished ? 'تم النشر بنجاح' : 'تعليم أنه تم النشر'}</span>
        </button>

        {/* Footer Actions */}
        <div className="mt-auto pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => onOpen(product)}
            className="flex-1 py-2.5 px-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-bold transition-colors text-center"
          >
            فتح الصور والمحتوى
          </button>

          <button
            type="button"
            onClick={() => onEdit(product)}
            title="تعديل المنتج"
            className="p-2.5 rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors"
          >
            <Edit3 className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => onDelete(product)}
            title="حذف المنتج"
            className="p-2.5 rounded-xl border border-slate-200 bg-white text-rose-600 hover:bg-rose-50 hover:border-rose-200 transition-colors"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>
    </article>
  );
}
