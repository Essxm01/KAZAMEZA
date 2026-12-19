export type PlatformKey = 'instagram' | 'facebook';

export type PublishTarget = 'social_store' | 'social';

export type MetaPublishStatus = 'draft' | 'ready' | 'awaiting_approval' | 'scheduled';

export type PricingMode = 'single' | 'variants';
export type DiscountMode = 'none' | 'unified' | 'per_variant';

export interface StoreVariantInput {
  id: string;
  size: string;
  price: number;
  salePrice?: number;
}

export interface StoreSpecItem {
  label: string;
  value: string;
}

export interface StoreProductData {
  categoryHandles: string[];
  pricingMode: PricingMode;
  basePrice?: number;
  discountMode: DiscountMode;
  unifiedDiscountPercent?: number;
  singleSalePrice?: number;
  setSizes?: string[];
  variants: StoreVariantInput[];
  colors: string[];
  materials?: string;
  vendor?: string;
  specs?: StoreSpecItem[];
  sku?: string;
  badge?: string;
  storeStatus: 'draft' | 'published';
}

export type MediaKind = 'image' | 'video';

export interface StorageUsageStats {
  totalBytes: number;
  totalMB: number;
  limitMB: number;
  percent: number;
  fileCount: number;
  imageCount: number;
  videoCount: number;
  imageBytes: number;
  videoBytes: number;
}

export interface ProductImage {
  id: string;
  url: string;
  name: string;
  path?: string;
  type?: MediaKind;
  sizeBytes?: number;
}

export type PlatformContent = Record<PlatformKey, string>;

export type PlatformLinks = Record<PlatformKey, string>;

export interface Product {
  id: string;
  name: string;
  notes: string;
  images: ProductImage[];
  content: PlatformContent;
  publishTarget: PublishTarget;
  socialPublished: boolean;
  storePublished: boolean;
  isPublished: boolean;
  scheduledAt: string | null;
  previousScheduledAt?: string | null;
  fbPostId?: string;
  metaStatus: MetaPublishStatus;
  metaRequestId?: string;
  metaRequestedAt?: string;
  imagesArchived?: boolean;
  storeData?: StoreProductData;
  createdAt: string;
  updatedAt: string;
}

export interface ProductDraft {
  name: string;
  notes: string;
  images: ProductImage[];
  content: PlatformContent;
  publishTarget: PublishTarget;
  socialPublished: boolean;
  storePublished: boolean;
  isPublished: boolean;
  scheduledAt: string | null;
  previousScheduledAt?: string | null;
  fbPostId?: string;
  metaStatus: MetaPublishStatus;
  metaRequestId?: string;
  metaRequestedAt?: string;
  imagesArchived?: boolean;
  storeData?: StoreProductData;
}

export interface CloudSettings {
  supabaseUrl: string;
  supabaseAnonKey: string;
  requireAuth: boolean;
  workspaceName: string;
  platformLinks: PlatformLinks;
  cloudDisconnected?: boolean;
}
