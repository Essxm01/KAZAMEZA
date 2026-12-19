import {
  getStoreCategoryLabel,
  mapCategoryHandle,
  STORE_CATEGORIES,
} from '../constants/storeCategories';
import type {
  DiscountMode,
  PricingMode,
  Product,
  StoreProductData,
  StoreSpecItem,
  StoreVariantInput,
} from '../types';
import { isVideoMedia, isWebpMedia } from './imageUtils';

const VALID_CATEGORY_HANDLES = new Set(STORE_CATEGORIES.map((c) => c.handle));

export function createEmptyStoreData(): StoreProductData {
  return {
    categoryHandles: [],
    pricingMode: 'single',
    basePrice: undefined,
    discountMode: 'none',
    unifiedDiscountPercent: undefined,
    singleSalePrice: undefined,
    setSizes: [],
    variants: [],
    colors: [],
    materials: '',
    vendor: '',
    specs: [],
    sku: '',
    badge: '',
    storeStatus: 'draft',
  };
}

/** Formats a raw size token (e.g. "24", "24 سم", "1.5 لتر", "كبير") cleanly. */
export function normalizeSetSizeToken(raw: string): string {
  const cleaned = raw
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/^مقاس\s+/i, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return '';
  if (/^\d{1,3}(?:\.\d+)?$/.test(cleaned)) {
    return `${cleaned} سم`;
  }
  if (/^(\d{1,3}(?:\.\d+)?)\s*(?:سم|cm)$/i.test(cleaned)) {
    return `${cleaned.replace(/\s*(?:سم|cm)$/i, '').trim()} سم`;
  }
  return cleaned;
}

/** Parses one or multiple sizes typed together (e.g. "24 28 32" or "24، 28 و32 سم"). */
export function parseSetSizesInput(raw: string): string[] {
  const normalized = raw
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/\s+(?:سم|cm)\b/gi, '')
    .trim();
  if (!normalized) return [];

  // Split by commas, Arabic commas, slashes, pluses, "و" between numbers, or spaces when all tokens are numbers
  const isPureNumericList = /^[\d.\s،,/+\-و]+$/.test(normalized);
  const parts = isPureNumericList
    ? normalized.split(/[\s،,/+\-و]+/)
    : normalized.split(/[،,/+\n]+|\s+و\s+/);

  const out: string[] = [];
  for (const part of parts) {
    const token = normalizeSetSizeToken(part);
    if (token && !out.includes(token)) {
      out.push(token);
    }
  }
  return out;
}

export function formatSetSizesSummary(setSizes?: string[]): string {
  const list = (setSizes ?? []).map((s) => s.trim()).filter(Boolean);
  if (list.length === 0) return '';
  if (list.length === 1) return list[0];
  return `${list.length} قطع (${list.join('، ')})`;
}

function toPositiveNumber(val: unknown): number | undefined {
  if (typeof val === 'number' && Number.isFinite(val) && val > 0) {
    return Math.round(val * 100) / 100;
  }
  if (typeof val === 'string' && val.trim()) {
    const parsed = Number(val.trim());
    if (Number.isFinite(parsed) && parsed > 0) {
      return Math.round(parsed * 100) / 100;
    }
  }
  return undefined;
}

function toDiscountPercent(val: unknown): number | undefined {
  const num = toPositiveNumber(val);
  if (num === undefined) return undefined;
  if (num >= 100) return 99;
  return Math.round(num * 10) / 10;
}

export function normalizeStoreData(raw: unknown): StoreProductData | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const obj = raw as Record<string, unknown>;

  const pricingMode: PricingMode = obj.pricingMode === 'variants' ? 'variants' : 'single';
  const discountMode: DiscountMode =
    obj.discountMode === 'unified' || obj.discountMode === 'per_variant'
      ? obj.discountMode
      : 'none';

  const categoryHandles = Array.isArray(obj.categoryHandles)
    ? Array.from(
        new Set(
          obj.categoryHandles
            .filter((h): h is string => typeof h === 'string')
            .map((h) => mapCategoryHandle(h.trim()))
            .filter((h) => VALID_CATEGORY_HANDLES.has(h)),
        ),
      )
    : [];

  const variants: StoreVariantInput[] = Array.isArray(obj.variants)
    ? obj.variants
        .filter((v): v is Record<string, unknown> => Boolean(v && typeof v === 'object'))
        .map((v, idx) => {
          const price = toPositiveNumber(v.price) ?? 0;
          const salePrice = toPositiveNumber(v.salePrice);
          return {
            id: typeof v.id === 'string' && v.id.trim() ? v.id.trim() : `var-${idx + 1}`,
            size: typeof v.size === 'string' ? v.size.trim() : '',
            price,
            ...(salePrice !== undefined ? { salePrice } : {}),
          };
        })
    : [];

  const setSizes = Array.isArray(obj.setSizes)
    ? Array.from(
        new Set(
          obj.setSizes
            .filter((s): s is string => typeof s === 'string')
            .map((s) => normalizeSetSizeToken(s))
            .filter(Boolean),
        ),
      )
    : [];

  const colors = Array.isArray(obj.colors)
    ? Array.from(
        new Set(
          obj.colors
            .filter((c): c is string => typeof c === 'string')
            .map((c) => c.trim())
            .filter(Boolean),
        ),
      )
    : [];

  const specs: StoreSpecItem[] = Array.isArray(obj.specs)
    ? obj.specs
        .filter((s): s is Record<string, unknown> => Boolean(s && typeof s === 'object'))
        .map((s) => ({
          label: typeof s.label === 'string' ? s.label.trim() : '',
          value: typeof s.value === 'string' ? s.value.trim() : '',
        }))
        .filter((s) => s.label.length > 0 && s.value.length > 0)
    : [];

  const basePrice = toPositiveNumber(obj.basePrice);
  const unifiedDiscountPercent = toDiscountPercent(obj.unifiedDiscountPercent);
  const singleSalePrice = toPositiveNumber(obj.singleSalePrice);
  const materials = typeof obj.materials === 'string' ? obj.materials.trim() : '';
  const vendor = typeof obj.vendor === 'string' ? obj.vendor.trim() : '';
  const sku = typeof obj.sku === 'string' ? obj.sku.trim() : '';
  const badge = typeof obj.badge === 'string' ? obj.badge.trim() : '';
  const storeStatus: 'draft' | 'published' = obj.storeStatus === 'published' ? 'published' : 'draft';

  return {
    categoryHandles,
    pricingMode,
    ...(basePrice !== undefined ? { basePrice } : {}),
    discountMode,
    ...(unifiedDiscountPercent !== undefined ? { unifiedDiscountPercent } : {}),
    ...(singleSalePrice !== undefined ? { singleSalePrice } : {}),
    ...(setSizes.length > 0 ? { setSizes } : {}),
    variants,
    colors,
    ...(materials ? { materials } : {}),
    ...(vendor ? { vendor } : {}),
    ...(specs.length > 0 ? { specs } : {}),
    ...(sku ? { sku } : {}),
    ...(badge ? { badge } : {}),
    storeStatus,
  };
}

export function applyPercentDiscount(price: number, percent?: number): number {
  if (!price || price <= 0) return 0;
  if (!percent || percent <= 0 || percent >= 100) return price;
  return Math.round(price * (1 - percent / 100));
}

export function computeDiscountPercent(originalPrice: number, finalPrice: number): number {
  if (!originalPrice || originalPrice <= 0 || !finalPrice || finalPrice >= originalPrice) return 0;
  return Math.round(((originalPrice - finalPrice) / originalPrice) * 100);
}

export function getVariantFinalPrice(
  variant: StoreVariantInput,
  discountMode: DiscountMode,
  unifiedDiscountPercent?: number,
): number {
  if (variant.price <= 0) return 0;
  if (discountMode === 'unified' && unifiedDiscountPercent && unifiedDiscountPercent > 0) {
    return applyPercentDiscount(variant.price, unifiedDiscountPercent);
  }
  if (
    discountMode === 'per_variant' &&
    variant.salePrice &&
    variant.salePrice > 0 &&
    variant.salePrice < variant.price
  ) {
    return variant.salePrice;
  }
  return variant.price;
}

export function getSingleFinalPrice(storeData: StoreProductData): number {
  const base = storeData.basePrice ?? 0;
  if (base <= 0) return 0;
  if (
    storeData.discountMode === 'unified' &&
    storeData.unifiedDiscountPercent &&
    storeData.unifiedDiscountPercent > 0
  ) {
    return applyPercentDiscount(base, storeData.unifiedDiscountPercent);
  }
  if (
    storeData.discountMode === 'per_variant' &&
    storeData.singleSalePrice &&
    storeData.singleSalePrice > 0 &&
    storeData.singleSalePrice < base
  ) {
    return storeData.singleSalePrice;
  }
  return base;
}

export interface StoreSummaryDisplay {
  hasCategories: boolean;
  hasValidPrice: boolean;
  isComplete: boolean;
  categoryLabels: string[];
  finalPriceText: string | null;
  originalPriceText: string | null;
  discountBadge: string | null;
  variantCount: number;
  colorCount: number;
  storeStatus: 'draft' | 'published';
  badge?: string;
}

function formatPriceNum(n: number): string {
  return Math.round(n).toLocaleString('en-US');
}

export function getStoreSummaryDisplay(storeData?: StoreProductData): StoreSummaryDisplay {
  const data = storeData ?? createEmptyStoreData();
  const categoryLabels = data.categoryHandles.map(getStoreCategoryLabel);
  const hasCategories = categoryLabels.length > 0;

  let finalPriceText: string | null = null;
  let originalPriceText: string | null = null;
  let discountBadge: string | null = null;
  let hasValidPrice = false;
  let validVariantCount = 0;

  if (data.pricingMode === 'single') {
    const base = data.basePrice ?? 0;
    if (base > 0) {
      hasValidPrice = true;
      const finalPrice = getSingleFinalPrice(data);
      finalPriceText = `${formatPriceNum(finalPrice)} ج`;
      if (finalPrice < base) {
        originalPriceText = `${formatPriceNum(base)} ج`;
        const pct = computeDiscountPercent(base, finalPrice);
        if (pct > 0) discountBadge = `-${pct}%`;
      }
    }
  } else {
    const validVariants = data.variants.filter((v) => v.size.trim().length > 0 && v.price > 0);
    validVariantCount = validVariants.length;
    if (validVariants.length > 0) {
      hasValidPrice = true;
      const originals = validVariants.map((v) => v.price);
      const finals = validVariants.map((v) =>
        getVariantFinalPrice(v, data.discountMode, data.unifiedDiscountPercent),
      );
      const minFinal = Math.min(...finals);
      const maxFinal = Math.max(...finals);
      const minOrig = Math.min(...originals);
      const maxOrig = Math.max(...originals);

      finalPriceText =
        minFinal === maxFinal
          ? `${formatPriceNum(minFinal)} ج`
          : `${formatPriceNum(minFinal)} – ${formatPriceNum(maxFinal)} ج`;

      const hasAnyDiscount = validVariants.some((v, idx) => finals[idx] < v.price);
      if (hasAnyDiscount) {
        originalPriceText =
          minOrig === maxOrig
            ? `${formatPriceNum(minOrig)} ج`
            : `${formatPriceNum(minOrig)} – ${formatPriceNum(maxOrig)} ج`;

        if (data.discountMode === 'unified' && data.unifiedDiscountPercent) {
          discountBadge = `-${Math.round(data.unifiedDiscountPercent)}%`;
        } else {
          const percents = validVariants
            .map((v, idx) => computeDiscountPercent(v.price, finals[idx]))
            .filter((p) => p > 0);
          if (percents.length > 0) {
            const maxPct = Math.max(...percents);
            const minPct = Math.min(...percents);
            discountBadge = minPct === maxPct ? `-${maxPct}%` : `حتى -${maxPct}%`;
          }
        }
      }
    }
  }

  return {
    hasCategories,
    hasValidPrice,
    isComplete: hasCategories && hasValidPrice,
    categoryLabels,
    finalPriceText,
    originalPriceText,
    discountBadge,
    variantCount: validVariantCount,
    colorCount: data.colors.length,
    storeStatus: data.storeStatus,
    badge: data.badge,
  };
}

export interface StoreReadinessInfo {
  status: 'published' | 'ready' | 'needs_prep';
  hasCategories: boolean;
  hasValidPrice: boolean;
  isWebpReady: boolean;
  missingItems: string[];
}

export function getStoreReadinessInfo(
  product: Pick<Product, 'storePublished' | 'imagesArchived' | 'images' | 'storeData'>,
): StoreReadinessInfo {
  const summary = getStoreSummaryDisplay(product.storeData);
  const photos = product.images.filter((img) => !isVideoMedia(img));
  const isWebpReady =
    Boolean(product.imagesArchived) ||
    photos.length === 0 ||
    photos.every((img) => isWebpMedia(img));

  const missingItems: string[] = [];
  if (!summary.hasCategories) missingItems.push('القسم');
  if (!summary.hasValidPrice) missingItems.push('السعر');
  if (!isWebpReady) missingItems.push('تحويل WebP');

  if (product.storePublished) {
    return {
      status: 'published',
      hasCategories: summary.hasCategories,
      hasValidPrice: summary.hasValidPrice,
      isWebpReady,
      missingItems,
    };
  }

  return {
    status: missingItems.length === 0 ? 'ready' : 'needs_prep',
    hasCategories: summary.hasCategories,
    hasValidPrice: summary.hasValidPrice,
    isWebpReady,
    missingItems,
  };
}
