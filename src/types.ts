export type PlatformKey = 'instagram' | 'facebook';

export type ThemeMode = 'light' | 'dark';

export type AppTab = 'home' | 'products' | 'pages' | 'settings';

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
  isPublished: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ProductDraft {
  name: string;
  notes: string;
  images: ProductImage[];
  content: PlatformContent;
  isPublished: boolean;
}

export interface CloudSettings {
  supabaseUrl: string;
  supabaseAnonKey: string;
  requireAuth: boolean;
  workspaceName: string;
  platformLinks: PlatformLinks;
}
