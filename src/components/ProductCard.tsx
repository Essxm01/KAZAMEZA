import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Edit3,
  Image as ImageIcon,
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
}

export function ProductCard({ product, onOpen, onEdit, onDelete }: ProductCardProps) {
  const images = product.images;
  const hasMultiple = images.length > 1;
  const [activeIndex, setActiveIndex] = useState(0);
  const [dragOffset, setDragOffset] = useState(0);
  const [isDragging, setIsDragging] = useState(false);

  const pointerStartXRef = useRef<number | null>(null);
  const didSwipeRef = useRef(false);

  const safeIndex = images.length > 0 ? Math.min(activeIndex, images.length - 1) : 0;
  const publishedCount = PLATFORMS.filter((p) => product.published[p.key]).length;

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

  return (
    <article className="group bg-white rounded-2xl border border-slate-200 shadow-xs hover:shadow-md hover:border-slate-300 transition-all duration-200 overflow-hidden flex flex-col">
      {/* Interactive Carousel Preview */}
      <div
        role="button"
        tabIndex={0}
        aria-label={`معاينة ${product.name}`}
        onClick={handlePreviewClick}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onOpen(product);
          }
        }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishDrag}
        onPointerCancel={finishDrag}
        className={`relative aspect-[4/3] w-full bg-slate-50 overflow-hidden border-b border-slate-100 select-none touch-pan-y focus:outline-none ${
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
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-white/95 text-slate-800 shadow-xs tabular-nums">
            <ImageIcon className="w-3.5 h-3.5 text-slate-500" />
            {hasMultiple ? `${safeIndex + 1} / ${images.length}` : images.length}
          </span>
        </div>

        {/* Completed badge */}
        {publishedCount === PLATFORMS.length && (
          <div className="absolute top-3 right-3 inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-600 text-white shadow-xs pointer-events-none z-10">
            <CheckCircle2 className="w-3.5 h-3.5" />
            تم النشر على الكل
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

        {/* Platform readiness & publish pills */}
        <div className="grid grid-cols-4 gap-1.5">
          {PLATFORMS.map((platform) => {
            const hasText = product.content[platform.key].trim().length > 0;
            const isPub = product.published[platform.key];
            return (
              <div
                key={platform.key}
                title={`${platform.label}: ${isPub ? 'تم النشر' : hasText ? 'جاهز للنسخ' : 'فارغ'}`}
                className={`flex flex-col items-center justify-center py-1.5 px-1 rounded-xl border text-[11px] font-semibold transition-colors ${
                  isPub
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                    : hasText
                      ? `${platform.badgeBg} ${platform.borderAccent} ${platform.badgeText}`
                      : 'bg-white border-slate-200 text-slate-400'
                }`}
              >
                <PlatformIcon platform={platform.key} className="w-3.5 h-3.5 mb-0.5" />
                <span className="truncate max-w-full">{isPub ? 'نُشر ✓' : hasText ? 'جاهز' : 'فارغ'}</span>
              </div>
            );
          })}
        </div>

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
