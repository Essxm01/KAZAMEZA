import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CalendarClock,
  Check,
  Film,
  Loader2,
  Play,
  Save,
  Share2,
  Star,
  Store,
  Trash2,
  UploadCloud,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { computeIsPublished, EMPTY_CONTENT, PUBLISH_TARGETS } from '../constants/platforms';
import { deleteStorageImages, generateMetaRequestId, uploadProductImageFile } from '../services/storage';
import type {
  CloudSettings,
  Product,
  ProductDraft,
  ProductImage,
  PublishTarget,
  StorageUsageStats,
  StoreProductData,
} from '../types';
import {
  ensureJpegForInstagram,
  formatBytesShort,
  inspectImageAspectRatio,
  isJpegMedia,
  isVideoFile,
  isVideoMedia,
  MAX_VIDEO_UPLOAD_MB,
  WARN_VIDEO_UPLOAD_MB,
} from '../utils/imageUtils';
import {
  findNextAvailableMetaSlot,
  formatArabicSchedule,
  getEgyptScheduleDays,
  INSTAGRAM_MAX_ASPECT_RATIO,
  INSTAGRAM_MAX_CAPTION_LENGTH,
  INSTAGRAM_MIN_ASPECT_RATIO,
  isScheduledInPast,
  normalizeScheduledAt,
} from '../utils/scheduleUtils';
import { createEmptyStoreData, getStoreSummaryDisplay, normalizeStoreData } from '../utils/storeUtils';
import { analyzeProductForStore, applySmartSuggestionToStoreData } from '../utils/storeSmartSuggest';
import { StorageUsageBar } from './StorageUsageBar';
import { StoreDataEditorSection } from './StoreDataEditorSection';

export type EditorTab = 'basics' | 'social' | 'store';

interface ProductEditorModalProps {
  initialProduct?: Product | null;
  initialTab?: EditorTab;
  initialNotice?: string | null;
  existingProducts?: Product[];
  cloudSettings: CloudSettings;
  storageUsage: StorageUsageStats | null;
  onStorageChanged?: () => void;
  onClose: () => void;
  onSave: (draft: ProductDraft, existingId?: string) => Promise<void>;
}

export function ProductEditorModal({
  initialProduct,
  initialTab = 'basics',
  initialNotice,
  existingProducts = [],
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
  const initialStoreBundle = useMemo(() => {
    const base = initialProduct?.storeData
      ? { ...createEmptyStoreData(), ...initialProduct.storeData }
      : createEmptyStoreData();
    const startsOnStore =
      initialTab === 'store' && (initialProduct?.publishTarget ?? 'social_store') === 'social_store';
    const isEmpty =
      base.categoryHandles.length === 0 &&
      base.colors.length === 0 &&
      !base.materials?.trim() &&
      !base.sku?.trim();
    if (startsOnStore && isEmpty) {
      const cap = initialProduct?.content?.facebook || initialProduct?.content?.instagram || '';
      const sug = analyzeProductForStore(initialProduct?.name ?? '', cap, initialProduct?.notes ?? '');
      if (sug.hasAnySuggestion) {
        const { next, appliedFields } = applySmartSuggestionToStoreData(base, sug, false);
        if (appliedFields.length > 0) {
          return { data: next, banner: { fields: appliedFields, previous: base } };
        }
      }
    }
    return { data: base, banner: null as { fields: string[]; previous: StoreProductData } | null };
  }, [initialProduct, initialTab]);

  const [storeData, setStoreData] = useState<StoreProductData>(initialStoreBundle.data);
  const [storeAutoFillBanner, setStoreAutoFillBanner] = useState<{
    fields: string[];
    previous: StoreProductData;
  } | null>(initialStoreBundle.banner);
  const storeAutoFilledRef = useRef(Boolean(initialStoreBundle.banner));
  const [images, setImages] = useState<ProductImage[]>(initialProduct?.images ?? []);
  const [content, setContent] = useState(
    initialProduct?.content ? { ...initialProduct.content } : { ...EMPTY_CONTENT },
  );

  // Enable custom Instagram caption ONLY if existing product already has two distinct captions
  const [customInstagramText, setCustomInstagramText] = useState(() => {
    const fb = initialProduct?.content?.facebook?.trim() ?? '';
    const ig = initialProduct?.content?.instagram?.trim() ?? '';
    return Boolean(fb && ig && fb !== ig);
  });

  const [activeTab, setActiveTab] = useState<EditorTab>(() =>
    initialTab === 'store' && (initialProduct?.publishTarget ?? 'social_store') !== 'social_store'
      ? 'basics'
      : initialTab,
  );

  const [uploadingImages, setUploadingImages] = useState(false);
  const [mediaNotice, setMediaNotice] = useState<string | null>(null);
  const [jpegAutoNote, setJpegAutoNote] = useState<string | null>(null);
  const [aspectIssues, setAspectIssues] = useState<string[]>([]);
  const [convertingJpeg, setConvertingJpeg] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const sessionUploadedPathsRef = useRef<Set<string>>(new Set());

  const all14Days = useMemo(() => getEgyptScheduleDays(14), []);
  const [scheduleWeekIndex, setScheduleWeekIndex] = useState<0 | 1>(() => {
    const norm = normalizeScheduledAt(initialProduct?.scheduledAt ?? '');
    if (!norm) return 0;
    const datePart = norm.slice(0, 10);
    const idx = all14Days.findIndex((d) => d.dateKey === datePart);
    return idx >= 7 ? 1 : 0;
  });
  const scheduleDays = useMemo(
    () => (scheduleWeekIndex === 0 ? all14Days.slice(0, 7) : all14Days.slice(7, 14)),
    [all14Days, scheduleWeekIndex],
  );
  const scheduleOccupancy = useMemo(() => {
    const byDate: Record<string, number> = {};
    const bySlot: Record<string, string[]> = {};
    for (const p of existingProducts) {
      if (initialProduct && p.id === initialProduct.id) continue;
      const norm = normalizeScheduledAt(p.scheduledAt);
      if (!norm) continue;
      const dateKey = norm.slice(0, 10);
      byDate[dateKey] = (byDate[dateKey] ?? 0) + 1;
      if (!bySlot[norm]) bySlot[norm] = [];
      bySlot[norm].push(p.name);
    }
    return { byDate, bySlot };
  }, [existingProducts, initialProduct]);
  const [selectedScheduleDate, setSelectedScheduleDate] = useState<string>(() => {
    const norm = normalizeScheduledAt(initialProduct?.scheduledAt ?? '');
    if (norm) {
      const datePart = norm.slice(0, 10);
      if (all14Days.some((d) => d.dateKey === datePart)) return datePart;
    }
    const firstWithSlots = all14Days.find((d) => d.slots.some((s) => !s.isPast));
    return firstWithSlots?.dateKey ?? all14Days[0]?.dateKey ?? '';
  });

  const activeScheduleDay =
    all14Days.find((d) => d.dateKey === selectedScheduleDate) ?? scheduleDays[0];

  const handleSelectScheduleDay = (dateKey: string) => {
    setSelectedScheduleDate(dateKey);
    const dayGroup = all14Days.find((d) => d.dateKey === dateKey);
    if (!dayGroup) return;
    const currentTime = normalizeScheduledAt(scheduledAt)?.slice(11, 16);
    const matchingSlot = currentTime
      ? dayGroup.slots.find((s) => s.timeKey === currentTime && !s.isPast)
      : undefined;
    const preferredSlot =
      matchingSlot ??
      dayGroup.slots.find((s) => s.timeKey === '22:00' && !s.isPast) ??
      dayGroup.slots.find((s) => !s.isPast);
    if (preferredSlot) {
      setScheduledAt(preferredSlot.value);
    }
  };

  const scheduleInPast = Boolean(scheduledAt && isScheduledInPast(scheduledAt));
  const formattedSchedule = formatArabicSchedule(scheduledAt || null);

  const steps = useMemo(() => {
    const baseSteps: { key: EditorTab; label: string; completed: boolean }[] = [
      {
        key: 'basics',
        label: '١. المنتج والصور',
        completed: name.trim().length > 0 && images.length > 0,
      },
      {
        key: 'social',
        label: '٢. السوشيال ميديا',
        completed:
          (content.facebook.trim().length > 0 || content.instagram.trim().length > 0) &&
          Boolean(normalizeScheduledAt(scheduledAt)) &&
          !scheduleInPast,
      },
    ];
    if (publishTarget === 'social_store') {
      const storeSummary = getStoreSummaryDisplay(storeData);
      baseSteps.push({
        key: 'store',
        label: '٣. بيانات المتجر',
        completed: storeSummary.isComplete,
      });
    }
    return baseSteps;
  }, [name, images.length, content.facebook, content.instagram, scheduledAt, scheduleInPast, publishTarget, storeData]);

  const navigateToTab = (targetTab: EditorTab) => {
    if (targetTab === 'store' && !storeAutoFilledRef.current) {
      const isEmpty =
        storeData.categoryHandles.length === 0 &&
        storeData.colors.length === 0 &&
        !storeData.materials?.trim() &&
        !storeData.sku?.trim();
      if (isEmpty) {
        const cap = content.facebook || content.instagram;
        const sug = analyzeProductForStore(name, cap, notes);
        if (sug.hasAnySuggestion) {
          const { next, appliedFields } = applySmartSuggestionToStoreData(storeData, sug, false);
          if (appliedFields.length > 0) {
            storeAutoFilledRef.current = true;
            setStoreAutoFillBanner({ fields: appliedFields, previous: storeData });
            setStoreData(next);
          }
        }
      }
    }
    setActiveTab(targetTab);
  };

  // If user switches to social-only while on the store tab, move back to basics cleanly
  const safeActiveTab: EditorTab =
    activeTab === 'store' && publishTarget !== 'social_store' ? 'basics' : activeTab;

  const activeStepIndex = steps.findIndex((s) => s.key === safeActiveTab);
  const prevStep = activeStepIndex > 0 ? steps[activeStepIndex - 1] : null;
  const nextStep = activeStepIndex < steps.length - 1 ? steps[activeStepIndex + 1] : null;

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

  // Measure image aspect ratios asynchronously to warn about Instagram Feed/Carousel limits (4:5 to 1.91:1)
  useEffect(() => {
    let cancelled = false;
    const photos = images.filter((item) => !isVideoMedia(item));
    if (photos.length === 0 || initialProduct?.socialPublished) {
      return;
    }
    void Promise.all(
      photos.map(async (img) => {
        const dims = await inspectImageAspectRatio(img.url);
        if (!dims) return null;
        if (dims.ratio < INSTAGRAM_MIN_ASPECT_RATIO || dims.ratio > INSTAGRAM_MAX_ASPECT_RATIO) {
          return `${img.name} (${dims.width}×${dims.height})`;
        }
        return null;
      }),
    ).then((results) => {
      if (cancelled) return;
      setAspectIssues(results.filter((x): x is string => Boolean(x)));
    });
    return () => {
      cancelled = true;
    };
  }, [images, initialProduct?.socialPublished]);

  const visibleAspectIssues =
    initialProduct?.socialPublished || !images.some((item) => !isVideoMedia(item))
      ? []
      : aspectIssues;

  const handleConvertExistingToJpeg = async () => {
    if (convertingJpeg) return;
    setConvertingJpeg(true);
    setError(null);
    try {
      const nextImages: ProductImage[] = [];
      let convertedCount = 0;
      for (const img of images) {
        if (isVideoMedia(img) || isJpegMedia(img)) {
          nextImages.push(img);
          continue;
        }
        const res = await fetch(img.url);
        if (!res.ok) {
          nextImages.push(img);
          continue;
        }
        const blob = await res.blob();
        const rawFile = new File([blob], img.name || 'image.png', {
          type: blob.type || 'image/png',
        });
        const { file: jpegFile, converted } = await ensureJpegForInstagram(rawFile, 0.94);
        if (!converted) {
          nextImages.push(img);
          continue;
        }
        const uploaded = await uploadProductImageFile(jpegFile, cloudSettings);
        if (uploaded.path) {
          sessionUploadedPathsRef.current.add(uploaded.path);
        }
        nextImages.push({ ...uploaded, id: img.id });
        convertedCount += 1;
      }
      if (convertedCount > 0) {
        setImages(nextImages);
        setJpegAutoNote(
          `تم تحويل ${convertedCount.toLocaleString('ar-EG')} صورة إلى JPEG عالية الجودة لتوافق النشر التلقائي على إنستجرام — اضغط حفظ لتأكيد التعديل.`,
        );
        onStorageChanged?.();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تحويل الصور إلى JPEG.');
    } finally {
      setConvertingJpeg(false);
    }
  };

  const handleFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const files = Array.from(fileList).filter(
      (f) => f.type.startsWith('image/') || isVideoFile(f),
    );
    if (files.length === 0) {
      setError('من فضلك اختر صور (JPG, PNG, WebP) أو فيديوهات صالحة (MP4, MOV, WebM).');
      return;
    }

    const oversizedVideo = files.find(
      (f) => isVideoFile(f) && f.size > MAX_VIDEO_UPLOAD_MB * 1024 * 1024,
    );
    if (oversizedVideo) {
      setError(
        `الفيديو «${oversizedVideo.name}» حجمه ${(oversizedVideo.size / (1024 * 1024)).toFixed(1)} MB ويتجاوز الحد الآمن (${MAX_VIDEO_UPLOAD_MB} MB). يرجى ضغطه أولاً لحماية باقة Supabase المجانية.`,
      );
      return;
    }

    const heavyVideos = files.filter(
      (f) => isVideoFile(f) && f.size > WARN_VIDEO_UPLOAD_MB * 1024 * 1024,
    );

    const shouldAutoConvertJpeg = !initialProduct?.socialPublished;
    let autoConvertedCount = 0;

    setUploadingImages(true);
    setError(null);
    setMediaNotice(null);
    setJpegAutoNote(null);
    try {
      const uploaded: ProductImage[] = [];
      for (const rawFile of files) {
        let fileToUpload = rawFile;
        if (shouldAutoConvertJpeg && !isVideoFile(rawFile)) {
          const result = await ensureJpegForInstagram(rawFile, 0.94);
          fileToUpload = result.file;
          if (result.converted) autoConvertedCount += 1;
        }
        const img = await uploadProductImageFile(fileToUpload, cloudSettings);
        if (img.path) {
          sessionUploadedPathsRef.current.add(img.path);
        }
        uploaded.push(img);
      }
      setImages((prev) => {
        const merged = [...prev, ...uploaded];
        // Keep a photo as cover (index 0) whenever photos exist alongside videos
        const firstPhotoIdx = merged.findIndex((item) => !isVideoMedia(item));
        if (firstPhotoIdx > 0 && isVideoMedia(merged[0])) {
          const copy = [...merged];
          const [photo] = copy.splice(firstPhotoIdx, 1);
          return [photo, ...copy];
        }
        return merged;
      });
      if (autoConvertedCount > 0) {
        setJpegAutoNote(
          `تم تجهيز ${autoConvertedCount === 1 ? 'الصورة' : `${autoConvertedCount.toLocaleString('ar-EG')} صور`} تلقائياً بصيغة JPEG عالية الجودة (متوافقة 100% مع إنستجرام). بعد النشر يمكنك تحويلها لـ WebP للمتجر.`,
        );
      }
      if (heavyVideos.length > 0) {
        setMediaNotice(
          `تنبيه للباقة المجانية: حجم الفيديو أكبر من ${WARN_VIDEO_UPLOAD_MB} MB — يُفضّل إبقاء الفيديوهات خفيفة وحذفها من الأرشيف بعد اكتمال النشر لحماية حد الـ 1 GB تخزين والـ 5 GB نقل شهري.`,
        );
      }
      if (uploaded.some((img) => Boolean(img.path))) {
        onStorageChanged?.();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'حدث خطأ أثناء رفع الملفات.');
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

  const unifiedCaptionValue = content.facebook || content.instagram;

  const handleUnifiedCaptionChange = (val: string) => {
    setContent({ facebook: val, instagram: val });
  };

  const handleToggleCustomInstagram = () => {
    setCustomInstagramText((prev) => {
      if (prev) {
        // Switching back to unified caption: sync both to primary text
        const primary = content.facebook || content.instagram;
        setContent({ facebook: primary, instagram: primary });
        return false;
      }
      // Enabling separate Instagram caption: prefill IG with FB if IG is empty
      if (!content.instagram.trim() && content.facebook.trim()) {
        setContent((c) => ({ ...c, instagram: c.facebook }));
      }
      return true;
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setActiveTab('basics');
      setError('اسم المنتج مطلوب.');
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const socialPublished = initialProduct?.socialPublished ?? false;
      const storePublished = initialProduct?.storePublished ?? false;
      const normalizedSchedule = normalizeScheduledAt(scheduledAt);
      const prevNormalizedSchedule = normalizeScheduledAt(initialProduct?.scheduledAt ?? null);
      const wasScheduledOrQueued = Boolean(
        socialPublished ||
          initialProduct?.metaStatus === 'scheduled' ||
          initialProduct?.metaStatus === 'ready' ||
          initialProduct?.metaStatus === 'awaiting_approval',
      );
      const finalContent = customInstagramText
        ? content
        : { facebook: unifiedCaptionValue, instagram: unifiedCaptionValue };
      const hasSocialCopy =
        finalContent.facebook.trim().length > 0 || finalContent.instagram.trim().length > 0;
      const shouldAutoQueueNewProduct = Boolean(
        !initialProduct && images.length > 0 && hasSocialCopy,
      );

      const effectiveSchedule =
        shouldAutoQueueNewProduct && (!normalizedSchedule || isScheduledInPast(normalizedSchedule))
          ? findNextAvailableMetaSlot(existingProducts)
          : normalizedSchedule;

      const scheduleChangedForScheduledPost = Boolean(
        initialProduct &&
          wasScheduledOrQueued &&
          effectiveSchedule &&
          effectiveSchedule !== prevNormalizedSchedule &&
          !isScheduledInPast(effectiveSchedule),
      );
      const shouldQueueMeta = scheduleChangedForScheduledPost || shouldAutoQueueNewProduct;
      const nextMetaStatus = shouldQueueMeta
        ? 'ready'
        : (initialProduct?.metaStatus ?? (socialPublished ? 'scheduled' : 'draft'));
      const nextRequestId = shouldQueueMeta
        ? generateMetaRequestId()
        : initialProduct?.metaRequestId;
      const nextRequestedAt = shouldQueueMeta
        ? new Date().toISOString()
        : initialProduct?.metaRequestedAt;
      const nextPreviousScheduledAt = scheduleChangedForScheduledPost
        ? prevNormalizedSchedule
        : initialProduct?.previousScheduledAt;
      const initialImageIds = new Set((initialProduct?.images ?? []).map((img) => img.id));
      const addedNewImages = images.some((img) => !initialImageIds.has(img.id));
      const nextImagesArchived = addedNewImages ? false : Boolean(initialProduct?.imagesArchived);

      const cleanedStoreData =
        publishTarget === 'social_store'
          ? normalizeStoreData({
              ...storeData,
              variants:
                storeData.pricingMode === 'variants'
                  ? storeData.variants.filter((v) => v.size.trim().length > 0 || v.price > 0)
                  : [],
            })
          : initialProduct?.storeData;

      await onSave(
        {
          name: name.trim(),
          notes: notes.trim(),
          images,
          content: finalContent,
          publishTarget,
          socialPublished,
          storePublished,
          isPublished: computeIsPublished(publishTarget, socialPublished, storePublished),
          scheduledAt: effectiveSchedule,
          ...(nextPreviousScheduledAt ? { previousScheduledAt: nextPreviousScheduledAt } : {}),
          ...(initialProduct?.fbPostId ? { fbPostId: initialProduct.fbPostId } : {}),
          metaStatus: nextMetaStatus,
          imagesArchived: nextImagesArchived,
          ...(cleanedStoreData ? { storeData: cleanedStoreData } : {}),
          ...(nextRequestId ? { metaRequestId: nextRequestId } : {}),
          ...(nextRequestedAt ? { metaRequestedAt: nextRequestedAt } : {}),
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

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={initialProduct ? `تعديل ${initialProduct.name}` : 'إضافة منتج جديد'}
      className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget && !saving && !uploadingImages) handleCloseWithoutSaving();
      }}
    >
      <form
        onSubmit={handleSubmit}
        className="bg-[#F7F7F5] w-full h-[96vh] sm:h-auto sm:max-w-3xl rounded-t-3xl sm:rounded-3xl shadow-2xl border border-stone-200/80 overflow-hidden sm:my-auto sm:max-h-[92vh] flex flex-col"
      >
        {/* Modal Header + Clean Stepper Tabs */}
        <div className="bg-white border-b border-stone-200/80 sticky top-0 z-10">
          <div className="px-4 sm:px-6 py-3.5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 min-w-0">
              <button
                type="button"
                disabled={saving || uploadingImages}
                onClick={handleCloseWithoutSaving}
                aria-label="رجوع"
                className="sm:hidden p-2 -mr-1 rounded-xl bg-stone-100 text-stone-700 shrink-0"
              >
                <ArrowRight className="w-4 h-4" />
              </button>
              <h2 className="text-base sm:text-lg font-extrabold text-zinc-900 truncate">
                {initialProduct ? `تعديل: ${initialProduct.name}` : 'إضافة منتج جديد'}
              </h2>
            </div>

            <button
              type="button"
              disabled={saving || uploadingImages}
              onClick={handleCloseWithoutSaving}
              aria-label="إغلاق"
              className="hidden sm:inline-flex p-2 rounded-xl hover:bg-stone-100 text-stone-500 hover:text-zinc-900 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* 3-Step / 2-Step Horizontal Tabs */}
          <div className="px-4 sm:px-6 pb-3">
            <div
              className={`grid gap-1.5 p-1 rounded-2xl bg-stone-100 ${
                steps.length === 3 ? 'grid-cols-3' : 'grid-cols-2'
              }`}
            >
              {steps.map((step) => {
                const isActive = step.key === safeActiveTab;
                return (
                  <button
                    key={step.key}
                    type="button"
                    onClick={() => navigateToTab(step.key)}
                    className={`py-2 px-2.5 rounded-xl text-xs font-extrabold transition-all flex items-center justify-center gap-1.5 ${
                      isActive
                        ? 'bg-white text-zinc-900 shadow-2xs'
                        : 'text-stone-600 hover:text-zinc-900'
                    }`}
                  >
                    <span className="truncate">{step.label}</span>
                    {step.completed && (
                      <span className="w-4 h-4 rounded-full bg-emerald-100 text-emerald-700 inline-flex items-center justify-center shrink-0">
                        <Check className="w-2.5 h-2.5 stroke-[3]" />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Tab Body */}
        <div className="p-4 sm:p-6 overflow-y-auto custom-scrollbar space-y-4 flex-1">
          {initialNotice && (
            <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200/80 text-amber-900 text-xs sm:text-sm font-semibold flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <span>{initialNotice}</span>
            </div>
          )}

          {error && (
            <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs sm:text-sm font-semibold">
              {error}
            </div>
          )}

          {/* TAB 1: BASICS & IMAGES */}
          {safeActiveTab === 'basics' && (
            <div className="space-y-4">
              {/* Name & Destination */}
              <div className="bg-white rounded-2xl border border-stone-200/80 p-4 sm:p-5 space-y-4">
                <div>
                  <label className="block text-sm font-extrabold text-zinc-900 mb-1.5">
                    اسم المنتج <span className="text-[#EA580C]">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    dir="rtl"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="مثال: طقم صواني فرن تيتانيوم أرشيا بلس 3 قطع..."
                    className="w-full rounded-xl border border-stone-200 bg-stone-50/70 focus:bg-white px-3.5 py-2.5 text-sm text-zinc-900 focus:outline-none focus:ring-2 focus:ring-zinc-900/15 focus:border-zinc-900 transition-colors"
                  />
                </div>

                <div className="space-y-2">
                  <label className="block text-sm font-extrabold text-zinc-900">
                    أين سيُنشر هذا المنتج؟
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {PUBLISH_TARGETS.map((target) => {
                      const selected = publishTarget === target.key;
                      const Icon = target.key === 'social_store' ? Store : Share2;
                      return (
                        <button
                          key={target.key}
                          type="button"
                          onClick={() => setPublishTarget(target.key)}
                          className={`p-3.5 rounded-xl border text-right transition-all flex items-start gap-3 ${
                            selected
                              ? 'border-zinc-900 bg-stone-50 text-zinc-900'
                              : 'border-stone-200 bg-white hover:bg-stone-50/60 text-stone-600'
                          }`}
                        >
                          <span
                            className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                              selected
                                ? 'bg-[#18181B] text-white'
                                : 'bg-stone-100 text-stone-500'
                            }`}
                          >
                            <Icon className="w-4 h-4" />
                          </span>
                          <span className="min-w-0">
                            <span className="block text-xs sm:text-sm font-extrabold leading-tight">
                              {target.label}
                            </span>
                            <span className="block text-[11px] text-stone-500 mt-0.5 leading-snug">
                              {target.description}
                            </span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Product Images & Videos */}
              <div className="bg-white rounded-2xl border border-stone-200/80 p-4 sm:p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-sm font-extrabold text-zinc-900">
                    صور وفيديوهات المنتج ({images.length})
                  </label>
                  <span className="text-[11px] font-medium text-stone-500">
                    أول صورة هي الغلاف • صور وفيديوهات حتى {MAX_VIDEO_UPLOAD_MB} MB
                  </span>
                </div>

                <StorageUsageBar usage={storageUsage} variant="bar" />

                {jpegAutoNote && (
                  <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2">
                    <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>{jpegAutoNote}</span>
                  </div>
                )}

                {!initialProduct?.socialPublished &&
                  images.some((item) => !isVideoMedia(item) && !isJpegMedia(item)) && (
                    <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-semibold flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-2">
                        <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                        <span>
                          توجد صور ليست بصيغة JPEG — Instagram يقبل JPEG فقط للنشر التلقائي.
                        </span>
                      </span>
                      <button
                        type="button"
                        disabled={convertingJpeg || uploadingImages}
                        onClick={() => void handleConvertExistingToJpeg()}
                        className="px-2.5 py-1 rounded-lg bg-[#18181B] hover:bg-zinc-800 text-white text-[11px] font-bold disabled:opacity-60 shrink-0"
                      >
                        {convertingJpeg ? 'جاري التحويل...' : 'تحويل لـ JPEG الآن'}
                      </button>
                    </div>
                  )}

                {visibleAspectIssues.length > 0 && (
                  <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-semibold flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    <span>
                      نسبة أبعاد خارج حدود إنستجرام (بين 4:5 طولي و1.91:1 عرضي):{' '}
                      <strong>{visibleAspectIssues.join('، ')}</strong> — قد تُقص تلقائياً أو تُرفض وقت النشر.
                    </span>
                  </div>
                )}

                {images.some((item) => !isVideoMedia(item)) &&
                  images.some((item) => isVideoMedia(item)) && (
                    <div className="p-2.5 rounded-xl bg-stone-100 border border-stone-200 text-stone-700 text-xs font-semibold flex items-start gap-2">
                      <Film className="w-4 h-4 text-stone-500 shrink-0 mt-0.5" />
                      <span>
                        المنتج يحتوي على صور وفيديو معاً — تذكير: فيسبوك لا يخلط صور وفيديو في منشور عادي واحد (يُنشر كصور أو كفيديو/Reels منفصل).
                      </span>
                    </div>
                  )}

                {mediaNotice && (
                  <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-semibold flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                    <span>{mediaNotice}</span>
                  </div>
                )}

                {images.filter((item) => !isVideoMedia(item)).length > 10 && (
                  <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-semibold flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                    <span>
                      يحتوي المنتج على{' '}
                      {images.filter((item) => !isVideoMedia(item)).length.toLocaleString('ar-EG')}{' '}
                      صورة — الحد الأقصى لمنشور إنستجرام هو ١٠ صور.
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
                  className={`rounded-2xl border-2 border-dashed p-5 text-center cursor-pointer transition-colors ${
                    dragging
                      ? 'border-[#EA580C] bg-orange-50/50'
                      : 'border-stone-300/90 hover:border-zinc-900/50 bg-stone-50/70'
                  }`}
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*,video/mp4,video/webm,video/quicktime"
                    multiple
                    className="hidden"
                    onChange={(e) => void handleFiles(e.target.files)}
                  />
                  {uploadingImages ? (
                    <div className="flex flex-col items-center gap-2 text-[#EA580C]">
                      <Loader2 className="w-6 h-6 animate-spin" />
                      <span className="text-xs font-bold">جاري الرفع بالجودة الأصلية...</span>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center gap-1 text-stone-600">
                      <UploadCloud className="w-6 h-6 text-stone-400" />
                      <p className="text-sm font-bold text-zinc-900 mt-1">
                        اضغط لاختيار الصور أو الفيديوهات أو اسحبها هنا
                      </p>
                      <p className="text-[11px] text-stone-500">
                        صور (JPG, PNG, WebP) وفيديوهات خفيفة (MP4, MOV حتى {MAX_VIDEO_UPLOAD_MB} MB)
                      </p>
                    </div>
                  )}
                </div>

                {images.length > 0 && (
                  <div className="grid grid-cols-3 sm:grid-cols-5 gap-2.5 pt-1">
                    {images.map((img, idx) => {
                      const isVid = isVideoMedia(img);
                      const sizeLabel = formatBytesShort(img.sizeBytes);
                      return (
                        <div
                          key={img.id}
                          className={`relative group rounded-xl overflow-hidden border bg-stone-100 aspect-square ${
                            idx === 0
                              ? 'border-[#EA580C] ring-2 ring-orange-100'
                              : 'border-stone-200'
                          }`}
                        >
                          {isVid ? (
                            <div className="w-full h-full bg-zinc-900 text-white flex flex-col items-center justify-center gap-1 p-2 text-center">
                              <span className="w-8 h-8 rounded-full bg-white/15 flex items-center justify-center">
                                <Play className="w-4 h-4 fill-white" />
                              </span>
                              <span className="text-[10px] font-bold truncate max-w-full opacity-90">
                                {img.name}
                              </span>
                              {sizeLabel && (
                                <span dir="ltr" className="text-[9.5px] text-stone-300 font-mono">
                                  {sizeLabel}
                                </span>
                              )}
                            </div>
                          ) : (
                            <img src={img.url} alt={img.name} className="w-full h-full object-cover" />
                          )}
                          {idx === 0 && !isVid && (
                            <span className="absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded-md bg-[#18181B]/85 text-white text-[10px] font-bold">
                              الغلاف
                            </span>
                          )}
                          {isVid && (
                            <span className="absolute top-1.5 right-1.5 inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-[#EA580C] text-white text-[9.5px] font-bold">
                              <Film className="w-2.5 h-2.5" />
                              <span>فيديو</span>
                            </span>
                          )}
                          <div className="absolute inset-x-1.5 bottom-1.5 flex items-center justify-between gap-1">
                            {idx !== 0 && !isVid ? (
                              <button
                                type="button"
                                onClick={() => setAsCover(idx)}
                                title="تعيين كغلاف"
                                className="p-1.5 rounded-lg bg-white/95 hover:bg-white text-amber-600 shadow-2xs"
                              >
                                <Star className="w-3.5 h-3.5" />
                              </button>
                            ) : (
                              <span />
                            )}
                            <button
                              type="button"
                              onClick={() => removeImage(img.id)}
                              title={isVid ? 'حذف الفيديو' : 'حذف الصورة'}
                              className="p-1.5 rounded-lg bg-white/95 hover:bg-rose-600 text-rose-600 hover:text-white shadow-2xs transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Optional Personal Note */}
              <div className="bg-white rounded-2xl border border-stone-200/80 p-4 sm:p-5">
                <label className="block text-xs font-bold text-stone-600 mb-1.5">
                  ملاحظة سريعة لنفسك (اختياري)
                </label>
                <input
                  type="text"
                  dir="rtl"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="أي تذكير قبل النشر..."
                  className="w-full rounded-xl border border-stone-200 bg-stone-50/70 focus:bg-white px-3.5 py-2.5 text-sm text-zinc-900 focus:outline-none focus:border-zinc-900 transition-colors"
                />
              </div>
            </div>
          )}

          {/* TAB 2: SOCIAL MEDIA ONLY */}
          {safeActiveTab === 'social' && (
            <div className="space-y-4">
              <div className="px-3.5 py-2.5 rounded-xl bg-stone-200/50 border border-stone-200/80 text-xs font-semibold text-stone-600 flex items-center gap-2">
                <Share2 className="w-3.5 h-3.5 text-stone-500 shrink-0" />
                <span>بيانات منشور فيسبوك وإنستجرام لجدولته على Meta Business Suite</span>
              </div>

              {/* Schedule Picker (Egypt Time) */}
              <div className="bg-white rounded-2xl border border-stone-200/80 p-4 sm:p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="product-scheduled-at"
                    className="inline-flex items-center gap-2 text-sm font-extrabold text-zinc-900"
                  >
                    <CalendarClock className="w-4 h-4 text-stone-500" />
                    <span>موعد النشر بتوقيت مصر</span>
                  </label>
                  {scheduledAt && (
                    <button
                      type="button"
                      onClick={() => setScheduledAt('')}
                      className="text-xs font-semibold text-stone-400 hover:text-rose-600 transition-colors"
                    >
                      مسح الموعد
                    </button>
                  )}
                </div>

                <input
                  id="product-scheduled-at"
                  type="datetime-local"
                  dir="ltr"
                  value={scheduledAt}
                  onChange={(e) => {
                    const nextVal = e.target.value;
                    setScheduledAt(nextVal);
                    const datePart = nextVal.slice(0, 10);
                    const idx = all14Days.findIndex((d) => d.dateKey === datePart);
                    if (idx >= 0) {
                      setSelectedScheduleDate(datePart);
                      setScheduleWeekIndex(idx >= 7 ? 1 : 0);
                    }
                  }}
                  className={`w-full sm:max-w-xs rounded-xl border px-3.5 py-2.5 text-sm font-mono text-zinc-900 focus:outline-none focus:ring-2 transition-colors ${
                    scheduleInPast
                      ? 'border-amber-300 bg-amber-50/70 focus:bg-white focus:ring-amber-200'
                      : 'border-stone-200 bg-stone-50/70 focus:bg-white focus:border-zinc-900 focus:ring-zinc-900/10'
                  }`}
                />

                {initialProduct &&
                  (initialProduct.socialPublished ||
                    initialProduct.metaStatus === 'scheduled' ||
                    initialProduct.metaStatus === 'ready') && (
                    <p className="text-[11px] font-semibold text-emerald-800 bg-emerald-50/70 border border-emerald-200/70 rounded-xl px-3 py-2">
                      يمكنك تعديل التاريخ أو الوقت في أي وقت وحفظ التعديل — سيصلني إشعار فوري لتحديث موعد المنشور تلقائياً على Meta Business Suite.
                    </p>
                  )}

                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-[11px] font-medium text-stone-500">
                      مواعيد الذروة الفعلية لجمهور Kazameza2020 من Meta (٢:٠٠ م نهاري • ٧:٠٠ م بداية المساء • ١٠–١١ م ذروة):
                    </p>
                    <div className="inline-flex items-center gap-0.5 p-0.5 rounded-xl bg-stone-100 border border-stone-200/70">
                      <button
                        type="button"
                        onClick={() => setScheduleWeekIndex(0)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all ${
                          scheduleWeekIndex === 0
                            ? 'bg-white text-zinc-900 shadow-2xs'
                            : 'text-stone-500 hover:text-zinc-900'
                        }`}
                      >
                        الأسبوع الحالي (٧ أيام)
                      </button>
                      <button
                        type="button"
                        onClick={() => setScheduleWeekIndex(1)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all ${
                          scheduleWeekIndex === 1
                            ? 'bg-white text-zinc-900 shadow-2xs'
                            : 'text-stone-500 hover:text-zinc-900'
                        }`}
                      >
                        الأسبوع القادم (٨–١٤)
                      </button>
                    </div>
                  </div>

                  {/* 7 Days of Selected Week */}
                  <div className="flex flex-wrap gap-1.5">
                    {scheduleDays.map((day) => {
                      const isDayActive = activeScheduleDay?.dateKey === day.dateKey;
                      const isDayPickedInValue = scheduledAt.startsWith(day.dateKey);
                      const allPast = day.slots.every((s) => s.isPast);
                      const dayBookedCount = scheduleOccupancy.byDate[day.dateKey] ?? 0;
                      return (
                        <button
                          key={day.dateKey}
                          type="button"
                          disabled={allPast}
                          onClick={() => handleSelectScheduleDay(day.dateKey)}
                          title={
                            dayBookedCount > 0
                              ? `${day.shortLabel} — يوجد ${dayBookedCount.toLocaleString('ar-EG')} منشور في هذا اليوم`
                              : day.shortLabel
                          }
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold transition-all disabled:opacity-40 disabled:cursor-not-allowed ${
                            isDayActive
                              ? 'bg-[#18181B] border-[#18181B] text-white'
                              : isDayPickedInValue
                                ? 'bg-stone-200 border-stone-300 text-zinc-900'
                                : 'bg-stone-50 hover:bg-stone-100 border-stone-200 text-stone-700'
                          }`}
                        >
                          <span>{day.shortLabel}</span>
                          {dayBookedCount > 0 && (
                            <span
                              className={`px-1.5 py-0.2 rounded-md text-[10px] font-extrabold tabular-nums ${
                                isDayActive
                                  ? 'bg-white/20 text-white'
                                  : 'bg-stone-200/90 text-stone-600'
                              }`}
                            >
                              {dayBookedCount.toLocaleString('ar-EG')}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>

                  {/* 3 Real Meta Active Time Slots for Selected Day */}
                  {activeScheduleDay && (
                    <div className="grid grid-cols-3 gap-2">
                      {activeScheduleDay.slots.map((slot) => {
                        const isPicked = scheduledAt === slot.value;
                        const bookedNames = scheduleOccupancy.bySlot[slot.value] ?? [];
                        return (
                          <button
                            key={slot.value}
                            type="button"
                            disabled={slot.isPast}
                            onClick={() => setScheduledAt(slot.value)}
                            title={
                              bookedNames.length > 0
                                ? `مجدول في هذا الموعد: ${bookedNames.join('، ')}`
                                : undefined
                            }
                            className={`px-2.5 py-2 rounded-xl border text-center transition-all disabled:opacity-40 disabled:cursor-not-allowed ${
                              isPicked
                                ? 'bg-[#18181B] border-[#18181B] text-white'
                                : 'bg-white hover:bg-stone-50 border-stone-200 text-zinc-900'
                            }`}
                          >
                            <span className="block text-xs font-extrabold">{slot.label}</span>
                            <span
                              className={`block text-[10px] font-semibold mt-0.5 ${
                                isPicked ? 'text-stone-300' : 'text-stone-500'
                              }`}
                            >
                              {slot.isPast ? 'فات الوقت' : slot.tag}
                            </span>
                            {bookedNames.length > 0 && !slot.isPast && (
                              <span
                                className={`inline-block mt-1 px-1.5 py-0.2 rounded-md text-[9.5px] font-bold ${
                                  isPicked
                                    ? 'bg-white/15 text-stone-200'
                                    : 'bg-stone-100 text-stone-500'
                                }`}
                              >
                                {bookedNames.length === 1
                                  ? 'محجوز ١'
                                  : `محجوز ${bookedNames.length.toLocaleString('ar-EG')}`}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                {formattedSchedule && (
                  <div className="space-y-1.5">
                    <div
                      className={`px-3 py-2 rounded-xl text-xs font-semibold flex items-center justify-between gap-2 ${
                        scheduleInPast
                          ? 'bg-amber-50 border border-amber-200 text-amber-800'
                          : 'bg-emerald-50/70 border border-emerald-200/70 text-emerald-800'
                      }`}
                    >
                      <span>
                        الموعد المختار: <strong>{formattedSchedule}</strong> (بتوقيت مصر)
                      </span>
                      {scheduleInPast && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-700 shrink-0">
                          <AlertTriangle className="w-3.5 h-3.5" />
                          <span>في الماضي</span>
                        </span>
                      )}
                    </div>
                    {(() => {
                      const normSelected = normalizeScheduledAt(scheduledAt);
                      const sharedNames = normSelected
                        ? (scheduleOccupancy.bySlot[normSelected] ?? [])
                        : [];
                      if (sharedNames.length === 0) return null;
                      return (
                        <p className="text-[11px] font-medium text-stone-500 px-1">
                          معلومة: يوجد في نفس الموعد أيضاً ({sharedNames.join('، ')}) — يمكنك الحفظ بنفس الموعد بحرية أو اختيار وقت آخر.
                        </p>
                      );
                    })()}
                  </div>
                )}
              </div>

              {/* Post Caption (Unified by default + Optional Separate Instagram toggle) */}
              <div className="bg-white rounded-2xl border border-stone-200/80 p-4 sm:p-5 space-y-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-sm font-extrabold text-zinc-900">
                    {customInstagramText ? 'نصوص المنشور' : 'نص المنشور (فيسبوك وإنستجرام معاً)'}
                  </label>

                  <button
                    type="button"
                    role="switch"
                    aria-checked={customInstagramText}
                    onClick={handleToggleCustomInstagram}
                    className="inline-flex items-center gap-2 text-xs font-bold text-stone-600 hover:text-zinc-900 transition-colors"
                  >
                    <span>تخصيص نص مختلف لإنستجرام</span>
                    <span
                      className={`relative inline-block w-9 h-5 rounded-full transition-colors ${
                        customInstagramText ? 'bg-[#18181B]' : 'bg-stone-300'
                      }`}
                    >
                      <span
                        className={`absolute top-0.5 w-4 h-4 rounded-full bg-white shadow-2xs transition-all ${
                          customInstagramText ? 'right-0.5' : 'right-4.5'
                        }`}
                      />
                    </span>
                  </button>
                </div>

                {!customInstagramText ? (
                  <div className="space-y-1.5">
                    <textarea
                      dir="rtl"
                      rows={9}
                      value={unifiedCaptionValue}
                      onChange={(e) => handleUnifiedCaptionChange(e.target.value)}
                      placeholder="اكتب هنا نص المنشور بالكامل (سيُستخدم لفيسبوك وإنستجرام معاً)..."
                      className="w-full rounded-xl border border-stone-200 bg-stone-50/70 focus:bg-white px-3.5 py-3 text-sm text-zinc-900 text-right leading-relaxed focus:outline-none focus:border-zinc-900 custom-scrollbar transition-colors"
                    />
                    <div className="flex items-center justify-between text-[11px] text-stone-400 px-0.5">
                      <span>يُنسخ ويُرسل تلقائياً لفيسبوك وإنستجرام معاً</span>
                      <span
                        dir="ltr"
                        className={`tabular-nums font-semibold ${
                          unifiedCaptionValue.length > INSTAGRAM_MAX_CAPTION_LENGTH
                            ? 'text-rose-600'
                            : ''
                        }`}
                      >
                        {unifiedCaptionValue.length.toLocaleString('ar-EG')} /{' '}
                        {INSTAGRAM_MAX_CAPTION_LENGTH.toLocaleString('ar-EG')} حرف
                      </span>
                    </div>
                    {unifiedCaptionValue.length > INSTAGRAM_MAX_CAPTION_LENGTH && (
                      <p className="text-[11px] font-semibold text-rose-600 px-0.5">
                        النص أطول من حد إنستجرام الأقصى ({INSTAGRAM_MAX_CAPTION_LENGTH.toLocaleString('ar-EG')} حرف) — يُفضّل اختصاره أو تخصيص نص أقصر لإنستجرام.
                      </p>
                    )}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-4">
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-stone-700">نص فيسبوك</span>
                        <span dir="ltr" className="text-[11px] text-stone-400 tabular-nums">
                          {content.facebook.length.toLocaleString('ar-EG')} حرف
                        </span>
                      </div>
                      <textarea
                        dir="rtl"
                        rows={6}
                        value={content.facebook}
                        onChange={(e) =>
                          setContent((prev) => ({ ...prev, facebook: e.target.value }))
                        }
                        placeholder="اكتب نص منشور فيسبوك..."
                        className="w-full rounded-xl border border-stone-200 bg-stone-50/70 focus:bg-white px-3.5 py-3 text-sm text-zinc-900 text-right leading-relaxed focus:outline-none focus:border-zinc-900 custom-scrollbar transition-colors"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-stone-700">نص إنستجرام المخصص</span>
                        <span
                          dir="ltr"
                          className={`text-[11px] tabular-nums ${
                            content.instagram.length > INSTAGRAM_MAX_CAPTION_LENGTH
                              ? 'text-rose-600 font-bold'
                              : 'text-stone-400'
                          }`}
                        >
                          {content.instagram.length.toLocaleString('ar-EG')} /{' '}
                          {INSTAGRAM_MAX_CAPTION_LENGTH.toLocaleString('ar-EG')} حرف
                        </span>
                      </div>
                      <textarea
                        dir="rtl"
                        rows={6}
                        value={content.instagram}
                        onChange={(e) =>
                          setContent((prev) => ({ ...prev, instagram: e.target.value }))
                        }
                        placeholder="اكتب كابشن إنستجرام والهاشتاجات..."
                        className="w-full rounded-xl border border-stone-200 bg-stone-50/70 focus:bg-white px-3.5 py-3 text-sm text-zinc-900 text-right leading-relaxed focus:outline-none focus:border-zinc-900 custom-scrollbar transition-colors"
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 3: STORE DATA ONLY (visible ONLY when publishTarget === 'social_store') */}
          {safeActiveTab === 'store' && publishTarget === 'social_store' && (
            <div className="space-y-4">
              <div className="px-3.5 py-2.5 rounded-xl bg-stone-200/50 border border-stone-200/80 text-xs font-semibold text-stone-600 flex items-center gap-2">
                <Store className="w-3.5 h-3.5 text-stone-500 shrink-0" />
                <span>
                  اختياري الآن — يمكنك إرسال المنتج للسوشيال فوراً وتكملة بيانات المتجر على مهلك
                  للرفع المجمّع
                </span>
              </div>
              <StoreDataEditorSection
                value={storeData}
                onChange={setStoreData}
                productName={name}
                socialCaption={unifiedCaptionValue}
                notes={notes}
                autoFillBanner={storeAutoFillBanner}
                onUndoAutoFill={() => {
                  if (storeAutoFillBanner) {
                    setStoreData(storeAutoFillBanner.previous);
                    setStoreAutoFillBanner(null);
                  }
                }}
                onDismissAutoFill={() => setStoreAutoFillBanner(null)}
              />
            </div>
          )}
        </div>

        {/* Clean Sticky Footer: Step Navigation + Always-Available Save */}
        <div className="px-4 sm:px-6 py-3.5 border-t border-stone-200/80 bg-white flex items-center justify-between gap-2 sticky bottom-0 z-10">
          <div className="flex items-center gap-2">
            {prevStep ? (
              <button
                type="button"
                disabled={saving}
                onClick={() => navigateToTab(prevStep.key)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-stone-200 bg-white hover:bg-stone-50 text-stone-700 text-xs sm:text-sm font-bold transition-colors"
              >
                <ArrowRight className="w-4 h-4" />
                <span>السابق</span>
              </button>
            ) : (
              <button
                type="button"
                disabled={saving || uploadingImages}
                onClick={handleCloseWithoutSaving}
                className="px-3.5 py-2 rounded-xl border border-stone-200 bg-white hover:bg-stone-50 text-stone-600 text-xs sm:text-sm font-bold transition-colors"
              >
                إلغاء
              </button>
            )}

            {nextStep && (
              <button
                type="button"
                disabled={saving}
                onClick={() => navigateToTab(nextStep.key)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-stone-100 hover:bg-stone-200/80 text-zinc-900 text-xs sm:text-sm font-bold transition-colors"
              >
                <span>التالي</span>
                <ArrowLeft className="w-4 h-4" />
              </button>
            )}
          </div>

          <button
            type="submit"
            disabled={saving || uploadingImages}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#EA580C] hover:bg-[#C2410C] disabled:opacity-60 text-white text-xs sm:text-sm font-extrabold shadow-xs transition-all"
          >
            {saving ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>جاري الحفظ...</span>
              </>
            ) : (
              <>
                <Save className="w-4 h-4" />
                <span>
                  {initialProduct
                    ? 'حفظ التعديلات'
                    : images.length > 0 &&
                        (customInstagramText
                          ? content.facebook.trim().length > 0 || content.instagram.trim().length > 0
                          : unifiedCaptionValue.trim().length > 0)
                      ? 'حفظ وجدولة على Meta'
                      : 'حفظ كمسودة'}
                </span>
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
