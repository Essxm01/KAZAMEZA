import {
  Check,
  ChevronDown,
  ChevronUp,
  Palette,
  Percent,
  Plus,
  Store,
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
    <div className="bento-card rounded-[24px] p-4 sm:p-5 border border-violet-200/80 space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100">
        <div className="flex items-center gap-2.5">
          <span className="w-9 h-9 rounded-2xl bg-violet-100 text-violet-700 flex items-center justify-center shrink-0">
            <Store className="w-4 h-4" />
          </span>
          <div>
            <h3 className="text-sm sm:text-base font-extrabold text-slate-900">
              بيانات المتجر (Kazzameza Store)
            </h3>
            <p className="text-[11px] text-slate-500">
              تُكتب مرة واحدة هنا لتجهيز المنتج للمتجر مباشرة — البيع بالطلب المسبق
            </p>
          </div>
        </div>
        <span className="px-2.5 py-1 rounded-full bg-violet-50 border border-violet-200 text-violet-700 text-[11px] font-extrabold">
          سوشيال + المتجر
        </span>
      </div>

      {/* 1. Store Categories (8 Real Categories) */}
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <label className="text-xs sm:text-sm font-extrabold text-slate-800">
            القسم في المتجر <span className="text-[#FF4D00]">*</span>
          </label>
          <span className="text-[11px] font-semibold text-slate-500">
            يمكن اختيار قسم أو أكثر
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
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-extrabold transition-all ${
                  selected
                    ? 'bg-violet-600 border-violet-600 text-white shadow-xs'
                    : 'bg-[#F6F7F9] hover:bg-violet-50 border-slate-200 hover:border-violet-200 text-slate-700'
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
      <div className="space-y-3 pt-1">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label className="text-xs sm:text-sm font-extrabold text-slate-800">
            التسعير والمقاسات <span className="text-[#FF4D00]">*</span>
          </label>
          <div className="grid grid-cols-2 gap-1 p-0.5 rounded-xl bg-[#F3F4F6]">
            <button
              type="button"
              onClick={() => setPricingMode('single')}
              className={`px-3 py-1.5 rounded-[10px] text-[11px] font-extrabold transition-all ${
                value.pricingMode === 'single'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              سعر واحد للمنتج
            </button>
            <button
              type="button"
              onClick={() => setPricingMode('variants')}
              className={`px-3 py-1.5 rounded-[10px] text-[11px] font-extrabold transition-all ${
                value.pricingMode === 'variants'
                  ? 'bg-violet-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              مقاسات / اختيارات متعددة
            </button>
          </div>
        </div>

        {/* Discount Mode Switcher */}
        <div className="rounded-2xl bg-[#F6F7F9] border border-slate-200/70 p-3 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-slate-700">
              <Percent className="w-3.5 h-3.5 text-[#FF4D00]" />
              <span>نظام الخصم</span>
            </span>

            <div className="flex flex-wrap gap-1">
              <button
                type="button"
                onClick={() => setDiscountMode('none')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold transition-all ${
                  value.discountMode === 'none'
                    ? 'bg-slate-900 text-white'
                    : 'bg-white text-slate-600 border border-slate-200 hover:text-slate-900'
                }`}
              >
                بدون خصم
              </button>
              <button
                type="button"
                onClick={() => setDiscountMode('unified')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold transition-all ${
                  value.discountMode === 'unified'
                    ? 'bg-[#FF4D00] text-white'
                    : 'bg-white text-slate-600 border border-slate-200 hover:text-slate-900'
                }`}
              >
                {value.pricingMode === 'variants' ? 'خصم موحّد على الكل (%)' : 'خصم بالنسبة (%)'}
              </button>
              <button
                type="button"
                onClick={() => setDiscountMode('per_variant')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold transition-all ${
                  value.discountMode === 'per_variant'
                    ? 'bg-violet-600 text-white'
                    : 'bg-white text-slate-600 border border-slate-200 hover:text-slate-900'
                }`}
              >
                {value.pricingMode === 'variants' ? 'خصم منفصل لكل مقاس' : 'سعر محدد بعد الخصم'}
              </button>
            </div>
          </div>

          {value.discountMode === 'unified' && (
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <label className="text-xs font-bold text-slate-600 shrink-0">
                نسبة الخصم الموحّدة (%):
              </label>
              <div className="relative w-28">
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
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-sm font-mono font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#FF4D00]"
                />
                <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs font-extrabold text-slate-400 pointer-events-none">
                  %
                </span>
              </div>
              <span className="text-[11px] text-slate-500">
                {value.pricingMode === 'variants'
                  ? 'يُطبّق تلقائياً على كل المقاسات بالأسفل'
                  : 'يُحسب السعر النهائي تلقائياً'}
              </span>
            </div>
          )}
        </div>

        {/* Single Pricing Inputs */}
        {value.pricingMode === 'single' ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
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
                className="w-full rounded-2xl border border-slate-200 bg-[#F6F7F9] focus:bg-white px-3.5 py-2.5 text-base sm:text-sm font-mono font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-violet-500"
              />
            </div>

            {value.discountMode === 'per_variant' ? (
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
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
                  className="w-full rounded-2xl border border-violet-200 bg-violet-50/40 focus:bg-white px-3.5 py-2.5 text-base sm:text-sm font-mono font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-violet-500"
                />
              </div>
            ) : null}

            {singleBase > 0 && (
              <div className="sm:col-span-2 px-3.5 py-2.5 rounded-2xl bg-emerald-50/80 border border-emerald-200/80 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-bold text-emerald-900">السعر النهائي للعميل في المتجر:</span>
                <div className="flex items-center gap-2">
                  {singleFinal < singleBase && (
                    <span dir="ltr" className="text-slate-400 line-through font-mono font-bold">
                      {Math.round(singleBase).toLocaleString('en-US')} ج
                    </span>
                  )}
                  <span dir="ltr" className="text-sm font-black text-emerald-700 font-mono">
                    {Math.round(singleFinal).toLocaleString('en-US')} ج
                  </span>
                  {singleDiscountPct > 0 && (
                    <span dir="ltr" className="px-2 py-0.5 rounded-full bg-rose-600 text-white text-[11px] font-extrabold">
                      -{singleDiscountPct}%
                    </span>
                  )}
                </div>
              </div>
            )}
          </div>
        ) : (
          /* Variants List */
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
                  className="p-2.5 sm:p-3 rounded-2xl bg-[#F6F7F9] border border-slate-200/80 grid grid-cols-12 gap-2 items-center"
                >
                  <div className={value.discountMode === 'per_variant' ? 'col-span-12 sm:col-span-4' : 'col-span-12 sm:col-span-5'}>
                    <input
                      type="text"
                      dir="rtl"
                      value={variant.size}
                      onChange={(e) => updateVariantRow(variant.id, { size: e.target.value })}
                      placeholder={`اسم المقاس (مثال: مقاس ${20 + idx * 4})`}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-violet-500"
                    />
                  </div>

                  <div className={value.discountMode === 'per_variant' ? 'col-span-5 sm:col-span-3' : 'col-span-6 sm:col-span-3'}>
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
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-mono font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-violet-500"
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
                        className="w-full rounded-xl border border-violet-200 bg-violet-50/50 focus:bg-white px-3 py-2 text-sm font-mono font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-violet-500"
                      />
                    </div>
                  ) : (
                    <div className="col-span-4 sm:col-span-3 flex items-center justify-end gap-1.5 px-1">
                      {variant.price > 0 && finalPrice < variant.price ? (
                        <>
                          <span dir="ltr" className="text-xs font-black text-emerald-700 font-mono">
                            {Math.round(finalPrice).toLocaleString('en-US')} ج
                          </span>
                          {pct > 0 && (
                            <span dir="ltr" className="px-1.5 py-0.5 rounded-md bg-rose-100 text-rose-700 text-[10px] font-extrabold">
                              -{pct}%
                            </span>
                          )}
                        </>
                      ) : variant.price > 0 ? (
                        <span dir="ltr" className="text-xs font-bold text-slate-500 font-mono">
                          {Math.round(variant.price).toLocaleString('en-US')} ج
                        </span>
                      ) : (
                        <span className="text-[11px] text-slate-400">—</span>
                      )}
                    </div>
                  )}

                  <div className={value.discountMode === 'per_variant' ? 'col-span-2 sm:col-span-2 flex items-center justify-end gap-1' : 'col-span-2 sm:col-span-1 flex justify-end'}>
                    {value.discountMode === 'per_variant' && pct > 0 && (
                      <span dir="ltr" className="hidden sm:inline px-1.5 py-0.5 rounded-md bg-rose-100 text-rose-700 text-[10px] font-extrabold">
                        -{pct}%
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => removeVariantRow(variant.id)}
                      aria-label="حذف المقاس"
                      title="حذف المقاس"
                      className="p-2 rounded-xl bg-rose-50 text-rose-600 hover:bg-rose-100 transition-colors"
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
              className="w-full py-2 px-3 rounded-2xl border border-dashed border-violet-300 bg-violet-50/50 hover:bg-violet-50 text-violet-700 text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>إضافة مقاس / اختيار جديد</span>
            </button>
          </div>
        )}
      </div>

      {/* 3. Colors (Optional Tags + Presets) */}
      <div className="space-y-2 pt-1">
        <div className="flex items-center justify-between gap-2">
          <label className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-extrabold text-slate-800">
            <Palette className="w-3.5 h-3.5 text-violet-600" />
            <span>الألوان المتاحة (اختياري)</span>
          </label>
          {value.colors.length > 0 && (
            <span className="text-[11px] font-bold text-violet-700">
              {value.colors.length.toLocaleString('ar-EG')} لون محدد
            </span>
          )}
        </div>

        {value.colors.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {value.colors.map((color) => (
              <span
                key={color}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-violet-100 text-violet-900 text-xs font-extrabold"
              >
                <span>{color}</span>
                <button
                  type="button"
                  onClick={() => removeColor(color)}
                  aria-label={`حذف اللون ${color}`}
                  className="p-0.5 rounded-full hover:bg-violet-200 text-violet-700"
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
            placeholder="اكتب لوناً جديداً ثم اضغط إضافة (مثال: جرانيت، روز جولد)..."
            className="flex-1 rounded-xl border border-slate-200 bg-[#F6F7F9] focus:bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-violet-500"
          />
          <button
            type="button"
            onClick={() => addColor(colorInput)}
            className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-extrabold shrink-0"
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
                className={`px-2 py-0.5 rounded-lg text-[11px] font-bold border transition-colors ${
                  active
                    ? 'bg-violet-600 border-violet-600 text-white'
                    : 'bg-white border-slate-200 text-slate-600 hover:border-violet-300 hover:text-violet-700'
                }`}
              >
                {active ? `✓ ${preset}` : `+ ${preset}`}
              </button>
            );
          })}
        </div>
      </div>

      {/* 4. Store Publish Status */}
      <div className="space-y-2 pt-1">
        <label className="block text-xs sm:text-sm font-extrabold text-slate-800">
          حالة الإرسال للمتجر
        </label>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => onChange({ ...value, storeStatus: 'draft' })}
            className={`p-2.5 rounded-2xl border text-right transition-all ${
              value.storeStatus === 'draft'
                ? 'border-violet-400 bg-violet-50/90 text-violet-950 ring-1 ring-violet-200'
                : 'border-slate-200 bg-[#F6F7F9] hover:bg-white text-slate-700'
            }`}
          >
            <span className="block text-xs font-extrabold">حفظ كمسودة للمراجعة (موصى به)</span>
            <span className="block text-[11px] opacity-75 mt-0.5">
              تظهر في لوحة المتجر للمراجعة قبل الظهور للعملاء
            </span>
          </button>
          <button
            type="button"
            onClick={() => onChange({ ...value, storeStatus: 'published' })}
            className={`p-2.5 rounded-2xl border text-right transition-all ${
              value.storeStatus === 'published'
                ? 'border-emerald-400 bg-emerald-50/90 text-emerald-950 ring-1 ring-emerald-200'
                : 'border-slate-200 bg-[#F6F7F9] hover:bg-white text-slate-700'
            }`}
          >
            <span className="block text-xs font-extrabold">نشر مباشر على المتجر</span>
            <span className="block text-[11px] opacity-75 mt-0.5">
              يظهر المنتج للعملاء على المتجر فور إرساله
            </span>
          </button>
        </div>
      </div>

      {/* 5. Collapsible Optional Extras: Materials, SKU, Badge */}
      <div className="pt-1 border-t border-slate-100">
        <button
          type="button"
          onClick={() => setExtrasOpen((prev) => !prev)}
          className="w-full flex items-center justify-between gap-2 py-1 text-xs font-extrabold text-slate-600 hover:text-slate-900"
        >
          <span className="inline-flex items-center gap-1.5">
            <Tag className="w-3.5 h-3.5 text-slate-400" />
            <span>خيارات إضافية للمتجر (الخامة، كود SKU، شارة مميزة — اختياري)</span>
          </span>
          {extrasOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </button>

        {extrasOpen && (
          <div className="pt-3 grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">الخامة</label>
              <input
                type="text"
                dir="rtl"
                value={value.materials ?? ''}
                onChange={(e) => onChange({ ...value, materials: e.target.value })}
                placeholder="مثال: تيتانيوم ألماني / جرانيت"
                className="w-full rounded-xl border border-slate-200 bg-[#F6F7F9] focus:bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-violet-500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">كود المنتج (SKU)</label>
              <input
                type="text"
                dir="ltr"
                value={value.sku ?? ''}
                onChange={(e) => onChange({ ...value, sku: e.target.value })}
                placeholder="مثال: KZ-PAN-03"
                className="w-full rounded-xl border border-slate-200 bg-[#F6F7F9] focus:bg-white px-3 py-2 text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-violet-500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">شارة مميزة</label>
              <input
                type="text"
                dir="rtl"
                value={value.badge ?? ''}
                onChange={(e) => onChange({ ...value, badge: e.target.value })}
                placeholder="جديد / عرض خاص / الأكثر مبيعاً"
                className="w-full rounded-xl border border-slate-200 bg-[#F6F7F9] focus:bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-violet-500"
              />
              <div className="flex flex-wrap gap-1 mt-1.5">
                {STORE_BADGE_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() =>
                      onChange({ ...value, badge: value.badge === preset ? '' : preset })
                    }
                    className={`px-2 py-0.5 rounded-lg text-[10.5px] font-bold border transition-colors ${
                      value.badge === preset
                        ? 'bg-[#FF4D00] border-[#FF4D00] text-white'
                        : 'bg-white border-slate-200 text-slate-600 hover:border-orange-300'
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
  );
}
