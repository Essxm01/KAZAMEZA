import {
  Archive,
  CalendarClock,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Edit3,
  ExternalLink,
  Eye,
  Film,
  Image as ImageIcon,
  Loader2,
  MoreHorizontal,
  Package,
  Play,
  RefreshCw,
  Send,
  Share2,
  Store,
  Trash2,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { Product, PublishTarget } from '../types';
import { formatBytesShort, isJpegMedia, isVideoMedia } from '../utils/imageUtils';
import {
  formatArabicSchedule,
  getFacebookPostUrl,
  getSocialLifecycleState,
  isScheduledInPast,
} from '../utils/scheduleUtils';
import { getStoreReadinessInfo, getStoreSummaryDisplay } from '../utils/storeUtils';
import type { EditorTab } from './ProductEditorModal';

export interface PublishStatePatch {
  publishTarget: PublishTarget;
  socialPublished: boolean;
  storePublished: boolean;
}

interface ProductCardProps {
  product: Product;
  cloudMode: boolean;
  now?: Date;
  onOpen: (product: Product) => void;
  onEdit: (product: Product, initialTab?: EditorTab) => void;
  onDelete: (product: Product) => void;
  onUpdatePublishState: (product: Product, nextState: PublishStatePatch) => Promise<void>;
  onRequestMetaPublish: (product: Product) => Promise<void>;
  onCancelMetaPublish: (product: Product) => Promise<void>;
  onArchiveImages: (product: Product) => Promise<void>;
  onDeleteCloudVideos: (product: Product) => Promise<void>;
  onConvertToJpeg: (product: Product) => Promise<void>;
}

export function ProductCard({
  product,
  cloudMode,
  now,
  onOpen,
  onEdit,
  onDelete,
  onUpdatePublishState,
  onRequestMetaPublish,
  onCancelMetaPublish,
  onArchiveImages,
  onDeleteCloudVideos,
  onConvertToJpeg,
}: ProductCardProps) {
  const images = product.images;
  const hasMultiple = images.length > 1;
  const [activeIndex, setActiveIndex] = useState(0);
  const [dragOffset, setDragOffset] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [busyAction, setBusyAction] = useState<'meta' | 'state' | 'archive' | 'video' | 'jpeg' | null>(null);

  const pointerStartXRef = useRef<number | null>(null);
  const didSwipeRef = useRef(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const safeIndex = images.length > 0 ? Math.min(activeIndex, images.length - 1) : 0;
  const isReschedulePending = Boolean(
    product.socialPublished &&
      (product.metaStatus === 'ready' || product.metaStatus === 'awaiting_approval'),
  );
  const effectiveMetaStatus =
    product.socialPublished && !isReschedulePending ? 'scheduled' : product.metaStatus;
  const socialState = isReschedulePending
    ? 'meta_pending'
    : getSocialLifecycleState(product, now);
  const fbPostUrl = getFacebookPostUrl(product.fbPostId);
  const formattedSchedule = formatArabicSchedule(product.scheduledAt);
  const scheduleInPast =
    effectiveMetaStatus === 'draft' &&
    Boolean(product.scheduledAt && isScheduledInPast(product.scheduledAt, now));
  const hasCloudImages = product.images.some((img) => Boolean(img.path) && !isVideoMedia(img));
  const hasNonJpegCloudImages = product.images.some(
    (img) => Boolean(img.path) && !isVideoMedia(img) && !isJpegMedia(img),
  );
  const hasCloudVideos = product.images.some((img) => Boolean(img.path) && isVideoMedia(img));
  const videoCount = product.images.filter((img) => isVideoMedia(img)).length;
  const canConvertToWebp =
    cloudMode && socialState === 'published_live' && !product.imagesArchived && hasCloudImages;
  const canConvertToJpeg =
    cloudMode && socialState !== 'published_live' && hasNonJpegCloudImages;
  const canDeleteCloudVideos =
    cloudMode && socialState === 'published_live' && hasCloudVideos;
  const storeSummary =
    product.publishTarget === 'social_store' ? getStoreSummaryDisplay(product.storeData) : null;
  const storeReadiness =
    product.publishTarget === 'social_store' ? getStoreReadinessInfo(product) : null;

  useEffect(() => {
    if (!menuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleKey);
    };
  }, [menuOpen]);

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
    if (Math.abs(delta) > 8) didSwipeRef.current = true;
    setDragOffset(delta);
  };

  const finishDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging || pointerStartXRef.current === null) return;
    const delta = e.clientX - pointerStartXRef.current;
    if (Math.abs(delta) > 36) {
      if (delta < 0) goNext();
      else goPrev();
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

  const runStateUpdate = async (patch: PublishStatePatch) => {
    if (busyAction) return;
    setMenuOpen(false);
    setBusyAction('state');
    try {
      await onUpdatePublishState(product, patch);
    } finally {
      setBusyAction(null);
    }
  };

  const runMetaAction = async (action: 'request' | 'cancel') => {
    if (busyAction) return;
    setBusyAction('meta');
    try {
      if (action === 'request') {
        await onRequestMetaPublish(product);
      } else {
        await onCancelMetaPublish(product);
      }
    } finally {
      setBusyAction(null);
    }
  };

  const runArchive = async () => {
    if (busyAction) return;
    setMenuOpen(false);
    setBusyAction('archive');
    try {
      await onArchiveImages(product);
    } finally {
      setBusyAction(null);
    }
  };

  const runDeleteCloudVideos = async () => {
    if (busyAction) return;
    setMenuOpen(false);
    setBusyAction('video');
    try {
      await onDeleteCloudVideos(product);
    } finally {
      setBusyAction(null);
    }
  };

  const runConvertToJpeg = async () => {
    if (busyAction) return;
    setMenuOpen(false);
    setBusyAction('jpeg');
    try {
      await onConvertToJpeg(product);
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <article className="group bg-white rounded-2xl border border-stone-200/80 shadow-[0_1px_2px_rgba(24,24,27,0.035)] hover:shadow-[0_8px_24px_-12px_rgba(24,24,27,0.12)] hover:border-stone-300/80 transition-all duration-200 flex flex-col">
      {/* 1. Clean Product Image */}
      <div className="p-2.5 pb-0">
        <div
          onClick={handlePreviewClick}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={finishDrag}
          onPointerCancel={finishDrag}
          className={`relative aspect-[16/10] w-full rounded-xl bg-stone-100 overflow-hidden select-none touch-pan-y ${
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
              {images.map((img, idx) =>
                isVideoMedia(img) ? (
                  <div
                    key={img.id}
                    className="w-full h-full shrink-0 bg-zinc-900 text-white flex flex-col items-center justify-center gap-2 select-none"
                  >
                    <span className="w-11 h-11 rounded-full bg-white/15 backdrop-blur-md flex items-center justify-center border border-white/20">
                      <Play className="w-5 h-5 fill-white" />
                    </span>
                    <div className="text-center px-4">
                      <span className="block text-xs font-bold">فيديو المنتج — اضغط للمشاهدة</span>
                      {img.sizeBytes ? (
                        <span dir="ltr" className="text-[11px] text-stone-300 font-mono">
                          {formatBytesShort(img.sizeBytes)}
                        </span>
                      ) : null}
                    </div>
                  </div>
                ) : (
                  <img
                    key={img.id}
                    src={img.url}
                    alt={`${product.name} - ${idx + 1}`}
                    draggable={false}
                    className="w-full h-full shrink-0 object-cover select-none pointer-events-none"
                  />
                ),
              )}
            </div>
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center text-stone-400 gap-1.5">
              <Package className="w-8 h-8 stroke-[1.5]" />
              <span className="text-xs font-semibold">بدون صور</span>
            </div>
          )}

          {/* Top-left: quiet media counter */}
          <div className="absolute top-2.5 left-2.5 pointer-events-none z-10 flex items-center gap-1">
            <span
              dir="ltr"
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-zinc-950/60 backdrop-blur-md text-white tabular-nums"
            >
              <ImageIcon className="w-3 h-3 opacity-85" />
              <span>{hasMultiple ? `${safeIndex + 1}/${images.length}` : images.length}</span>
            </span>
            {videoCount > 0 && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-bold bg-[#EA580C]/90 backdrop-blur-md text-white">
                <Film className="w-3 h-3" />
                <span>{videoCount > 1 ? `${videoCount} فيديو` : 'فيديو'}</span>
              </span>
            )}
          </div>

          {/* Top-right: clear lifecycle status badge */}
          <div className="absolute top-2.5 right-2.5 pointer-events-none z-10">
            {product.isPublished ? (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-600/95 text-white backdrop-blur-md shadow-2xs">
                <CheckCircle2 className="w-3 h-3" />
                <span>مكتمل</span>
              </span>
            ) : socialState === 'published_live' ? (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50/95 text-emerald-800 border border-emerald-300/90 backdrop-blur-md shadow-2xs">
                <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                <span>
                  تم النشر سوشيال
                  {product.publishTarget === 'social_store' && !product.storePublished
                    ? ' • باقي المتجر'
                    : ''}
                </span>
              </span>
            ) : socialState === 'scheduled_future' ? (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-sky-50/95 text-sky-800 border border-sky-200/90 backdrop-blur-md shadow-2xs">
                <Clock className="w-3 h-3 text-sky-600" />
                <span>مجدول سوشيال</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-white/92 text-zinc-800 border border-stone-200/80 backdrop-blur-md shadow-2xs">
                {product.publishTarget === 'social_store' ? (
                  <>
                    <Store className="w-3 h-3 text-stone-500" />
                    <span>لم يُنشر • سوشيال + المتجر</span>
                  </>
                ) : (
                  <>
                    <Share2 className="w-3 h-3 text-stone-500" />
                    <span>لم يُنشر • سوشيال فقط</span>
                  </>
                )}
              </span>
            )}
          </div>

          {/* Subtle Arrows on hover */}
          {hasMultiple && (
            <>
              <button
                type="button"
                aria-label="الصورة السابقة"
                onClick={(e) => {
                  e.stopPropagation();
                  goPrev();
                }}
                className="absolute right-2 top-1/2 -translate-y-1/2 z-10 p-1.5 rounded-full bg-white/90 hover:bg-white text-zinc-800 shadow-sm opacity-80 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity"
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
                className="absolute left-2 top-1/2 -translate-y-1/2 z-10 p-1.5 rounded-full bg-white/90 hover:bg-white text-zinc-800 shadow-sm opacity-80 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
            </>
          )}
        </div>
      </div>

      {/* Card Body */}
      <div className="p-4 flex-1 flex flex-col gap-3">
        {/* 2. Title + Clean ••• Dropdown Menu */}
        <div className="flex items-start justify-between gap-2">
          <button
            type="button"
            onClick={() => onOpen(product)}
            className="text-right focus:outline-none flex-1 min-w-0"
          >
            <h3 className="font-extrabold text-zinc-900 text-[15px] leading-snug line-clamp-2 group-hover:text-[#EA580C] transition-colors">
              {product.name}
            </h3>
          </button>

          <div ref={menuRef} className="relative shrink-0">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setMenuOpen((prev) => !prev);
              }}
              aria-label="خيارات المنتج"
              aria-expanded={menuOpen}
              className="p-1.5 rounded-lg text-stone-400 hover:text-zinc-900 hover:bg-stone-100 transition-colors"
            >
              {busyAction === 'state' ||
              busyAction === 'archive' ||
              busyAction === 'video' ||
              busyAction === 'jpeg' ? (
                <Loader2 className="w-4 h-4 animate-spin text-stone-500" />
              ) : (
                <MoreHorizontal className="w-4 h-4" />
              )}
            </button>

            {menuOpen && (
              <div
                onClick={(e) => e.stopPropagation()}
                className="absolute left-0 top-full mt-1.5 w-56 rounded-2xl bg-white border border-stone-200/90 shadow-xl py-1.5 z-30 text-xs font-semibold text-zinc-800"
              >
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onEdit(product, 'basics');
                  }}
                  className="w-full px-3.5 py-2 hover:bg-stone-50 flex items-center gap-2.5 text-right"
                >
                  <Edit3 className="w-3.5 h-3.5 text-stone-400" />
                  <span>تعديل المنتج</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onOpen(product);
                  }}
                  className="w-full px-3.5 py-2 hover:bg-stone-50 flex items-center gap-2.5 text-right"
                >
                  <Eye className="w-3.5 h-3.5 text-stone-400" />
                  <span>معاينة ونسخ النص</span>
                </button>

                <div className="my-1 border-t border-stone-100" />

                <button
                  type="button"
                  onClick={() =>
                    void runStateUpdate({
                      publishTarget:
                        product.publishTarget === 'social_store' ? 'social' : 'social_store',
                      socialPublished: product.socialPublished,
                      storePublished: product.storePublished,
                    })
                  }
                  className="w-full px-3.5 py-2 hover:bg-stone-50 flex items-center gap-2.5 text-right"
                >
                  {product.publishTarget === 'social_store' ? (
                    <>
                      <Share2 className="w-3.5 h-3.5 text-stone-400" />
                      <span>التبديل إلى «سوشيال فقط»</span>
                    </>
                  ) : (
                    <>
                      <Store className="w-3.5 h-3.5 text-stone-400" />
                      <span>التبديل إلى «سوشيال + المتجر»</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() =>
                    void runStateUpdate({
                      publishTarget: product.publishTarget,
                      socialPublished: !product.socialPublished,
                      storePublished: product.storePublished,
                    })
                  }
                  className="w-full px-3.5 py-2 hover:bg-stone-50 flex items-center justify-between gap-2 text-right"
                >
                  <span className="inline-flex items-center gap-2.5">
                    <CheckCircle2
                      className={`w-3.5 h-3.5 ${
                        product.socialPublished ? 'text-emerald-600' : 'text-stone-400'
                      }`}
                    />
                    <span>
                      {product.socialPublished ? 'إلغاء نشر السوشيال' : 'تعليم السوشيال كمنشور'}
                    </span>
                  </span>
                  {product.socialPublished && <Check className="w-3.5 h-3.5 text-emerald-600" />}
                </button>

                {product.publishTarget === 'social_store' && (
                  <button
                    type="button"
                    onClick={() =>
                      void runStateUpdate({
                        publishTarget: product.publishTarget,
                        socialPublished: product.socialPublished,
                        storePublished: !product.storePublished,
                      })
                    }
                    className="w-full px-3.5 py-2 hover:bg-stone-50 flex items-center justify-between gap-2 text-right"
                  >
                    <span className="inline-flex items-center gap-2.5">
                      <Store
                        className={`w-3.5 h-3.5 ${
                          product.storePublished ? 'text-emerald-600' : 'text-stone-400'
                        }`}
                      />
                      <span>
                        {product.storePublished ? 'إلغاء نشر المتجر' : 'تعليم المتجر كمنشور'}
                      </span>
                    </span>
                    {product.storePublished && <Check className="w-3.5 h-3.5 text-emerald-600" />}
                  </button>
                )}

                {canConvertToJpeg && (
                  <button
                    type="button"
                    onClick={() => void runConvertToJpeg()}
                    title="يحوّل الصور إلى JPEG عالية الجودة لتوافق النشر التلقائي على إنستجرام"
                    className="w-full px-3.5 py-2 hover:bg-amber-50/70 flex items-center gap-2.5 text-right text-amber-800"
                  >
                    <ImageIcon className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                    <span>تحويل الصور لـ JPEG (لإنستجرام)</span>
                  </button>
                )}

                {canConvertToWebp && (
                  <button
                    type="button"
                    onClick={() => void runArchive()}
                    title="يحوّل الصور إلى WebP خفيف وعالي الجودة لتوفير مساحة Supabase وتجهيزها للمتجر"
                    className="w-full px-3.5 py-2 hover:bg-stone-50 flex items-center gap-2.5 text-right text-stone-700"
                  >
                    <Archive className="w-3.5 h-3.5 text-stone-400 shrink-0" />
                    <span>تحويل الصور لـ WebP (للمتجر)</span>
                  </button>
                )}

                {canDeleteCloudVideos && (
                  <button
                    type="button"
                    onClick={() => void runDeleteCloudVideos()}
                    title="يحذف الفيديو من مساحة Supabase فقط وتبقى النسخة الأصلية محفوظة على جهازك"
                    className="w-full px-3.5 py-2 hover:bg-amber-50/70 flex items-center gap-2.5 text-right text-amber-800"
                  >
                    <Film className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                    <span>حذف الفيديو من السحابة</span>
                  </button>
                )}

                <div className="my-1 border-t border-stone-100" />

                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onDelete(product);
                  }}
                  className="w-full px-3.5 py-2 hover:bg-rose-50 text-rose-600 flex items-center gap-2.5 text-right"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>حذف المنتج</span>
                </button>
              </div>
            )}
          </div>
        </div>

        {/* 3. Two Clean Visually-Separated Status Rows */}
        <div className="rounded-xl bg-stone-50/80 border border-stone-200/60 divide-y divide-stone-200/60 text-xs">
          {/* Social Row */}
          <div className="px-3 py-2 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              {socialState === 'published_live' ? (
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-emerald-600" />
              ) : (
                <CalendarClock
                  className={`w-3.5 h-3.5 shrink-0 ${
                    socialState === 'scheduled_future'
                      ? 'text-sky-600'
                      : scheduleInPast
                        ? 'text-amber-600'
                        : 'text-stone-400'
                  }`}
                />
              )}
              <span className="text-stone-500 font-semibold shrink-0">السوشيال:</span>
              {formattedSchedule ? (
                <button
                  type="button"
                  onClick={() => onEdit(product, 'social')}
                  className={`truncate font-bold hover:underline text-right ${
                    socialState === 'published_live'
                      ? 'text-emerald-800'
                      : socialState === 'scheduled_future'
                        ? 'text-sky-800'
                        : scheduleInPast
                          ? 'text-amber-700'
                          : 'text-zinc-800'
                  }`}
                >
                  {socialState === 'published_live'
                    ? `نُشر • ${formattedSchedule}`
                    : socialState === 'scheduled_future'
                      ? `مجدول • ${formattedSchedule}`
                      : formattedSchedule}
                </button>
              ) : socialState === 'published_live' ? (
                <span className="font-bold text-emerald-700 truncate">تم النشر على السوشيال</span>
              ) : (
                <button
                  type="button"
                  onClick={() => onEdit(product, 'social')}
                  className="font-bold text-[#EA580C] hover:underline truncate"
                >
                  تحديد الموعد
                </button>
              )}
            </div>

            {socialState === 'published_live' ? (
              <span
                title="تم النشر بالفعل على السوشيال ميديا"
                className="px-1.5 py-0.5 rounded-md bg-emerald-100 text-emerald-800 text-[10px] font-extrabold shrink-0"
              >
                منشور
              </span>
            ) : socialState === 'scheduled_future' ? (
              <span
                title="مجدول للنشر التلقائي على Meta"
                className="px-1.5 py-0.5 rounded-md bg-sky-100 text-sky-800 text-[10px] font-extrabold shrink-0"
              >
                مجدول
              </span>
            ) : scheduleInPast ? (
              <span className="text-[10px] font-bold text-amber-700 shrink-0">فات الموعد</span>
            ) : null}
          </div>

          {/* Store Row (ONLY for social_store products) */}
          {storeSummary && (
            <div className="px-3 py-2 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Store className="w-3.5 h-3.5 text-stone-400 shrink-0" />
                <span className="text-stone-500 font-semibold shrink-0">المتجر:</span>
                {storeSummary.isComplete ? (
                  <button
                    type="button"
                    onClick={() => onEdit(product, 'store')}
                    className="flex items-center gap-1.5 min-w-0 hover:underline text-right"
                  >
                    <span dir="ltr" className="font-extrabold text-zinc-900 font-mono shrink-0">
                      {storeSummary.finalPriceText}
                    </span>
                    {storeSummary.discountBadge && (
                      <span
                        dir="ltr"
                        className="px-1.5 py-0.2 rounded bg-emerald-100 text-emerald-800 text-[10px] font-bold shrink-0"
                      >
                        {storeSummary.discountBadge}
                      </span>
                    )}
                    <span className="text-stone-500 truncate">
                      • {storeSummary.categoryLabels[0]}
                    </span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onEdit(product, 'store')}
                    className="font-semibold text-stone-600 hover:text-zinc-900 hover:underline truncate"
                  >
                    تجهيز المتجر لاحقاً
                  </button>
                )}
              </div>

              {product.storePublished ? (
                <span
                  title="تمت الإضافة على المتجر"
                  className="w-5 h-5 rounded-full bg-emerald-100 text-emerald-700 inline-flex items-center justify-center shrink-0"
                >
                  <Check className="w-3 h-3 stroke-[3]" />
                </span>
              ) : storeReadiness?.status === 'ready' ? (
                <span
                  title="القسم والسعر وصور WebP جاهزة للرفع للمتجر"
                  className="px-1.5 py-0.5 rounded-md bg-emerald-100 text-emerald-800 text-[10px] font-extrabold shrink-0"
                >
                  جاهز للمتجر
                </span>
              ) : storeReadiness && storeReadiness.missingItems.length > 0 ? (
                <span
                  title={`المتبقي للرفع للمتجر: ${storeReadiness.missingItems.join('، ')}`}
                  className="px-1.5 py-0.5 rounded-md bg-stone-200/80 text-stone-600 text-[10px] font-bold shrink-0"
                >
                  ناقص: {storeReadiness.missingItems.slice(0, 2).join('، ')}
                  {storeReadiness.missingItems.length > 2 ? '…' : ''}
                </span>
              ) : null}
            </div>
          )}
        </div>

        {/* Quiet WebP optimized note */}
        {product.imagesArchived && (
          <div className="inline-flex items-center gap-1 text-[11px] font-medium text-stone-400 px-0.5">
            <Archive className="w-3 h-3" />
            <span>صور WebP خفيفة وجاهزة للمتجر</span>
          </div>
        )}

        {/* 4. Single Clean Bottom Action Row */}
        <div className="mt-auto pt-2 border-t border-stone-100 flex items-center gap-2">
          <div className="flex-1 min-w-0">
            {socialState === 'published_live' ? (
              <div className="w-full py-1.5 px-2.5 rounded-xl bg-emerald-50 border border-emerald-200/90 text-emerald-800 text-xs font-extrabold flex items-center justify-between gap-1.5">
                <span className="inline-flex items-center gap-1.5 min-w-0">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <span className="truncate">تم النشر على السوشيال</span>
                </span>
                {fbPostUrl && (
                  <a
                    href={fbPostUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(e) => e.stopPropagation()}
                    title="فتح البوست المنشور على فيسبوك"
                    className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-white/90 hover:bg-white border border-emerald-200 text-[10.5px] font-extrabold text-emerald-700 shrink-0"
                  >
                    <span>فتح</span>
                    <ExternalLink className="w-2.5 h-2.5" />
                  </a>
                )}
              </div>
            ) : socialState === 'scheduled_future' ? (
              <div className="w-full py-1.5 px-2.5 rounded-xl bg-sky-50 border border-sky-200/90 text-sky-800 text-xs font-extrabold flex items-center justify-between gap-1.5">
                <span className="inline-flex items-center gap-1.5 min-w-0">
                  <Clock className="w-3.5 h-3.5 text-sky-600 shrink-0" />
                  <span className="truncate">مجدول على Meta</span>
                </span>
                {fbPostUrl && (
                  <a
                    href={fbPostUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(e) => e.stopPropagation()}
                    title="عرض البوست المجدول على فيسبوك"
                    className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-white/90 hover:bg-white border border-sky-200 text-[10.5px] font-extrabold text-sky-700 shrink-0"
                  >
                    <span>عرض</span>
                    <ExternalLink className="w-2.5 h-2.5" />
                  </a>
                )}
              </div>
            ) : effectiveMetaStatus === 'ready' ? (
              <div className="w-full py-1.5 px-2.5 rounded-xl bg-stone-100 border border-stone-200 text-zinc-800 text-xs font-bold flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 min-w-0">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-stone-500 shrink-0" />
                  <span className="truncate">
                    {isReschedulePending ? 'جاري تحديث الموعد على Meta...' : 'جاري الجدولة على Meta...'}
                  </span>
                </span>
                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={() => void runMetaAction('cancel')}
                  className="text-[11px] font-bold text-stone-500 hover:text-rose-600 shrink-0"
                >
                  إلغاء
                </button>
              </div>
            ) : effectiveMetaStatus === 'awaiting_approval' ? (
              <div className="w-full py-1.5 px-2.5 rounded-xl bg-amber-50 border border-amber-200/90 text-amber-900 text-xs font-bold flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 min-w-0">
                  <Clock className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                  <span className="truncate">بانتظار موافقتك</span>
                </span>
                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={() => void runMetaAction('request')}
                  className="inline-flex items-center gap-1 text-[11px] font-extrabold text-[#EA580C] hover:underline shrink-0"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>إعادة إرسال</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                disabled={busyAction !== null}
                onClick={() => void runMetaAction('request')}
                className="w-full py-2 px-3 rounded-xl bg-[#EA580C] hover:bg-[#C2410C] active:scale-[0.99] text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition-all disabled:opacity-60"
              >
                {busyAction === 'meta' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Send className="w-3.5 h-3.5" />
                )}
                <span>جاهز للسوشيال</span>
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => onEdit(product, 'basics')}
            className="shrink-0 py-2 px-3.5 rounded-xl border border-stone-200 bg-white hover:bg-stone-50 text-stone-700 hover:text-zinc-900 text-xs font-bold transition-colors"
          >
            تعديل
          </button>
        </div>
      </div>
    </article>
  );
}
