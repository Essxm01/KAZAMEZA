import {
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  HelpCircle,
  Palette,
  Percent,
  Plus,
  RotateCcw,
  Ruler,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Wand2,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  getStoreCategory,
  STORE_BADGE_PRESETS,
  STORE_CATEGORIES,
  STORE_COLOR_PRESETS,
} from '../constants/storeCategories';
import type { DiscountMode, PricingMode, StoreProductData, StoreVariantInput } from '../types';
import {
  analyzeProductForStore,
  applySmartSuggestionToStoreData,
  buildCategoryHelpPrompt,
} from '../utils/storeSmartSuggest';
import {
  computeDiscountPercent,
  formatSetSizesSummary,
  getSingleFinalPrice,
  getVariantFinalPrice,
  normalizeSetSizeToken,
  parseSetSizesInput,
} from '../utils/storeUtils';

interface StoreDataEditorSectionProps {
  value: StoreProductData;
  onChange: (next: StoreProductData) => void;
  productName: string;
  socialCaption: string;
  notes?: string;
  autoFillBanner?: { fields: string[] } | null;
  onUndoAutoFill?: () => void;
  onDismissAutoFill?: () => void;
}

const QUICK_DISCOUNT_PERCENTS = [10, 15, 20, 25];
const QUICK_SET_SIZE_PRESETS = [
  '16 سم',
  '18 سم',
  '20 سم',
  '22 سم',
  '24 سم',
  '26 سم',
  '28 سم',
  '30 سم',
  '32 سم',
  '34 سم',
  '36 سم',
];

function makeVariantId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `var-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

export function StoreDataEditorSection({
  value,
  onChange,
  productName,
  socialCaption,
  notes = '',
  autoFillBanner: externalBanner = null,
  onUndoAutoFill,
  onDismissAutoFill,
}: StoreDataEditorSectionProps) {
  const [colorInput, setColorInput] = useState('');
  const [setSizeInput, setSetSizeInput] = useState('');
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [advisorOpen, setAdvisorOpen] = useState(false);
  const [customDiscountOpen, setCustomDiscountOpen] = useState(
    value.discountMode === 'unified' &&
      Boolean(value.unifiedDiscountPercent) &&
      !QUICK_DISCOUNT_PERCENTS.includes(value.unifiedDiscountPercent ?? 0),
  );
  const [copiedQuestion, setCopiedQuestion] = useState(false);
  const [localBanner, setLocalBanner] = useState<{
    fields: string[];
    previous: StoreProductData;
  } | null>(null);

  const suggestion = useMemo(
    () => analyzeProductForStore(productName, socialCaption, notes),
    [productName, socialCaption, notes],
  );

  const activeBannerFields = localBanner?.fields ?? externalBanner?.fields ?? null;

  const missingSuggestionsCount = useMemo(() => {
    let count = 0;
    if (suggestion.recommendedHandles.length > 0 && value.categoryHandles.length === 0) count++;
    if (suggestion.colors.length > 0 && value.colors.length === 0) count++;
    if (suggestion.materials && !value.materials?.trim()) count++;
    if (suggestion.vendor && !value.vendor?.trim()) count++;
    if (suggestion.sku && !value.sku?.trim()) count++;
    if (suggestion.specs.length > 0 && (!value.specs || value.specs.length === 0)) count++;
    if (
      suggestion.isSetProduct &&
      value.pricingMode === 'single' &&
      suggestion.detectedSizes.length > 0 &&
      (!value.setSizes || value.setSizes.length === 0)
    ) {
      count++;
    }
    return count;
  }, [suggestion, value]);

  const handleApplyAllSuggestions = () => {
    const { next, appliedFields } = applySmartSuggestionToStoreData(value, suggestion, false);
    if (appliedFields.length > 0) {
      setLocalBanner({ fields: appliedFields, previous: value });
      onChange(next);
    }
  };

  const handleUndoAutoFill = () => {
    if (localBanner) {
      onChange(localBanner.previous);
      setLocalBanner(null);
      return;
    }
    onUndoAutoFill?.();
  };

  const handleDismissAutoFill = () => {
    setLocalBanner(null);
    onDismissAutoFill?.();
  };

  const toggleCategory = (handle: string) => {
    const exists = value.categoryHandles.includes(handle);
    const nextHandles = exists
      ? value.categoryHandles.filter((h) => h !== handle)
      : [...value.categoryHandles, handle];
    onChange({ ...value, categoryHandles: nextHandles });
  };

  const acceptRecommendedCategory = (handle: string, replace = true) => {
    if (replace) {
      onChange({ ...value, categoryHandles: [handle] });
    } else if (!value.categoryHandles.includes(handle)) {
      onChange({ ...value, categoryHandles: [...value.categoryHandles, handle] });
    }
  };

  const handleCopyHelpQuestion = async () => {
    const prompt = buildCategoryHelpPrompt(productName, socialCaption);
    try {
      await navigator.clipboard.writeText(prompt);
      setCopiedQuestion(true);
      window.setTimeout(() => setCopiedQuestion(false), 2600);
    } catch {
      // Fallback ignored cleanly
    }
  };

  const addColor = (raw: string) => {
    const trimmed = raw.trim();
    if (!trimmed) return;
    if (value.colors.includes(trimmed)) {
      setColorInput('');
      return;
    }
    onChange({ ...value, colors: [...value.colors, trimmed] });
    setColorInput('');
  };

  const togglePresetColor = (color: string) => {
    if (value.colors.includes(color)) {
      onChange({ ...value, colors: value.colors.filter((c) => c !== color) });
    } else {
      onChange({ ...value, colors: [...value.colors, color] });
    }
  };

  const removeColor = (color: string) => {
    onChange({ ...value, colors: value.colors.filter((c) => c !== color) });
  };

  const currentSetSizes = value.setSizes ?? [];

  const addSetSizesFromInput = (raw: string) => {
    const parsed = parseSetSizesInput(raw);
    if (parsed.length === 0) return;
    const next = [...currentSetSizes];
    for (const s of parsed) {
      if (!next.includes(s)) next.push(s);
    }
    onChange({ ...value, setSizes: next });
    setSetSizeInput('');
  };

  const togglePresetSetSize = (size: string) => {
    if (currentSetSizes.includes(size)) {
      onChange({ ...value, setSizes: currentSetSizes.filter((s) => s !== size) });
    } else {
      onChange({ ...value, setSizes: [...currentSetSizes, size] });
    }
  };

  const removeSetSize = (size: string) => {
    onChange({ ...value, setSizes: currentSetSizes.filter((s) => s !== size) });
  };

  const importDetectedSizesAsSetSizes = () => {
    const cleaned = Array.from(
      new Set(suggestion.detectedSizes.map((s) => normalizeSetSizeToken(s)).filter(Boolean)),
    );
    if (cleaned.length === 0) return;
    onChange({ ...value, setSizes: cleaned });
  };

  const removeSpec = (label: string) => {
    onChange({
      ...value,
      specs: (value.specs ?? []).filter((s) => s.label !== label),
    });
  };

  const setPricingMode = (mode: PricingMode) => {
    if (mode === value.pricingMode) return;
    if (mode === 'variants' && value.variants.length === 0) {
      // Pre-populate rows from detected sizes if available!
      const initialVariants: StoreVariantInput[] =
        suggestion.detectedSizes.length > 0
          ? suggestion.detectedSizes.map((size) => ({
              id: makeVariantId(),
              size,
              price: 0,
            }))
          : [
              {
                id: makeVariantId(),
                size: '',
                price: value.basePrice ?? 0,
              },
            ];
      onChange({ ...value, pricingMode: mode, variants: initialVariants });
      return;
    }
    onChange({ ...value, pricingMode: mode });
  };

  const importDetectedSizesAsVariants = () => {
    if (suggestion.detectedSizes.length === 0) return;
    const existingBySize = new Map(value.variants.map((v) => [v.size.trim(), v]));
    const nextVariants: StoreVariantInput[] = suggestion.detectedSizes.map((size) => {
      const existing = existingBySize.get(size);
      return existing ?? { id: makeVariantId(), size, price: 0 };
    });
    onChange({ ...value, pricingMode: 'variants', variants: nextVariants });
  };

  const setQuickDiscount = (mode: DiscountMode, percent?: number) => {
    if (mode === 'none') {
      setCustomDiscountOpen(false);
      onChange({ ...value, discountMode: 'none' });
      return;
    }
    if (mode === 'unified' && percent !== undefined) {
      setCustomDiscountOpen(false);
      onChange({ ...value, discountMode: 'unified', unifiedDiscountPercent: percent });
      return;
    }
    if (mode === 'unified') {
      setCustomDiscountOpen(true);
      onChange({
        ...value,
        discountMode: 'unified',
        unifiedDiscountPercent: value.unifiedDiscountPercent ?? 15,
      });
      return;
    }
    setCustomDiscountOpen(false);
    onChange({ ...value, discountMode: 'per_variant' });
  };

  const addVariantRow = () => {
    const nextVariant: StoreVariantInput = {
      id: makeVariantId(),
      size: '',
      price: 0,
    };
    onChange({ ...value, variants: [...value.variants, nextVariant] });
  };

  const updateVariantRow = (id: string, patch: Partial<StoreVariantInput>) => {
    onChange({
      ...value,
      variants: value.variants.map((v) => (v.id === id ? { ...v, ...patch } : v)),
    });
  };

  const removeVariantRow = (id: string) => {
    onChange({
      ...value,
      variants: value.variants.filter((v) => v.id !== id),
    });
  };

  const parseNumericInput = (raw: string): number | undefined => {
    const cleaned = raw.trim();
    if (!cleaned) return undefined;
    const num = Number(cleaned);
    if (!Number.isFinite(num) || num < 0) return undefined;
    return num;
  };

  const singleBase = value.basePrice ?? 0;
  const singleFinal = getSingleFinalPrice(value);
  const singleDiscountPct = computeDiscountPercent(singleBase, singleFinal);

  const selectedCategoryObjects = value.categoryHandles
    .map((h) => getStoreCategory(h))
    .filter((c): c is NonNullable<typeof c> => Boolean(c));

  const showImportSizesButton =
    value.pricingMode === 'variants' &&
    suggestion.detectedSizes.length > 0 &&
    !suggestion.detectedSizes.every((s) => value.variants.some((v) => v.size.trim() === s));

  const normalizedDetectedSetSizes = useMemo(
    () =>
      Array.from(
        new Set(suggestion.detectedSizes.map((s) => normalizeSetSizeToken(s)).filter(Boolean)),
      ),
    [suggestion.detectedSizes],
  );

  const showImportSetSizesButton =
    value.pricingMode === 'single' &&
    normalizedDetectedSetSizes.length > 0 &&
    currentSetSizes.length === 0;

  return (
    <div className="space-y-4">
      {/* Smart Auto-Fill Confirmation or Manual Sync Bar */}
      {activeBannerFields ? (
        <div className="px-3.5 py-2.5 rounded-2xl bg-emerald-50/80 border border-emerald-200/80 text-emerald-950 text-xs flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Sparkles className="w-4 h-4 text-emerald-700 shrink-0" />
            <span className="font-semibold">
              جهّزت لك تلقائياً ({activeBannerFields.join('، ')}) من نص السوشيال —{' '}
              <strong>فقط اكتب السعر واحفظ!</strong>
            </span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleUndoAutoFill}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-emerald-200 text-emerald-800 hover:bg-emerald-100/60 text-[11px] font-bold transition-colors"
            >
              <RotateCcw className="w-3 h-3" />
              <span>تراجع</span>
            </button>
            <button
              type="button"
              onClick={handleDismissAutoFill}
              aria-label="إغلاق التنبيه"
              className="p-1 rounded-lg text-emerald-700/70 hover:text-emerald-900"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      ) : missingSuggestionsCount > 0 ? (
        <div className="px-3.5 py-2.5 rounded-2xl bg-stone-100 border border-stone-200/90 text-xs flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-stone-700 font-semibold">
            <Wand2 className="w-4 h-4 text-zinc-800 shrink-0" />
            <span>
              يوجد {missingSuggestionsCount.toLocaleString('ar-EG')} خانات يمكن تعبئتها تلقائياً من
              نص السوشيال
            </span>
          </div>
          <button
            type="button"
            onClick={handleApplyAllSuggestions}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#18181B] hover:bg-zinc-800 text-white text-[11px] font-bold transition-colors"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>تعبئة تلقائية ذكية</span>
          </button>
        </div>
      ) : null}

      {/* 1. PRICE & DISCOUNT (Primary Focus — Fast 5-second step!) */}
      <div className="bg-white rounded-2xl border border-stone-200/80 p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <label className="text-sm font-extrabold text-zinc-900">
              السعر في المتجر <span className="text-[#EA580C]">*</span>
            </label>
            {suggestion.isSetProduct && value.pricingMode === 'single' && (
              <p className="text-[11px] text-stone-500 mt-0.5">
                هذا المنتج طقم كامل — اكتب سعر الطقم مباشرة أو بدّل لمقاسات متعددة إذا كان يُباع
                بالقطعة
              </p>
            )}
          </div>
          <div className="inline-grid grid-cols-2 gap-1 p-1 rounded-xl bg-stone-100">
            <button
              type="button"
              onClick={() => setPricingMode('single')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                value.pricingMode === 'single'
                  ? 'bg-white text-zinc-900 shadow-2xs'
                  : 'text-stone-600 hover:text-zinc-900'
              }`}
            >
              سعر واحد (طقم / منتج)
            </button>
            <button
              type="button"
              onClick={() => setPricingMode('variants')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                value.pricingMode === 'variants'
                  ? 'bg-white text-zinc-900 shadow-2xs'
                  : 'text-stone-600 hover:text-zinc-900'
              }`}
            >
              كل مقاس بسعر
            </button>
          </div>
        </div>

        {/* Single Pricing Inputs */}
        {value.pricingMode === 'single' ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
            <div>
              <label className="block text-xs font-bold text-stone-600 mb-1.5">
                السعر الأصلي (بالجنيه)
              </label>
              <input
                type="number"
                min={1}
                step="any"
                dir="ltr"
                value={value.basePrice ?? ''}
                onChange={(e) =>
                  onChange({ ...value, basePrice: parseNumericInput(e.target.value) })
                }
                placeholder="مثال: 1450"
                className="w-full rounded-xl border border-stone-200 bg-stone-50/70 focus:bg-white px-3.5 py-2.5 text-base font-mono font-extrabold text-zinc-900 focus:outline-none focus:ring-2 focus:ring-zinc-900/15 focus:border-zinc-900"
              />
            </div>

            {value.discountMode === 'per_variant' && (
              <div>
                <label className="block text-xs font-bold text-stone-600 mb-1.5">
                  السعر بعد الخصم (بالجنيه)
                </label>
                <input
                  type="number"
                  min={1}
                  step="any"
                  dir="ltr"
                  value={value.singleSalePrice ?? ''}
                  onChange={(e) =>
                    onChange({ ...value, singleSalePrice: parseNumericInput(e.target.value) })
                  }
                  placeholder="مثال: 1250"
                  className="w-full rounded-xl border border-stone-200 bg-stone-50/70 focus:bg-white px-3.5 py-2.5 text-base font-mono font-extrabold text-zinc-900 focus:outline-none focus:ring-2 focus:ring-zinc-900/15 focus:border-zinc-900"
                />
              </div>
            )}

            {singleBase > 0 && (
              <div className="sm:col-span-2 px-3.5 py-2.5 rounded-xl bg-emerald-50/70 border border-emerald-200/70 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-bold text-emerald-900">السعر الظاهر للعميل في المتجر:</span>
                <div className="flex items-center gap-2">
                  {singleFinal < singleBase && (
                    <span dir="ltr" className="text-stone-400 line-through font-mono font-bold">
                      {Math.round(singleBase).toLocaleString('en-US')} ج
                    </span>
                  )}
                  <span dir="ltr" className="text-sm font-black text-emerald-800 font-mono">
                    {Math.round(singleFinal).toLocaleString('en-US')} ج
                  </span>
                  {singleDiscountPct > 0 && (
                    <span
                      dir="ltr"
                      className="px-2 py-0.5 rounded-md bg-emerald-700 text-white text-[11px] font-bold"
                    >
                      -{singleDiscountPct}%
                    </span>
                  )}
                </div>
              </div>
            )}

            {/* Included Set Sizes (for multi-piece sets sold together at one price) */}
            <div className="sm:col-span-2 pt-3 border-t border-stone-100 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <label className="inline-flex items-center gap-1.5 text-xs font-extrabold text-zinc-900">
                    <Ruler className="w-3.5 h-3.5 text-[#EA580C]" />
                    <span>مقاسات القطع داخل الطقم</span>
                    <span className="text-[11px] font-semibold text-stone-400">
                      (اختياري — تُباع معاً بسعر واحد)
                    </span>
                  </label>
                  <p className="text-[11px] text-stone-500 mt-0.5">
                    تظهر للعميل في مواصفات وتفاصيل الطقم على المتجر بدون تقسيم السعر.
                  </p>
                </div>
                {currentSetSizes.length > 0 && (
                  <span className="px-2 py-0.5 rounded-lg bg-amber-50 border border-amber-200/80 text-amber-900 text-[11px] font-bold">
                    {formatSetSizesSummary(currentSetSizes)}
                  </span>
                )}
              </div>

              {showImportSetSizesButton && (
                <button
                  type="button"
                  onClick={importDetectedSizesAsSetSizes}
                  className="w-full px-3 py-2 rounded-xl bg-amber-50/70 hover:bg-amber-50 border border-amber-200/90 text-amber-950 text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors"
                >
                  <Sparkles className="w-3.5 h-3.5 text-[#EA580C]" />
                  <span>
                    استيراد مقاسات الطقم من النص ({normalizedDetectedSetSizes.join('، ')})
                  </span>
                </button>
              )}

              {currentSetSizes.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {currentSetSizes.map((size) => (
                    <span
                      key={size}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#18181B] text-white text-xs font-bold"
                    >
                      <span>{size}</span>
                      <button
                        type="button"
                        onClick={() => removeSetSize(size)}
                        aria-label={`حذف المقاس ${size}`}
                        className="p-0.5 rounded-full hover:bg-white/20"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                </div>
              )}

              <div className="flex items-center gap-2">
                <input
                  type="text"
                  dir="rtl"
                  value={setSizeInput}
                  onChange={(e) => setSetSizeInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      addSetSizesFromInput(setSizeInput);
                    }
                  }}
                  placeholder="اكتب مقاساً أو عدة مقاسات دفعة واحدة (مثال: 24 28 32 أو 1.5 لتر)..."
                  className="flex-1 rounded-xl border border-stone-200 bg-stone-50/70 focus:bg-white px-3 py-2 text-xs sm:text-sm text-zinc-900 focus:outline-none focus:border-zinc-900"
                />
                <button
                  type="button"
                  onClick={() => addSetSizesFromInput(setSizeInput)}
                  className="px-3.5 py-2 rounded-xl bg-[#18181B] hover:bg-zinc-800 text-white text-xs font-bold shrink-0"
                >
                  إضافة
                </button>
              </div>

              <div className="flex flex-wrap gap-1">
                {QUICK_SET_SIZE_PRESETS.map((preset) => {
                  const active = currentSetSizes.includes(preset);
                  return (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => togglePresetSetSize(preset)}
                      className={`px-2 py-0.5 rounded-lg text-[11px] font-semibold border transition-colors ${
                        active
                          ? 'bg-[#18181B] border-[#18181B] text-white'
                          : 'bg-white border-stone-200 text-stone-600 hover:border-stone-400'
                      }`}
                    >
                      {active ? `✓ ${preset}` : `+ ${preset}`}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        ) : (
          /* Variants Pricing */
          <div className="space-y-2.5">
            {showImportSizesButton && (
              <button
                type="button"
                onClick={importDetectedSizesAsVariants}
                className="w-full px-3.5 py-2 rounded-xl bg-stone-100 hover:bg-stone-200/70 border border-stone-200 text-zinc-900 text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors"
              >
                <Sparkles className="w-3.5 h-3.5 text-[#EA580C]" />
                <span>
                  استيراد المقاسات المكتشفة من النص ({suggestion.detectedSizes.join('، ')})
                </span>
              </button>
            )}

            {value.variants.map((variant, idx) => {
              const finalPrice = getVariantFinalPrice(
                variant,
                value.discountMode,
                value.unifiedDiscountPercent,
              );
              const pct = computeDiscountPercent(variant.price, finalPrice);
              return (
                <div
                  key={variant.id}
                  className="p-2.5 rounded-xl bg-stone-50/90 border border-stone-200/80 grid grid-cols-12 gap-2 items-center"
                >
                  <div
                    className={
                      value.discountMode === 'per_variant'
                        ? 'col-span-12 sm:col-span-4'
                        : 'col-span-12 sm:col-span-5'
                    }
                  >
                    <input
                      type="text"
                      dir="rtl"
                      value={variant.size}
                      onChange={(e) => updateVariantRow(variant.id, { size: e.target.value })}
                      placeholder={`المقاس (مثال: مقاس ${20 + idx * 4} سم)`}
                      className="w-full rounded-lg border border-stone-200 bg-white px-3 py-2 text-sm text-zinc-900 focus:outline-none focus:border-zinc-900"
                    />
                  </div>

                  <div
                    className={
                      value.discountMode === 'per_variant'
                        ? 'col-span-5 sm:col-span-3'
                        : 'col-span-6 sm:col-span-3'
                    }
                  >
                    <input
                      type="number"
                      min={1}
                      step="any"
                      dir="ltr"
                      value={variant.price > 0 ? variant.price : ''}
                      onChange={(e) =>
                        updateVariantRow(variant.id, {
                          price: parseNumericInput(e.target.value) ?? 0,
                        })
                      }
                      placeholder="السعر (ج)"
                      className="w-full rounded-lg border border-stone-200 bg-white px-3 py-2 text-sm font-mono font-bold text-zinc-900 focus:outline-none focus:border-zinc-900"
                    />
                  </div>

                  {value.discountMode === 'per_variant' ? (
                    <div className="col-span-5 sm:col-span-3">
                      <input
                        type="number"
                        min={1}
                        step="any"
                        dir="ltr"
                        value={variant.salePrice ?? ''}
                        onChange={(e) =>
                          updateVariantRow(variant.id, {
                            salePrice: parseNumericInput(e.target.value),
                          })
                        }
                        placeholder="بعد الخصم (ج)"
                        className="w-full rounded-lg border border-stone-200 bg-white px-3 py-2 text-sm font-mono font-bold text-zinc-900 focus:outline-none focus:border-zinc-900"
                      />
                    </div>
                  ) : (
                    <div className="col-span-4 sm:col-span-3 flex items-center justify-end gap-1.5 px-1">
                      {variant.price > 0 && finalPrice < variant.price ? (
                        <>
                          <span
                            dir="ltr"
                            className="text-xs font-extrabold text-emerald-700 font-mono"
                          >
                            {Math.round(finalPrice).toLocaleString('en-US')} ج
                          </span>
                          {pct > 0 && (
                            <span
                              dir="ltr"
                              className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-bold"
                            >
                              -{pct}%
                            </span>
                          )}
                        </>
                      ) : variant.price > 0 ? (
                        <span dir="ltr" className="text-xs font-bold text-stone-500 font-mono">
                          {Math.round(variant.price).toLocaleString('en-US')} ج
                        </span>
                      ) : (
                        <span className="text-xs text-stone-400">—</span>
                      )}
                    </div>
                  )}

                  <div
                    className={
                      value.discountMode === 'per_variant'
                        ? 'col-span-2 sm:col-span-2 flex items-center justify-end gap-1'
                        : 'col-span-2 sm:col-span-1 flex justify-end'
                    }
                  >
                    {value.discountMode === 'per_variant' && pct > 0 && (
                      <span
                        dir="ltr"
                        className="hidden sm:inline px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-bold"
                      >
                        -{pct}%
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => removeVariantRow(variant.id)}
                      aria-label="حذف المقاس"
                      title="حذف المقاس"
                      className="p-2 rounded-lg text-stone-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}

            <button
              type="button"
              onClick={addVariantRow}
              className="w-full py-2 px-3 rounded-xl border border-dashed border-stone-300 bg-stone-50/70 hover:bg-stone-100 text-stone-700 text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>إضافة مقاس جديد</span>
            </button>
          </div>
        )}

        {/* Quick 1-Click Discount Chips */}
        <div className="pt-3 border-t border-stone-100 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-stone-600">
              <Percent className="w-3.5 h-3.5 text-stone-400" />
              <span>خصم سريع</span>
            </span>

            <div className="flex flex-wrap gap-1">
              <button
                type="button"
                onClick={() => setQuickDiscount('none')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all ${
                  value.discountMode === 'none'
                    ? 'bg-[#18181B] text-white'
                    : 'bg-stone-50 text-stone-600 border border-stone-200 hover:text-zinc-900'
                }`}
              >
                بدون
              </button>

              {QUICK_DISCOUNT_PERCENTS.map((pct) => {
                const active =
                  value.discountMode === 'unified' &&
                  !customDiscountOpen &&
                  value.unifiedDiscountPercent === pct;
                return (
                  <button
                    key={pct}
                    type="button"
                    onClick={() => setQuickDiscount('unified', pct)}
                    dir="ltr"
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all ${
                      active
                        ? 'bg-[#18181B] text-white'
                        : 'bg-stone-50 text-stone-600 border border-stone-200 hover:text-zinc-900'
                    }`}
                  >
                    -{pct}%
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => setQuickDiscount('unified')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all ${
                  value.discountMode === 'unified' && customDiscountOpen
                    ? 'bg-[#18181B] text-white'
                    : 'bg-stone-50 text-stone-600 border border-stone-200 hover:text-zinc-900'
                }`}
              >
                نسبة مخصصة
              </button>

              <button
                type="button"
                onClick={() => setQuickDiscount('per_variant')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all ${
                  value.discountMode === 'per_variant'
                    ? 'bg-[#18181B] text-white'
                    : 'bg-stone-50 text-stone-600 border border-stone-200 hover:text-zinc-900'
                }`}
              >
                {value.pricingMode === 'variants' ? 'سعر لكل مقاس' : 'سعر بعد الخصم'}
              </button>
            </div>
          </div>

          {value.discountMode === 'unified' && customDiscountOpen && (
            <div className="flex flex-wrap items-center gap-2 pt-0.5">
              <label className="text-xs font-semibold text-stone-600 shrink-0">
                نسبة الخصم (%):
              </label>
              <div className="relative w-24">
                <input
                  type="number"
                  min={1}
                  max={99}
                  step="1"
                  dir="ltr"
                  value={value.unifiedDiscountPercent ?? ''}
                  onChange={(e) => {
                    const parsed = parseNumericInput(e.target.value);
                    onChange({
                      ...value,
                      unifiedDiscountPercent: parsed ? Math.min(99, parsed) : undefined,
                    });
                  }}
                  placeholder="15"
                  className="w-full rounded-xl border border-stone-200 bg-white px-3 py-1.5 text-sm font-mono font-bold text-zinc-900 focus:outline-none focus:border-zinc-900"
                />
                <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs font-bold text-stone-400 pointer-events-none">
                  %
                </span>
              </div>
              <span className="text-[11px] text-stone-500">
                {value.pricingMode === 'variants'
                  ? 'يُطبّق تلقائياً على كل المقاسات'
                  : 'يُحسب السعر النهائي تلقائياً'}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* 2. STORE CATEGORIES + INSTANT ZERO-COST CATEGORY ADVISOR */}
      <div className="bg-white rounded-2xl border border-stone-200/80 p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label className="text-sm font-extrabold text-zinc-900">
            المجموعة في المتجر <span className="text-[#EA580C]">*</span>
          </label>

          <button
            type="button"
            onClick={() => setAdvisorOpen((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold transition-all ${
              advisorOpen
                ? 'bg-[#18181B] border-[#18181B] text-white'
                : 'bg-stone-50 hover:bg-stone-100 border-stone-200 text-zinc-800'
            }`}
          >
            <HelpCircle className="w-3.5 h-3.5" />
            <span>أي مجموعة تناسب هذا المنتج؟</span>
          </button>
        </div>

        {/* Inline Instant Category Advisor (0 Quota / 0 AI Cost) */}
        {advisorOpen && (
          <div className="rounded-xl bg-stone-50 border border-stone-200/90 p-3.5 space-y-2.5 text-xs">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-start gap-2 min-w-0">
                <Sparkles className="w-4 h-4 text-[#EA580C] shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="font-bold text-zinc-900 leading-relaxed">
                    {suggestion.explanation}
                  </p>
                  <p className="text-[11px] text-stone-500">
                    تحليل فوري مجاني داخل المتصفح — لا يستهلك أي ليميت أو باقة.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setAdvisorOpen(false)}
                aria-label="إغلاق الاقتراح"
                className="p-1 rounded-lg text-stone-400 hover:text-zinc-900 shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              {suggestion.primaryCategory && (
                <button
                  type="button"
                  onClick={() => {
                    acceptRecommendedCategory(suggestion.primaryCategory!.handle, true);
                    setAdvisorOpen(false);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#18181B] hover:bg-zinc-800 text-white text-xs font-bold transition-colors"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>
                    {value.categoryHandles.includes(suggestion.primaryCategory.handle)
                      ? `مختارة بالفعل: ${suggestion.primaryCategory.label}`
                      : `اعتماد: ${suggestion.primaryCategory.label}`}
                  </span>
                </button>
              )}

              {suggestion.secondaryCategories.map((sec) => {
                const already = value.categoryHandles.includes(sec.handle);
                return (
                  <button
                    key={sec.handle}
                    type="button"
                    onClick={() => acceptRecommendedCategory(sec.handle, false)}
                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border text-[11px] font-bold transition-colors ${
                      already
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                        : 'bg-white border-stone-200 text-stone-700 hover:border-zinc-400'
                    }`}
                  >
                    {already ? <Check className="w-3 h-3" /> : <Plus className="w-3 h-3" />}
                    <span>إضافة: {sec.label}</span>
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => void handleCopyHelpQuestion()}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-stone-200 bg-white hover:bg-stone-100 text-stone-600 text-[11px] font-bold transition-colors mr-auto"
              >
                {copiedQuestion ? (
                  <>
                    <Check className="w-3 h-3 text-emerald-700" />
                    <span className="text-emerald-700">تم النسخ — الصقه في المحادثة</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3 h-3" />
                    <span>نسخ سؤال للمساعد</span>
                  </>
                )}
              </button>
            </div>
          </div>
        )}

        {/* 8 Pure Product Category Chips */}
        <div className="flex flex-wrap gap-1.5">
          {STORE_CATEGORIES.map((cat) => {
            const selected = value.categoryHandles.includes(cat.handle);
            const isRecommended = suggestion.primaryCategory?.handle === cat.handle;
            return (
              <button
                key={cat.handle}
                type="button"
                title={cat.hint}
                onClick={() => toggleCategory(cat.handle)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold transition-all ${
                  selected
                    ? 'bg-[#18181B] border-[#18181B] text-white'
                    : isRecommended
                      ? 'bg-amber-50/70 hover:bg-amber-50 border-amber-300/90 text-zinc-900'
                      : 'bg-stone-50 hover:bg-stone-100 border-stone-200/90 text-stone-700'
                }`}
              >
                {selected && <Check className="w-3.5 h-3.5 shrink-0" />}
                <span>{cat.label}</span>
                {isRecommended && !selected && (
                  <span className="text-[10px] font-extrabold text-[#EA580C]">مقترح</span>
                )}
              </button>
            );
          })}
        </div>

        {/* Concise scope reminder for chosen category */}
        {selectedCategoryObjects.length > 0 && (
          <p className="text-[11px] text-stone-500 leading-relaxed">
            {selectedCategoryObjects.map((c) => `${c.label}: ${c.hint}`).join(' • ')}
          </p>
        )}
      </div>

      {/* 3. COLLAPSIBLE SMART SUMMARY FOR COLORS, SPECS, MATERIALS, SKU, BADGE & PUBLISH STATUS */}
      <div className="bg-white rounded-2xl border border-stone-200/80 overflow-hidden">
        <button
          type="button"
          onClick={() => setDetailsOpen((prev) => !prev)}
          className="w-full p-4 sm:p-5 flex items-start justify-between gap-3 text-right hover:bg-stone-50/60 transition-colors"
        >
          <div className="space-y-2 min-w-0">
            <div className="flex items-center gap-2">
              <SlidersHorizontal className="w-4 h-4 text-stone-500 shrink-0" />
              <span className="text-sm font-extrabold text-zinc-900">
                تفاصيل إضافية للمتجر (الألوان، الخامة، المواصفات، حالة النشر)
              </span>
            </div>

            {/* Clean 1-line summary pills so the user sees everything at a glance */}
            <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold">
              <span className="px-2 py-0.5 rounded-lg bg-stone-100 text-stone-700">
                {value.colors.length > 0
                  ? `الألوان: ${value.colors.join('، ')}`
                  : 'الألوان: غير محددة'}
              </span>
              {value.pricingMode === 'single' && currentSetSizes.length > 0 && (
                <span className="px-2 py-0.5 rounded-lg bg-amber-50 text-amber-900">
                  مقاسات الطقم: {currentSetSizes.join('، ')}
                </span>
              )}
              {value.materials && (
                <span className="px-2 py-0.5 rounded-lg bg-stone-100 text-stone-700">
                  الخامة: {value.materials}
                </span>
              )}
              {value.vendor && (
                <span className="px-2 py-0.5 rounded-lg bg-stone-100 text-stone-700">
                  الماركة: {value.vendor}
                </span>
              )}
              {value.sku && (
                <span dir="ltr" className="px-2 py-0.5 rounded-lg bg-stone-100 text-stone-700 font-mono">
                  {value.sku}
                </span>
              )}
              {(value.specs?.length ?? 0) > 0 && (
                <span className="px-2 py-0.5 rounded-lg bg-emerald-50 text-emerald-800">
                  {value.specs!.length.toLocaleString('ar-EG')} مواصفات جاهزة
                </span>
              )}
              <span className="px-2 py-0.5 rounded-lg bg-stone-100 text-stone-600">
                {value.storeStatus === 'published' ? 'نشر مباشر' : 'مسودة للمراجعة'}
              </span>
            </div>
          </div>

          <span className="inline-flex items-center gap-1 text-xs font-bold text-stone-500 shrink-0 mt-0.5">
            <span>{detailsOpen ? 'إخفاء' : 'تعديل'}</span>
            {detailsOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </span>
        </button>

        {detailsOpen && (
          <div className="px-4 sm:px-5 pb-5 pt-2 border-t border-stone-100 space-y-5">
            {/* Colors */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <label className="inline-flex items-center gap-1.5 text-xs font-extrabold text-zinc-900">
                  <Palette className="w-3.5 h-3.5 text-stone-500" />
                  <span>الألوان المتاحة</span>
                </label>
                {value.colors.length > 0 && (
                  <span className="text-[11px] font-semibold text-stone-500">
                    {value.colors.length.toLocaleString('ar-EG')} لون محدد
                  </span>
                )}
              </div>

              {value.colors.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {value.colors.map((color) => (
                    <span
                      key={color}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#18181B] text-white text-xs font-bold"
                    >
                      <span>{color}</span>
                      <button
                        type="button"
                        onClick={() => removeColor(color)}
                        aria-label={`حذف اللون ${color}`}
                        className="p-0.5 rounded-full hover:bg-white/20"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                </div>
              )}

              <div className="flex items-center gap-2">
                <input
                  type="text"
                  dir="rtl"
                  value={colorInput}
                  onChange={(e) => setColorInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      addColor(colorInput);
                    }
                  }}
                  placeholder="اكتب لوناً جديداً ثم اضغط إضافة..."
                  className="flex-1 rounded-xl border border-stone-200 bg-stone-50/70 focus:bg-white px-3 py-2 text-sm text-zinc-900 focus:outline-none focus:border-zinc-900"
                />
                <button
                  type="button"
                  onClick={() => addColor(colorInput)}
                  className="px-3.5 py-2 rounded-xl bg-[#18181B] hover:bg-zinc-800 text-white text-xs font-bold shrink-0"
                >
                  إضافة
                </button>
              </div>

              <div className="flex flex-wrap gap-1">
                {STORE_COLOR_PRESETS.map((preset) => {
                  const active = value.colors.includes(preset);
                  return (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => togglePresetColor(preset)}
                      className={`px-2 py-0.5 rounded-lg text-[11px] font-semibold border transition-colors ${
                        active
                          ? 'bg-[#18181B] border-[#18181B] text-white'
                          : 'bg-white border-stone-200 text-stone-600 hover:border-stone-400'
                      }`}
                    >
                      {active ? `✓ ${preset}` : `+ ${preset}`}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Materials, Brand, SKU, Badge */}
            <div className="pt-3 border-t border-stone-100 grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-stone-600 mb-1">الخامة</label>
                <input
                  type="text"
                  dir="rtl"
                  value={value.materials ?? ''}
                  onChange={(e) => onChange({ ...value, materials: e.target.value })}
                  placeholder="تيتانيوم / جرانيت..."
                  className="w-full rounded-xl border border-stone-200 bg-stone-50/70 focus:bg-white px-3 py-2 text-sm text-zinc-900 focus:outline-none focus:border-zinc-900"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-600 mb-1">الماركة</label>
                <input
                  type="text"
                  dir="rtl"
                  value={value.vendor ?? ''}
                  onChange={(e) => onChange({ ...value, vendor: e.target.value })}
                  placeholder="مثال: أرشيا بلس"
                  className="w-full rounded-xl border border-stone-200 bg-stone-50/70 focus:bg-white px-3 py-2 text-sm text-zinc-900 focus:outline-none focus:border-zinc-900"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-600 mb-1">كود المنتج (SKU)</label>
                <input
                  type="text"
                  dir="ltr"
                  value={value.sku ?? ''}
                  onChange={(e) => onChange({ ...value, sku: e.target.value })}
                  placeholder="KZ-PAN-AR03"
                  className="w-full rounded-xl border border-stone-200 bg-stone-50/70 focus:bg-white px-3 py-2 text-sm font-mono text-zinc-900 focus:outline-none focus:border-zinc-900"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-600 mb-1">شارة مميزة</label>
                <input
                  type="text"
                  dir="rtl"
                  value={value.badge ?? ''}
                  onChange={(e) => onChange({ ...value, badge: e.target.value })}
                  placeholder="جديد / عرض خاص..."
                  className="w-full rounded-xl border border-stone-200 bg-stone-50/70 focus:bg-white px-3 py-2 text-sm text-zinc-900 focus:outline-none focus:border-zinc-900"
                />
                <div className="flex flex-wrap gap-1 mt-1.5">
                  {STORE_BADGE_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() =>
                        onChange({ ...value, badge: value.badge === preset ? '' : preset })
                      }
                      className={`px-2 py-0.5 rounded-lg text-[10.5px] font-semibold border transition-colors ${
                        value.badge === preset
                          ? 'bg-[#18181B] border-[#18181B] text-white'
                          : 'bg-white border-stone-200 text-stone-600 hover:border-stone-400'
                      }`}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Auto-Extracted Structured Specs Preview */}
            {(value.specs?.length ?? 0) > 0 && (
              <div className="pt-3 border-t border-stone-100 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-zinc-900">
                    جدول المواصفات (يُرسل تلقائياً لصفحة المنتج في المتجر)
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {value.specs!.map((spec) => (
                    <span
                      key={spec.label}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-stone-100 text-stone-800 text-[11px]"
                    >
                      <strong className="font-bold text-zinc-900">{spec.label}:</strong>
                      <span>{spec.value}</span>
                      <button
                        type="button"
                        onClick={() => removeSpec(spec.label)}
                        aria-label={`حذف ${spec.label}`}
                        className="text-stone-400 hover:text-rose-600"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Store Publish Status */}
            <div className="pt-3 border-t border-stone-100 space-y-2">
              <label className="block text-xs font-extrabold text-zinc-900">
                حالة الإرسال للمتجر
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => onChange({ ...value, storeStatus: 'draft' })}
                  className={`p-3 rounded-xl border text-right transition-all ${
                    value.storeStatus === 'draft'
                      ? 'border-zinc-900 bg-stone-50 text-zinc-900'
                      : 'border-stone-200 bg-white hover:bg-stone-50/60 text-stone-600'
                  }`}
                >
                  <span className="block text-xs font-extrabold">
                    حفظ كمسودة للمراجعة (موصى به)
                  </span>
                  <span className="block text-[11px] text-stone-500 mt-0.5">
                    تظهر في لوحة المتجر للمراجعة قبل الظهور للعملاء
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => onChange({ ...value, storeStatus: 'published' })}
                  className={`p-3 rounded-xl border text-right transition-all ${
                    value.storeStatus === 'published'
                      ? 'border-zinc-900 bg-stone-50 text-zinc-900'
                      : 'border-stone-200 bg-white hover:bg-stone-50/60 text-stone-600'
                  }`}
                >
                  <span className="block text-xs font-extrabold">نشر مباشر على المتجر</span>
                  <span className="block text-[11px] text-stone-500 mt-0.5">
                    يظهر المنتج للعملاء على المتجر فور إرساله
                  </span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
