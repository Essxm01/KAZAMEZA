import {
  Check,
  ChevronDown,
  ChevronUp,
  Palette,
  Percent,
  Plus,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import { useState } from 'react';
import {
  STORE_BADGE_PRESETS,
  STORE_CATEGORIES,
  STORE_COLOR_PRESETS,
} from '../constants/storeCategories';
import type { DiscountMode, PricingMode, StoreProductData, StoreVariantInput } from '../types';
import {
  computeDiscountPercent,
  getSingleFinalPrice,
  getVariantFinalPrice,
} from '../utils/storeUtils';

interface StoreDataEditorSectionProps {
  value: StoreProductData;
  onChange: (next: StoreProductData) => void;
}

function makeVariantId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `var-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

export function StoreDataEditorSection({ value, onChange }: StoreDataEditorSectionProps) {
  const [colorInput, setColorInput] = useState('');
  const [extrasOpen, setExtrasOpen] = useState(
    Boolean(value.materials || value.sku || value.badge),
  );

  const toggleCategory = (handle: string) => {
    const exists = value.categoryHandles.includes(handle);
    const nextHandles = exists
      ? value.categoryHandles.filter((h) => h !== handle)
      : [...value.categoryHandles, handle];
    onChange({ ...value, categoryHandles: nextHandles });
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

  const setPricingMode = (mode: PricingMode) => {
    if (mode === value.pricingMode) return;
    if (mode === 'variants' && value.variants.length === 0) {
      onChange({
        ...value,
        pricingMode: mode,
        variants: [
          {
            id: makeVariantId(),
            size: '',
            price: value.basePrice ?? 0,
          },
        ],
      });
      return;
    }
    onChange({ ...value, pricingMode: mode });
  };

  const setDiscountMode = (mode: DiscountMode) => {
    onChange({ ...value, discountMode: mode });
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

  return (
    <div className="space-y-4">
      {/* 1. Store Categories (8 Real Categories) */}
      <div className="bg-white rounded-2xl border border-stone-200/80 p-4 sm:p-5 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <label className="text-sm font-extrabold text-zinc-900">
            القسم في المتجر <span className="text-[#EA580C]">*</span>
          </label>
          <span className="text-[11px] font-medium text-stone-500">
            اختر قسماً واحداً أو أكثر
          </span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {STORE_CATEGORIES.map((cat) => {
            const selected = value.categoryHandles.includes(cat.handle);
            return (
              <button
                key={cat.handle}
                type="button"
                onClick={() => toggleCategory(cat.handle)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold transition-all ${
                  selected
                    ? 'bg-[#18181B] border-[#18181B] text-white'
                    : 'bg-stone-50 hover:bg-stone-100 border-stone-200/90 text-stone-700'
                }`}
              >
                {selected && <Check className="w-3.5 h-3.5 shrink-0" />}
                <span>{cat.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. Pricing & Sizes */}
      <div className="bg-white rounded-2xl border border-stone-200/80 p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label className="text-sm font-extrabold text-zinc-900">
            التسعير والمقاسات <span className="text-[#EA580C]">*</span>
          </label>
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
              سعر واحد للمنتج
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
              مقاسات متعددة
            </button>
          </div>
        </div>

        {/* Discount Mode Bar */}
        <div className="rounded-xl bg-stone-50 border border-stone-200/70 p-3 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-stone-700">
              <Percent className="w-3.5 h-3.5 text-stone-500" />
              <span>الخصم</span>
            </span>

            <div className="flex flex-wrap gap-1">
              <button
                type="button"
                onClick={() => setDiscountMode('none')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all ${
                  value.discountMode === 'none'
                    ? 'bg-[#18181B] text-white'
                    : 'bg-white text-stone-600 border border-stone-200 hover:text-zinc-900'
                }`}
              >
                بدون خصم
              </button>
              <button
                type="button"
                onClick={() => setDiscountMode('unified')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all ${
                  value.discountMode === 'unified'
                    ? 'bg-[#18181B] text-white'
                    : 'bg-white text-stone-600 border border-stone-200 hover:text-zinc-900'
                }`}
              >
                {value.pricingMode === 'variants' ? 'خصم موحّد (%)' : 'نسبة خصم (%)'}
              </button>
              <button
                type="button"
                onClick={() => setDiscountMode('per_variant')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all ${
                  value.discountMode === 'per_variant'
                    ? 'bg-[#18181B] text-white'
                    : 'bg-white text-stone-600 border border-stone-200 hover:text-zinc-900'
                }`}
              >
                {value.pricingMode === 'variants' ? 'خصم منفصل لكل مقاس' : 'سعر بعد الخصم'}
              </button>
            </div>
          </div>

          {value.discountMode === 'unified' && (
            <div className="flex flex-wrap items-center gap-2 pt-1">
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
                  className="w-full rounded-xl border border-stone-200 bg-white px-3 py-1.5 text-sm font-mono font-bold text-zinc-900 focus:outline-none focus:ring-2 focus:ring-zinc-900/15 focus:border-zinc-900"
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

        {/* Single Pricing */}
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
                placeholder="مثال: 450"
                className="w-full rounded-xl border border-stone-200 bg-stone-50/70 focus:bg-white px-3.5 py-2.5 text-sm font-mono font-bold text-zinc-900 focus:outline-none focus:ring-2 focus:ring-zinc-900/15 focus:border-zinc-900"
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
                  placeholder="مثال: 390"
                  className="w-full rounded-xl border border-stone-200 bg-stone-50/70 focus:bg-white px-3.5 py-2.5 text-sm font-mono font-bold text-zinc-900 focus:outline-none focus:ring-2 focus:ring-zinc-900/15 focus:border-zinc-900"
                />
              </div>
            )}

            {singleBase > 0 && (
              <div className="sm:col-span-2 px-3.5 py-2.5 rounded-xl bg-emerald-50/70 border border-emerald-200/70 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-bold text-emerald-900">السعر النهائي في المتجر:</span>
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
                    <span dir="ltr" className="px-2 py-0.5 rounded-md bg-emerald-700 text-white text-[11px] font-bold">
                      -{singleDiscountPct}%
                    </span>
                  )}
                </div>
              </div>
            )}
          </div>
        ) : (
          /* Variants Pricing */
          <div className="space-y-2">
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
                      placeholder={`المقاس (مثال: مقاس ${20 + idx * 4})`}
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
                          <span dir="ltr" className="text-xs font-extrabold text-emerald-700 font-mono">
                            {Math.round(finalPrice).toLocaleString('en-US')} ج
                          </span>
                          {pct > 0 && (
                            <span dir="ltr" className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-bold">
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
                      <span dir="ltr" className="hidden sm:inline px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-bold">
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
      </div>

      {/* 3. Colors & Store Publish Status */}
      <div className="bg-white rounded-2xl border border-stone-200/80 p-4 sm:p-5 space-y-4">
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <label className="inline-flex items-center gap-1.5 text-sm font-extrabold text-zinc-900">
              <Palette className="w-4 h-4 text-stone-500" />
              <span>الألوان المتاحة (اختياري)</span>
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

        {/* Store Status */}
        <div className="pt-3 border-t border-stone-100 space-y-2">
          <label className="block text-sm font-extrabold text-zinc-900">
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
              <span className="block text-xs font-extrabold">حفظ كمسودة للمراجعة (موصى به)</span>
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

        {/* Collapsible Optional Extras */}
        <div className="pt-3 border-t border-stone-100">
          <button
            type="button"
            onClick={() => setExtrasOpen((prev) => !prev)}
            className="w-full flex items-center justify-between gap-2 py-0.5 text-xs font-bold text-stone-500 hover:text-zinc-900 transition-colors"
          >
            <span className="inline-flex items-center gap-1.5">
              <Tag className="w-3.5 h-3.5" />
              <span>تفاصيل إضافية اختيارية (الخامة، كود SKU، شارة مميزة)</span>
            </span>
            {extrasOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>

          {extrasOpen && (
            <div className="pt-3 grid grid-cols-1 sm:grid-cols-3 gap-3">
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
                <label className="block text-xs font-bold text-stone-600 mb-1">كود المنتج (SKU)</label>
                <input
                  type="text"
                  dir="ltr"
                  value={value.sku ?? ''}
                  onChange={(e) => onChange({ ...value, sku: e.target.value })}
                  placeholder="KZ-PAN-03"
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
          )}
        </div>
      </div>
    </div>
  );
}
