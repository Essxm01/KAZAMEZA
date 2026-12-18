import { getStoreCategoryLabel, STORE_CATEGORIES } from '../constants/storeCategories';
import type {
  DiscountMode,
  PricingMode,
  StoreProductData,
  StoreVariantInput,
} from '../types';

const VALID_CATEGORY_HANDLES = new Set(STORE_CATEGORIES.map((c) => c.handle));

export function createEmptyStoreData(): StoreProductData {
  return {
    categoryHandles: [],
    pricingMode: 'single',
    basePrice: undefined,
    discountMode: 'none',
    unifiedDiscountPercent: undefined,
    singleSalePrice: undefined,
    variants: [],
    colors: [],
    materials: '',
    sku: '',
    badge: '',
    storeStatus: 'draft',
  };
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
            .filter((h): h is string => typeof h === 'string' && VALID_CATEGORY_HANDLES.has(h)),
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

  const basePrice = toPositiveNumber(obj.basePrice);
  const unifiedDiscountPercent = toDiscountPercent(obj.unifiedDiscountPercent);
  const singleSalePrice = toPositiveNumber(obj.singleSalePrice);
  const materials = typeof obj.materials === 'string' ? obj.materials.trim() : '';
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
    variants,
    colors,
    ...(materials ? { materials } : {}),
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
