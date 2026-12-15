export type PlatformKey = 'instagram' | 'facebook' | 'telegram' | 'whatsapp';

export interface ProductImage {
  id: string;
  url: string;
  name: string;
  path?: string;
}

export type PlatformContent = Record<PlatformKey, string>;

export type PublishedStatus = Record<PlatformKey, boolean>;

export type PlatformLinks = Record<PlatformKey, string>;

export interface Product {
  id: string;
  name: string;
  notes: string;
  images: ProductImage[];
  content: PlatformContent;
  published: PublishedStatus;
  createdAt: string;
  updatedAt: string;
}

export interface ProductDraft {
  name: string;
  notes: string;
  images: ProductImage[];
  content: PlatformContent;
  published: PublishedStatus;
}

export interface CloudSettings {
  supabaseUrl: string;
  supabaseAnonKey: string;
  requireAuth: boolean;
  workspaceName: string;
  platformLinks: PlatformLinks;
}
