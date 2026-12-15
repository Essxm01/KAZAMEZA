import { CheckCircle2, Edit3, Image as ImageIcon, Package, Trash2 } from 'lucide-react';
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
  const cover = product.images[0]?.url;
  const publishedCount = PLATFORMS.filter((p) => product.published[p.key]).length;

  return (
    <article className="group bg-white rounded-2xl border border-slate-200 shadow-xs hover:shadow-md hover:border-slate-300 transition-all duration-200 overflow-hidden flex flex-col">
      {/* Clickable preview */}
      <button
        type="button"
        onClick={() => onOpen(product)}
        className="relative aspect-[4/3] w-full bg-slate-50 overflow-hidden text-right block focus:outline-none border-b border-slate-100"
      >
        {cover ? (
          <img
            src={cover}
            alt={product.name}
            className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center text-slate-400 gap-2">
            <Package className="w-10 h-10 stroke-[1.5]" />
            <span className="text-xs font-medium">بدون صور</span>
          </div>
        )}

        {/* Image count */}
        <div className="absolute top-3 left-3 pointer-events-none">
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-white/95 text-slate-800 shadow-xs tabular-nums">
            <ImageIcon className="w-3.5 h-3.5 text-slate-500" />
            {product.images.length}
          </span>
        </div>

        {/* Completed badge */}
        {publishedCount === PLATFORMS.length && (
          <div className="absolute bottom-3 right-3 inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-600 text-white shadow-xs">
            <CheckCircle2 className="w-3.5 h-3.5" />
            تم النشر على الكل
          </div>
        )}
      </button>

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
