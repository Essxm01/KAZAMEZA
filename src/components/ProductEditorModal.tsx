import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  CopyCheck,
  ExternalLink,
  Loader2,
  Save,
  Share2,
  Sparkles,
  Star,
  Store,
  Trash2,
  UploadCloud,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  computeIsPublished,
  EMPTY_CONTENT,
  PLATFORMS,
  PUBLISH_TARGETS,
} from '../constants/platforms';
import { deleteStorageImages, normalizeUrl, uploadProductImageFile } from '../services/storage';
import type {
  CloudSettings,
  PlatformKey,
  Product,
  ProductDraft,
  ProductImage,
  PublishTarget,
  StorageUsageStats,
  StoreProductData,
} from '../types';
import {
  formatArabicSchedule,
  getEgyptSchedulePresets,
  isScheduledInPast,
  normalizeScheduledAt,
} from '../utils/scheduleUtils';
import { createEmptyStoreData, normalizeStoreData } from '../utils/storeUtils';
import { PlatformIcon } from './PlatformIcon';
import { StorageUsageBar } from './StorageUsageBar';
import { StoreDataEditorSection } from './StoreDataEditorSection';

interface ProductEditorModalProps {
  initialProduct?: Product | null;
  initialNotice?: string | null;
  cloudSettings: CloudSettings;
  storageUsage: StorageUsageStats | null;
  onStorageChanged?: () => void;
  onClose: () => void;
  onSave: (draft: ProductDraft, existingId?: string) => Promise<void>;
}

export function ProductEditorModal({
  initialProduct,
  initialNotice,
  cloudSettings,
  storageUsage,
  onStorageChanged,
  onClose,
  onSave,
}: ProductEditorModalProps) {
  const [name, setName] = useState(initialProduct?.name ?? '');
  const [notes, setNotes] = useState(initialProduct?.notes ?? '');
  const [publishTarget, setPublishTarget] = useState<PublishTarget>(
    initialProduct?.publishTarget ?? 'social_store',
  );
  const [scheduledAt, setScheduledAt] = useState<string>(initialProduct?.scheduledAt ?? '');
  const [storeData, setStoreData] = useState<StoreProductData>(() =>
    initialProduct?.storeData ? { ...createEmptyStoreData(), ...initialProduct.storeData } : createEmptyStoreData(),
  );
  const [images, setImages] = useState<ProductImage[]>(initialProduct?.images ?? []);
  const [content, setContent] = useState(
    initialProduct?.content ? { ...initialProduct.content } : { ...EMPTY_CONTENT },
  );

  const schedulePresets = useMemo(() => getEgyptSchedulePresets(), []);
  const scheduleInPast = Boolean(scheduledAt && isScheduledInPast(scheduledAt));
  const formattedSchedule = formatArabicSchedule(scheduledAt || null);

  const [mobilePlatformTab, setMobilePlatformTab] = useState<PlatformKey>('instagram');
  const [uploadingImages, setUploadingImages] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const sessionUploadedPathsRef = useRef<Set<string>>(new Set());

  const handleCloseWithoutSaving = useCallback(() => {
    if (sessionUploadedPathsRef.current.size > 0) {
      const unsavedPaths = Array.from(sessionUploadedPathsRef.current);
      sessionUploadedPathsRef.current.clear();
      void deleteStorageImages(unsavedPaths, cloudSettings).finally(() => {
        onStorageChanged?.();
      });
    }
    onClose();
  }, [cloudSettings, onClose, onStorageChanged]);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving && !uploadingImages) handleCloseWithoutSaving();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [handleCloseWithoutSaving, saving, uploadingImages]);

  const handleFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const files = Array.from(fileList).filter((f) => f.type.startsWith('image/'));
    if (files.length === 0) {
      setError('من فضلك اختر ملفات صور صالحة (JPG, PNG, WebP).');
      return;
    }

    setUploadingImages(true);
    setError(null);
    try {
      const uploaded: ProductImage[] = [];
      for (const file of files) {
        const img = await uploadProductImageFile(file, cloudSettings);
        if (img.path) {
          sessionUploadedPathsRef.current.add(img.path);
        }
        uploaded.push(img);
      }
      setImages((prev) => [...prev, ...uploaded]);
      if (uploaded.some((img) => Boolean(img.path))) {
        onStorageChanged?.();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'حدث خطأ أثناء رفع الصور.');
    } finally {
      setUploadingImages(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const setAsCover = (index: number) => {
    if (index === 0) return;
    setImages((prev) => {
      const copy = [...prev];
      const [picked] = copy.splice(index, 1);
      return [picked, ...copy];
    });
  };

  const removeImage = (id: string) => {
    const target = images.find((img) => img.id === id);
    setImages((prev) => prev.filter((img) => img.id !== id));
    if (target?.path && sessionUploadedPathsRef.current.has(target.path)) {
      sessionUploadedPathsRef.current.delete(target.path);
      void deleteStorageImages([target.path], cloudSettings).finally(() => {
        onStorageChanged?.();
      });
    }
  };

  const fillEmptyPlatformsFrom = (sourceKey: PlatformKey) => {
    const sourceText = content[sourceKey];
    if (!sourceText.trim()) return;
    setContent((prev) => {
      const next = { ...prev };
      for (const p of PLATFORMS) {
        if (!next[p.key].trim()) {
          next[p.key] = sourceText;
        }
      }
      return next;
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('اسم المنتج مطلوب.');
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const socialPublished = initialProduct?.socialPublished ?? false;
      const storePublished = initialProduct?.storePublished ?? false;
      const normalizedSchedule = normalizeScheduledAt(scheduledAt);
      const nextMetaStatus = initialProduct?.metaStatus ?? (socialPublished ? 'scheduled' : 'draft');
      const initialImageIds = new Set((initialProduct?.images ?? []).map((img) => img.id));
      const addedNewImages = images.some((img) => !initialImageIds.has(img.id));
      const nextImagesArchived = addedNewImages ? false : Boolean(initialProduct?.imagesArchived);
      const cleanedStoreData =
        publishTarget === 'social_store'
          ? normalizeStoreData({
              ...storeData,
              variants: storeData.variants.filter((v) => v.size.trim().length > 0 || v.price > 0),
            })
          : initialProduct?.storeData;
      await onSave(
        {
          name: name.trim(),
          notes: notes.trim(),
          images,
          content,
          publishTarget,
          socialPublished,
          storePublished,
          isPublished: computeIsPublished(publishTarget, socialPublished, storePublished),
          scheduledAt: normalizedSchedule,
          metaStatus: nextMetaStatus,
          imagesArchived: nextImagesArchived,
          ...(cleanedStoreData ? { storeData: cleanedStoreData } : {}),
          ...(initialProduct?.metaRequestId ? { metaRequestId: initialProduct.metaRequestId } : {}),
          ...(initialProduct?.metaRequestedAt ? { metaRequestedAt: initialProduct.metaRequestedAt } : {}),
        },
        initialProduct?.id,
      );

      // Saved successfully: newly uploaded images are now committed,
      // and any previously saved images removed during editing can be deleted from storage.
      sessionUploadedPathsRef.current.clear();
      if (initialProduct?.images?.length) {
        const keptPaths = new Set(images.map((img) => img.path).filter((p): p is string => Boolean(p)));
        const removedInitialPaths = initialProduct.images
          .map((img) => img.path)
          .filter((p): p is string => typeof p === 'string' && p.length > 0 && !keptPaths.has(p));
        if (removedInitialPaths.length > 0) {
          void deleteStorageImages(removedInitialPaths, cloudSettings).finally(() => {
            onStorageChanged?.();
          });
        }
      }

      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر حفظ المنتج.');
    } finally {
      setSaving(false);
    }
  };

  const renderPlatformField = (platform: (typeof PLATFORMS)[number]) => {
    const value = content[platform.key];
    const rawLink = cloudSettings.platformLinks[platform.key]?.trim() || '';
    const pageUrl = rawLink ? normalizeUrl(rawLink) : '';

    return (
      <div
        key={platform.key}
        className={`bento-card rounded-[24px] overflow-hidden flex flex-col border ${platform.borderAccent}`}
      >
        <div className={`px-4 py-3 ${platform.softSurfaceClass} border-b border-slate-100 flex items-start justify-between gap-2`}>
          <div className="flex items-start gap-2.5 min-w-0">
            <span
              className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 shadow-2xs ${platform.iconBgClass}`}
            >
              <PlatformIcon platform={platform.key} className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <span className="font-extrabold text-sm text-slate-900 block">
                {platform.label}
              </span>
              <span className="text-[11px] text-slate-500 block">{platform.subtitle}</span>
              {pageUrl && (
                <a
                  href={pageUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] font-bold text-[#FF4D00] hover:underline mt-1"
                >
                  <ExternalLink className="w-3 h-3" />
                  <span dir="ltr" className="truncate max-w-[200px]">
                    {rawLink.replace(/^https?:\/\//i, '')}
                  </span>
                </a>
              )}
            </div>
          </div>

          {value.trim() && (
            <button
              type="button"
              onClick={() => fillEmptyPlatformsFrom(platform.key)}
              title="نسخ هذا النص للخانة الفارغة الأخرى"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-[11px] font-bold text-slate-700 transition-colors shrink-0"
            >
              <CopyCheck className="w-3.5 h-3.5" />
              <span>نسخ للفارغ</span>
            </button>
          )}
        </div>

        <div className="p-3.5 sm:p-4 space-y-2">
          <textarea
            dir="rtl"
            rows={7}
            value={value}
            onChange={(e) =>
              setContent((prev) => ({
                ...prev,
                [platform.key]: e.target.value,
              }))
            }
            placeholder={platform.placeholder}
            className="w-full rounded-2xl border border-slate-200 bg-[#F6F7F9] focus:bg-white px-3.5 py-3 text-base sm:text-sm text-slate-900 text-right leading-relaxed focus:outline-none focus:ring-2 focus:ring-[#FF4D00] custom-scrollbar transition-colors"
          />
          <div className="flex items-center justify-between text-[11px] text-slate-400 px-1">
            <span>بدون قيود على عدد الحروف</span>
            <span dir="ltr" className="tabular-nums font-semibold">
              {value.length.toLocaleString('ar-EG')} حرف
            </span>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={initialProduct ? `تعديل ${initialProduct.name}` : 'إضافة منتج جديد'}
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget && !saving && !uploadingImages) handleCloseWithoutSaving();
      }}
    >
      <form
        onSubmit={handleSubmit}
        className="bg-[#F3F4F6] w-full h-[96vh] sm:h-auto sm:max-w-5xl rounded-t-[28px] sm:rounded-[28px] shadow-2xl border-0 sm:border sm:border-black/5 overflow-hidden sm:my-auto sm:max-h-[94vh] flex flex-col"
      >
        {/* Modal Header */}
        <div className="px-4 sm:px-6 py-3 sm:py-4 border-b border-slate-200/70 flex items-center justify-between gap-3 bg-white/95 backdrop-blur-md sticky top-0 z-10">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              disabled={saving || uploadingImages}
              onClick={handleCloseWithoutSaving}
              aria-label="رجوع"
              className="sm:hidden p-2 -mr-1 rounded-2xl bg-[#F3F4F6] text-slate-800 shrink-0"
            >
              <ArrowRight className="w-5 h-5" />
            </button>
            <h2 className="text-base sm:text-xl font-extrabold text-slate-900 truncate">
              {initialProduct ? `تعديل: ${initialProduct.name}` : 'إضافة منتج جديد'}
            </h2>
          </div>

          <button
            type="button"
            disabled={saving || uploadingImages}
            onClick={handleCloseWithoutSaving}
            aria-label="إغلاق"
            className="hidden sm:inline-flex p-2 rounded-2xl bg-[#F3F4F6] hover:bg-slate-200 text-slate-700 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <div className="p-3.5 sm:p-6 overflow-y-auto custom-scrollbar space-y-4 sm:space-y-5 flex-1">
          {initialNotice && (
            <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-sm font-semibold flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <span>{initialNotice}</span>
            </div>
          )}

          {error && (
            <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-sm font-semibold">
              {error}
            </div>
          )}

          {/* Basic Info */}
          <div className="bento-card rounded-[24px] p-4 sm:p-5 grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs sm:text-sm font-extrabold text-slate-800 mb-1.5">
                اسم المنتج <span className="text-[#FF4D00]">*</span>
              </label>
              <input
                type="text"
                required
                dir="rtl"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="مثال: طقم حلل جرانيت..."
                className="w-full rounded-2xl border border-slate-200 bg-[#F6F7F9] focus:bg-white px-3.5 py-2.5 text-base sm:text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#FF4D00] transition-colors"
              />
            </div>

            <div>
              <label className="block text-xs sm:text-sm font-extrabold text-slate-800 mb-1.5">
                ملاحظة شخصية لنفسك (اختياري)
              </label>
              <input
                type="text"
                dir="rtl"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="أي تذكير قبل النشر (السعر، الألوان، المقاسات)..."
                className="w-full rounded-2xl border border-slate-200 bg-[#F6F7F9] focus:bg-white px-3.5 py-2.5 text-base sm:text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#FF4D00] transition-colors"
              />
            </div>

            {/* Publishing Destination Selector */}
            <div className="md:col-span-2 pt-1 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs sm:text-sm font-extrabold text-slate-800">
                  أين سيتم نشر هذا المنتج؟
                </label>
                <span className="text-[11px] font-semibold text-slate-500">
                  يساعدك في المتابعة والفلترة بدون لخبطة
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {PUBLISH_TARGETS.map((target) => {
                  const selected = publishTarget === target.key;
                  const Icon = target.key === 'social_store' ? Store : Share2;
                  return (
                    <button
                      key={target.key}
                      type="button"
                      onClick={() => setPublishTarget(target.key)}
                      className={`p-3 rounded-2xl border text-right transition-all flex items-start gap-2.5 ${
                        selected
                          ? `${target.cardBorderClass} ring-2 ring-offset-1 ring-black/5 shadow-2xs`
                          : 'border-slate-200 bg-[#F6F7F9] hover:bg-white text-slate-700'
                      }`}
                    >
                      <span
                        className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                          selected ? target.activeTabClass : 'bg-white text-slate-500 border border-slate-200/80'
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                      </span>
                      <span className="min-w-0">
                        <span className="block text-xs sm:text-sm font-extrabold leading-tight">
                          {target.label}
                        </span>
                        <span className="block text-[11px] opacity-75 mt-0.5 leading-snug">
                          {target.description}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Store Data Section (visible ONLY when publishTarget === 'social_store') */}
          {publishTarget === 'social_store' && (
            <StoreDataEditorSection value={storeData} onChange={setStoreData} />
          )}

          {/* Meta Scheduling Section (Egypt Time) */}
          <div className="bento-card rounded-[24px] p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="w-8 h-8 rounded-xl bg-orange-50 text-[#FF4D00] flex items-center justify-center shrink-0">
                  <CalendarClock className="w-4 h-4" />
                </span>
                <div>
                  <label
                    htmlFor="product-scheduled-at"
                    className="block text-xs sm:text-sm font-extrabold text-slate-900"
                  >
                    موعد النشر والجدولة على Meta (بتوقيت مصر)
                  </label>
                  <span className="block text-[11px] text-slate-500">
                    اختر الوقت المناسب أو اضغط على أحد أوقات الذروة المقترحة
                  </span>
                </div>
              </div>

              {scheduledAt && (
                <button
                  type="button"
                  onClick={() => setScheduledAt('')}
                  className="text-xs font-bold text-slate-500 hover:text-rose-600 transition-colors"
                >
                  مسح الموعد
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
              <div className="md:col-span-5">
                <input
                  id="product-scheduled-at"
                  type="datetime-local"
                  dir="ltr"
                  value={scheduledAt}
                  onChange={(e) => setScheduledAt(e.target.value)}
                  className={`w-full rounded-2xl border px-3.5 py-2.5 text-base sm:text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 transition-colors ${
                    scheduleInPast
                      ? 'border-amber-300 bg-amber-50/70 focus:bg-white focus:ring-amber-500'
                      : 'border-slate-200 bg-[#F6F7F9] focus:bg-white focus:ring-[#FF4D00]'
                  }`}
                />
              </div>

              <div className="md:col-span-7 flex flex-wrap gap-1.5">
                {schedulePresets.map((preset) => {
                  const isPicked = scheduledAt === preset.value;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => setScheduledAt(preset.value)}
                      className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border text-[11px] font-extrabold transition-all ${
                        isPicked
                          ? 'bg-[#FF4D00] border-[#FF4D00] text-white shadow-xs'
                          : 'bg-[#F6F7F9] hover:bg-orange-50 border-slate-200/80 hover:border-orange-200 text-slate-700 hover:text-[#FF4D00]'
                      }`}
                    >
                      <Sparkles className="w-3 h-3 shrink-0" />
                      <span>{preset.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {formattedSchedule && (
              <div
                className={`px-3 py-2 rounded-xl text-xs font-bold flex items-center justify-between gap-2 ${
                  scheduleInPast
                    ? 'bg-amber-50 border border-amber-200 text-amber-800'
                    : 'bg-emerald-50/80 border border-emerald-200/80 text-emerald-800'
                }`}
              >
                <span>
                  الموعد المختار: <strong>{formattedSchedule}</strong> (بتوقيت مصر)
                </span>
                {scheduleInPast && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-extrabold text-amber-700 shrink-0">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    <span>الموعد في الماضي</span>
                  </span>
                )}
              </div>
            )}
          </div>

          {/* Images Upload Section */}
          <div className="bento-card rounded-[24px] p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-sm font-extrabold text-slate-900">
                صور المنتج ({images.length})
              </label>
              <span className="text-xs font-semibold text-slate-500">
                أول صورة هي الغلاف • رفع بالجودة الأصلية ١٠٠٪
              </span>
            </div>

            <StorageUsageBar usage={storageUsage} />

            {images.length > 10 && (
              <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-bold flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                <span>
                  تنبيه لطيف: يحتوي المنتج على {images.length.toLocaleString('ar-EG')} صورة، وحد إنستجرام الأقصى هو ١٠ صور في المنشور الواحد.
                </span>
              </div>
            )}

            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragging(false);
                void handleFiles(e.dataTransfer.files);
              }}
              onClick={() => fileInputRef.current?.click()}
              className={`rounded-2xl border-2 border-dashed p-5 sm:p-6 text-center cursor-pointer transition-colors ${
                dragging
                  ? 'border-[#FF4D00] bg-orange-50/70'
                  : 'border-slate-300/90 hover:border-[#FF4D00]/60 bg-[#F6F7F9]'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                onChange={(e) => void handleFiles(e.target.files)}
              />
              {uploadingImages ? (
                <div className="flex flex-col items-center gap-2 text-[#FF4D00]">
                  <Loader2 className="w-7 h-7 animate-spin" />
                  <span className="text-sm font-bold">جاري رفع الصور...</span>
                </div>
              ) : (
                <div className="flex flex-col items-center gap-1.5 text-slate-600">
                  <div className="w-11 h-11 rounded-2xl bg-orange-50 text-[#FF4D00] flex items-center justify-center">
                    <UploadCloud className="w-6 h-6" />
                  </div>
                  <p className="text-sm font-extrabold text-slate-900 mt-1">
                    اضغط لاختيار صور المنتج من جهازك
                  </p>
                  <p className="text-xs text-slate-500">
                    أو اسحب الصور وأفلتها هنا — يمكنك تحديد أكثر من صورة
                  </p>
                </div>
              )}
            </div>

            {images.length > 0 && (
              <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2.5 sm:gap-3 pt-1">
                {images.map((img, idx) => (
                  <div
                    key={img.id}
                    className={`relative group rounded-2xl overflow-hidden border bg-[#F3F4F6] aspect-square ${
                      idx === 0
                        ? 'border-[#FF4D00] ring-2 ring-orange-200'
                        : 'border-slate-200'
                    }`}
                  >
                    <img src={img.url} alt={img.name} className="w-full h-full object-cover" />
                    {idx === 0 && (
                      <span className="absolute top-1.5 right-1.5 px-2 py-0.5 rounded-full bg-[#FF4D00] text-white text-[10px] font-bold">
                        الرئيسية
                      </span>
                    )}
                    <div className="absolute inset-x-1.5 bottom-1.5 flex items-center justify-between gap-1">
                      {idx !== 0 ? (
                        <button
                          type="button"
                          onClick={() => setAsCover(idx)}
                          title="تعيين كصورة رئيسية"
                          className="p-1.5 rounded-xl bg-white/95 hover:bg-white text-amber-600 shadow-xs"
                        >
                          <Star className="w-3.5 h-3.5" />
                        </button>
                      ) : (
                        <span />
                      )}
                      <button
                        type="button"
                        onClick={() => removeImage(img.id)}
                        title="حذف الصورة"
                        className="p-1.5 rounded-xl bg-rose-600/90 hover:bg-rose-700 text-white shadow-xs"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Platform Content Inputs */}
          <div className="space-y-3">
            <h3 className="text-sm font-extrabold text-slate-900 px-1">
              محتوى المنصات (جهّز النص لكل منصة)
            </h3>

            {/* Mobile Platform Tabs */}
            <div className="md:hidden space-y-3">
              <div className="grid grid-cols-2 gap-1.5 bento-card p-1.5 rounded-2xl">
                {PLATFORMS.map((platform) => {
                  const isActive = mobilePlatformTab === platform.key;
                  const hasText = content[platform.key].trim().length > 0;
                  return (
                    <button
                      key={platform.key}
                      type="button"
                      onClick={() => setMobilePlatformTab(platform.key)}
                      className={`relative flex items-center justify-center gap-1.5 py-2.5 px-2 rounded-xl text-xs font-extrabold transition-all ${
                        isActive
                          ? `${platform.topBarClass} text-white shadow-xs`
                          : 'text-slate-700'
                      }`}
                    >
                      <PlatformIcon platform={platform.key} className="w-4 h-4" />
                      <span className="truncate">{platform.label}</span>
                      {hasText && (
                        <span
                          className={`w-2 h-2 rounded-full ${
                            isActive ? 'bg-white' : 'bg-emerald-500'
                          }`}
                        />
                      )}
                    </button>
                  );
                })}
              </div>

              {PLATFORMS.filter((p) => p.key === mobilePlatformTab).map((platform) =>
                renderPlatformField(platform),
              )}
            </div>

            {/* Desktop 2-Column Grid */}
            <div className="hidden md:grid md:grid-cols-2 gap-4">
              {PLATFORMS.map((platform) => renderPlatformField(platform))}
            </div>
          </div>
        </div>

        {/* Sticky Footer */}
        <div className="px-4 sm:px-6 py-3.5 sm:py-4 border-t border-slate-200/70 bg-white/95 backdrop-blur-md flex items-center justify-end gap-2.5 sticky bottom-0 z-10">
          <button
            type="button"
            disabled={saving || uploadingImages}
            onClick={handleCloseWithoutSaving}
            className="flex-1 sm:flex-none px-4 py-3 sm:py-2.5 rounded-2xl bg-[#F3F4F6] hover:bg-slate-200 text-slate-700 text-sm font-bold transition-colors"
          >
            إلغاء
          </button>

          <button
            type="submit"
            disabled={saving || uploadingImages}
            className="flex-[2] sm:flex-none inline-flex items-center justify-center gap-2 px-6 py-3 sm:py-2.5 rounded-2xl bg-gradient-to-l from-[#FF5500] to-[#F43F00] hover:from-[#EB4E00] hover:to-[#DC3800] disabled:opacity-60 text-white text-sm font-extrabold shadow-[0_8px_20px_-6px_rgba(255,77,0,0.45)] transition-all"
          >
            {saving ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>جاري الحفظ...</span>
              </>
            ) : (
              <>
                <Save className="w-4 h-4" />
                <span>{initialProduct ? 'حفظ التعديلات' : 'حفظ المنتج'}</span>
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
