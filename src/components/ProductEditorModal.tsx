import {
  ArrowRight,
  CopyCheck,
  ExternalLink,
  Loader2,
  Save,
  Star,
  Trash2,
  UploadCloud,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { EMPTY_CONTENT, EMPTY_PUBLISHED, PLATFORMS } from '../constants/platforms';
import { normalizeUrl, uploadProductImageFile } from '../services/storage';
import type {
  CloudSettings,
  PlatformKey,
  Product,
  ProductDraft,
  ProductImage,
} from '../types';
import { PlatformIcon } from './PlatformIcon';

interface ProductEditorModalProps {
  initialProduct?: Product | null;
  cloudSettings: CloudSettings;
  onClose: () => void;
  onSave: (draft: ProductDraft, existingId?: string) => Promise<void>;
}

export function ProductEditorModal({
  initialProduct,
  cloudSettings,
  onClose,
  onSave,
}: ProductEditorModalProps) {
  const [name, setName] = useState(initialProduct?.name ?? '');
  const [notes, setNotes] = useState(initialProduct?.notes ?? '');
  const [images, setImages] = useState<ProductImage[]>(initialProduct?.images ?? []);
  const [content, setContent] = useState(
    initialProduct?.content ? { ...initialProduct.content } : { ...EMPTY_CONTENT },
  );
  const [published] = useState(
    initialProduct?.published ? { ...initialProduct.published } : { ...EMPTY_PUBLISHED },
  );

  const [mobilePlatformTab, setMobilePlatformTab] = useState<PlatformKey>('instagram');
  const [uploadingImages, setUploadingImages] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving) onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose, saving]);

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
        uploaded.push(img);
      }
      setImages((prev) => [...prev, ...uploaded]);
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
    setImages((prev) => prev.filter((img) => img.id !== id));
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
      await onSave(
        {
          name: name.trim(),
          notes: notes.trim(),
          images,
          content,
          published,
        },
        initialProduct?.id,
      );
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
        className={`rounded-2xl border ${platform.borderAccent} bg-white p-3.5 sm:p-4 space-y-2.5 shadow-xs`}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-start gap-2.5 min-w-0">
            <span
              className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${platform.badgeBg} ${platform.badgeText}`}
            >
              <PlatformIcon platform={platform.key} className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <span className="font-extrabold text-sm text-slate-900 block">
                {platform.label}
              </span>
              <span className="text-xs text-slate-500 block">{platform.subtitle}</span>
              {pageUrl && (
                <a
                  href={pageUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] font-bold text-indigo-600 hover:underline mt-1"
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
              title="نسخ هذا النص للخانات الفارغة الأخرى"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200 hover:bg-slate-100 text-[11px] font-bold text-slate-700 transition-colors shrink-0"
            >
              <CopyCheck className="w-3.5 h-3.5 text-slate-700" />
              <span>تعبئة الفارغ</span>
            </button>
          )}
        </div>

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
          className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-base sm:text-sm text-right leading-relaxed focus:outline-none focus:ring-2 focus:ring-slate-900 focus:border-slate-900 custom-scrollbar"
        />
      </div>
    );
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={initialProduct ? `تعديل ${initialProduct.name}` : 'إضافة منتج جديد'}
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-0 sm:p-4 overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget && !saving) onClose();
      }}
    >
      <form
        onSubmit={handleSubmit}
        className="bg-white w-full h-full sm:h-auto sm:max-w-5xl sm:rounded-3xl shadow-2xl border-0 sm:border sm:border-slate-200 overflow-hidden sm:my-auto sm:max-h-[94vh] flex flex-col"
      >
        {/* Modal Header */}
        <div className="px-4 sm:px-5 py-3 sm:py-4 border-b border-slate-200 flex items-center justify-between gap-3 bg-white sticky top-0 z-10">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              disabled={saving}
              onClick={onClose}
              aria-label="رجوع"
              className="sm:hidden p-2 -mr-1 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 shrink-0"
            >
              <ArrowRight className="w-5 h-5" />
            </button>
            <h2 className="text-base sm:text-xl font-extrabold text-slate-900 truncate">
              {initialProduct ? `تعديل: ${initialProduct.name}` : 'إضافة منتج جديد'}
            </h2>
          </div>

          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            aria-label="إغلاق"
            className="hidden sm:inline-flex p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <div className="p-4 sm:p-6 overflow-y-auto custom-scrollbar space-y-5 sm:space-y-6 bg-white flex-1">
          {error && (
            <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-sm font-medium">
              {error}
            </div>
          )}

          {/* Basic Info (Only Name + Optional Notes) */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-bold text-slate-800 mb-1.5">
                اسم المنتج <span className="text-rose-600">*</span>
              </label>
              <input
                type="text"
                required
                dir="rtl"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="اكتب اسم المنتج هنا..."
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-slate-900 focus:border-slate-900"
              />
            </div>

            <div>
              <label className="block text-sm font-bold text-slate-800 mb-1.5">
                ملاحظة سريعة للفريق (اختياري)
              </label>
              <input
                type="text"
                dir="rtl"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="أي تنبيه مهم قبل النشر..."
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-slate-900 focus:border-slate-900"
              />
            </div>
          </div>

          {/* Images Upload Section */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-sm font-extrabold text-slate-900">
                صور المنتج ({images.length})
              </label>
              <span className="text-xs text-slate-500">أول صورة هي الغلاف</span>
            </div>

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
                  ? 'border-slate-900 bg-slate-50'
                  : 'border-slate-300 hover:border-slate-400 bg-white'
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
                <div className="flex flex-col items-center gap-2 text-slate-800">
                  <Loader2 className="w-7 h-7 animate-spin" />
                  <span className="text-sm font-bold">جاري رفع الصور...</span>
                </div>
              ) : (
                <div className="flex flex-col items-center gap-1.5 text-slate-600">
                  <UploadCloud className="w-8 h-8 text-slate-700" />
                  <p className="text-sm font-bold text-slate-800">
                    اضغط لاختيار صور المنتج من جهازك
                  </p>
                  <p className="text-xs text-slate-500">يمكنك تحديد أكثر من صورة دفعة واحدة</p>
                </div>
              )}
            </div>

            {images.length > 0 && (
              <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2.5 sm:gap-3">
                {images.map((img, idx) => (
                  <div
                    key={img.id}
                    className={`relative group rounded-xl overflow-hidden border bg-slate-50 aspect-square ${
                      idx === 0 ? 'border-slate-900 ring-2 ring-slate-200' : 'border-slate-200'
                    }`}
                  >
                    <img src={img.url} alt={img.name} className="w-full h-full object-cover" />
                    {idx === 0 && (
                      <span className="absolute top-1.5 right-1.5 px-2 py-0.5 rounded-full bg-slate-900 text-white text-[10px] font-bold">
                        الرئيسية
                      </span>
                    )}
                    <div className="absolute inset-x-1.5 bottom-1.5 flex items-center justify-between gap-1">
                      {idx !== 0 ? (
                        <button
                          type="button"
                          onClick={() => setAsCover(idx)}
                          title="تعيين كصورة رئيسية"
                          className="p-1.5 rounded-lg bg-white/95 hover:bg-white text-amber-600 shadow-xs"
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
                        className="p-1.5 rounded-lg bg-rose-600/90 hover:bg-rose-700 text-white shadow-xs"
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
            <h3 className="text-sm font-extrabold text-slate-900">
              محتوى المنصات (بدون أي حد أقصى لعدد الحروف أو السطور)
            </h3>

            {/* Mobile Platform Tabs */}
            <div className="md:hidden space-y-3">
              <div className="grid grid-cols-2 gap-1.5 bg-slate-50 p-1.5 rounded-2xl border border-slate-200">
                {PLATFORMS.map((platform) => {
                  const isActive = mobilePlatformTab === platform.key;
                  const hasText = content[platform.key].trim().length > 0;
                  return (
                    <button
                      key={platform.key}
                      type="button"
                      onClick={() => setMobilePlatformTab(platform.key)}
                      className={`relative flex flex-col items-center justify-center py-2 px-1 rounded-xl text-[11px] font-bold transition-all ${
                        isActive
                          ? `${platform.topBarClass} text-white shadow-xs`
                          : 'bg-white text-slate-700'
                      }`}
                    >
                      <PlatformIcon platform={platform.key} className="w-4 h-4 mb-1" />
                      <span className="truncate max-w-full">{platform.label}</span>
                      {hasText && (
                        <span
                          className={`absolute top-1 left-1 w-2 h-2 rounded-full ${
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
        <div className="px-4 sm:px-5 py-3.5 sm:py-4 border-t border-slate-200 bg-white flex items-center justify-end gap-2.5 sticky bottom-0 z-10">
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            className="flex-1 sm:flex-none px-4 py-3 sm:py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-sm font-bold transition-colors"
          >
            إلغاء
          </button>

          <button
            type="submit"
            disabled={saving || uploadingImages}
            className="flex-[2] sm:flex-none inline-flex items-center justify-center gap-2 px-5 py-3 sm:py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white text-sm font-bold shadow-xs transition-colors"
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
