export type PlatformKey = 'instagram' | 'facebook';

export type PublishTarget = 'social_store' | 'social';

export type MetaPublishStatus = 'draft' | 'ready' | 'awaiting_approval' | 'scheduled';

export interface StorageUsageStats {
  totalBytes: number;
  totalMB: number;
  limitMB: number;
  percent: number;
  fileCount: number;
}

export interface ProductImage {
  id: string;
  url: string;
  name: string;
  path?: string;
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
  metaStatus: MetaPublishStatus;
  metaRequestId?: string;
  metaRequestedAt?: string;
  imagesArchived?: boolean;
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
  metaStatus: MetaPublishStatus;
  metaRequestId?: string;
  metaRequestedAt?: string;
  imagesArchived?: boolean;
}

export interface CloudSettings {
  supabaseUrl: string;
  supabaseAnonKey: string;
  requireAuth: boolean;
  workspaceName: string;
  platformLinks: PlatformLinks;
  cloudDisconnected?: boolean;
}
