import { createClient, type SupabaseClient, type User } from '@supabase/supabase-js';
import { computeIsPublished, EMPTY_CONTENT, EMPTY_PLATFORM_LINKS } from '../constants/platforms';
import { SAMPLE_PRODUCTS } from '../data/sampleProducts';
import type {
  CloudSettings,
  PlatformContent,
  PlatformLinks,
  Product,
  ProductDraft,
  ProductImage,
  PublishTarget,
} from '../types';
import { compressImageToDataUrl } from '../utils/imageUtils';

const PRODUCTS_STORAGE_KEY = 'pch_products_v1';
const CLOUD_SETTINGS_KEY = 'pch_cloud_settings_v1';
const STORAGE_BUCKET = 'product-images';

const DEFAULT_WORKSPACE_NAME = 'Kazameza | Social';
const LEGACY_WORKSPACE_NAMES = new Set([
  'KAZAMEZA | مركز تسليم المنتجات',
  'مركز تسليم المنتجات',
  'استوديو المنتجات الشخصي',
]);

interface SupabasePublishedPayload {
  done?: boolean;
  target?: PublishTarget;
  social?: boolean;
  store?: boolean;
}

interface SupabaseProductRow {
  id: string;
  name: string;
  notes: string | null;
  images: ProductImage[] | null;
  content: Record<string, string> | null;
  published: SupabasePublishedPayload | null;
  created_at: string;
  updated_at: string;
}

function isPublishTarget(value: unknown): value is PublishTarget {
  return value === 'social' || value === 'social_store' || value === 'store';
}

function parsePublishState(
  rawPublished?: SupabasePublishedPayload | null,
  fallback?: {
    publishTarget?: unknown;
    socialPublished?: unknown;
    storePublished?: unknown;
    isPublished?: unknown;
  },
): {
  publishTarget: PublishTarget;
  socialPublished: boolean;
  storePublished: boolean;
  isPublished: boolean;
} {
  const publishTarget: PublishTarget = isPublishTarget(fallback?.publishTarget)
    ? fallback.publishTarget
    : isPublishTarget(rawPublished?.target)
      ? rawPublished.target
      : 'social';

  const legacyDone = Boolean(fallback?.isPublished ?? rawPublished?.done);
  const socialPublished =
    typeof fallback?.socialPublished === 'boolean'
      ? fallback.socialPublished
      : typeof rawPublished?.social === 'boolean'
        ? rawPublished.social
        : publishTarget !== 'store'
          ? legacyDone
          : false;

  const storePublished =
    typeof fallback?.storePublished === 'boolean'
      ? fallback.storePublished
      : typeof rawPublished?.store === 'boolean'
        ? rawPublished.store
        : publishTarget === 'store'
          ? legacyDone
          : false;

  const isPublished = computeIsPublished(publishTarget, socialPublished, storePublished);
  return { publishTarget, socialPublished, storePublished, isPublished };
}

function serializePublishState(state: {
  publishTarget: PublishTarget;
  socialPublished: boolean;
  storePublished: boolean;
}): SupabasePublishedPayload {
  return {
    done: computeIsPublished(state.publishTarget, state.socialPublished, state.storePublished),
    target: state.publishTarget,
    social: state.socialPublished,
    store: state.storePublished,
  };
}

export function getEnvDefaults(): {
  url: string;
  anonKey: string;
  workspaceName: string;
  requireAuth: boolean;
  platformLinks: PlatformLinks;
} {
  return {
    url: (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() || '',
    anonKey: (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() || '',
    workspaceName:
      (import.meta.env.VITE_WORKSPACE_NAME as string | undefined)?.trim() || DEFAULT_WORKSPACE_NAME,
    requireAuth: (import.meta.env.VITE_REQUIRE_AUTH as string | undefined) === 'true',
    platformLinks: {
      instagram: (import.meta.env.VITE_INSTAGRAM_URL as string | undefined)?.trim() || '',
      facebook: (import.meta.env.VITE_FACEBOOK_URL as string | undefined)?.trim() || '',
    },
  };
}

export function normalizeUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

function pickPlatformLinks(
  raw?: Partial<Record<string, unknown>> | null,
  fallback: PlatformLinks = EMPTY_PLATFORM_LINKS,
): PlatformLinks {
  return {
    instagram: typeof raw?.instagram === 'string' ? raw.instagram : fallback.instagram,
    facebook: typeof raw?.facebook === 'string' ? raw.facebook : fallback.facebook,
  };
}

function pickContent(raw?: Record<string, unknown> | null): PlatformContent {
  return {
    instagram: typeof raw?.instagram === 'string' ? raw.instagram : EMPTY_CONTENT.instagram,
    facebook: typeof raw?.facebook === 'string' ? raw.facebook : EMPTY_CONTENT.facebook,
  };
}

export function loadCloudSettings(): CloudSettings {
  const env = getEnvDefaults();
  try {
    const raw = localStorage.getItem(CLOUD_SETTINGS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<CloudSettings>;
      const savedName = parsed.workspaceName?.trim();
      const workspaceName =
        savedName && !LEGACY_WORKSPACE_NAMES.has(savedName) ? savedName : env.workspaceName;
      const disconnected = Boolean(parsed.cloudDisconnected);
      return {
        supabaseUrl: disconnected ? '' : parsed.supabaseUrl?.trim() || env.url,
        supabaseAnonKey: disconnected ? '' : parsed.supabaseAnonKey?.trim() || env.anonKey,
        requireAuth: disconnected ? false : (parsed.requireAuth ?? env.requireAuth),
        workspaceName,
        platformLinks: pickPlatformLinks(parsed.platformLinks, env.platformLinks),
        cloudDisconnected: disconnected,
      };
    }
  } catch {
    // Ignore malformed local settings and use defaults
  }

  return {
    supabaseUrl: env.url,
    supabaseAnonKey: env.anonKey,
    requireAuth: env.requireAuth,
    workspaceName: env.workspaceName,
    platformLinks: env.platformLinks,
  };
}

export function saveCloudSettings(settings: CloudSettings): void {
  localStorage.setItem(CLOUD_SETTINGS_KEY, JSON.stringify(settings));
}

export function isCloudConfigured(settings: CloudSettings): boolean {
  return Boolean(settings.supabaseUrl && settings.supabaseAnonKey);
}

let cachedClientKey = '';
let cachedClient: SupabaseClient | null = null;

export function getSupabaseClient(settings: CloudSettings): SupabaseClient | null {
  if (!isCloudConfigured(settings)) return null;
  const key = `${settings.supabaseUrl}::${settings.supabaseAnonKey}`;
  if (cachedClient && cachedClientKey === key) {
    return cachedClient;
  }
  cachedClient = createClient(settings.supabaseUrl, settings.supabaseAnonKey);
  cachedClientKey = key;
  return cachedClient;
}

function mapRowToProduct(row: SupabaseProductRow): Product {
  const publishState = parsePublishState(row.published);
  return {
    id: row.id,
    name: row.name,
    notes: row.notes ?? '',
    images: Array.isArray(row.images) ? row.images : [],
    content: pickContent(row.content),
    ...publishState,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function loadLocalProducts(): Product[] {
  try {
    const raw = localStorage.getItem(PRODUCTS_STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(PRODUCTS_STORAGE_KEY, JSON.stringify(SAMPLE_PRODUCTS));
      return SAMPLE_PRODUCTS;
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return SAMPLE_PRODUCTS;
    return parsed.map((item) => {
      const publishState = parsePublishState(item.published, {
        publishTarget: item.publishTarget,
        socialPublished: item.socialPublished,
        storePublished: item.storePublished,
        isPublished: item.isPublished,
      });
      return {
        id: String(item.id || `prod-${Date.now()}`),
        name: String(item.name || 'منتج'),
        notes: String(item.notes || ''),
        images: Array.isArray(item.images) ? item.images : [],
        content: pickContent(item.content),
        ...publishState,
        createdAt: String(item.createdAt || new Date().toISOString()),
        updatedAt: String(item.updatedAt || new Date().toISOString()),
      };
    });
  } catch {
    return SAMPLE_PRODUCTS;
  }
}

function saveLocalProducts(products: Product[]): void {
  try {
    localStorage.setItem(PRODUCTS_STORAGE_KEY, JSON.stringify(products));
  } catch (err) {
    if (err instanceof DOMException && err.name === 'QuotaExceededError') {
      throw new Error(
        'مساحة التخزين المحلية في المتصفح امتلأت بسبب كثرة الصور. احذف بعض الصور أو اربط الموقع بـ Supabase المجاني.',
      );
    }
    throw err;
  }
}

export async function getCurrentUser(settings: CloudSettings): Promise<User | null> {
  const client = getSupabaseClient(settings);
  if (!client) return null;
  const { data, error } = await client.auth.getUser();
  if (error) return null;
  return data.user;
}

export async function signInTeamMember(
  settings: CloudSettings,
  email: string,
  password: string,
): Promise<User> {
  const client = getSupabaseClient(settings);
  if (!client) {
    throw new Error('الربط السحابي غير مفعّل.');
  }
  const { data, error } = await client.auth.signInWithPassword({ email, password });
  if (error || !data.user) {
    throw new Error(error?.message || 'بيانات الدخول غير صحيحة.');
  }
  return data.user;
}

export async function signOutTeamMember(settings: CloudSettings): Promise<void> {
  const client = getSupabaseClient(settings);
  if (!client) return;
  await client.auth.signOut();
}

export async function fetchRemotePlatformLinks(
  settings: CloudSettings,
): Promise<PlatformLinks | null> {
  const client = getSupabaseClient(settings);
  if (!client) return null;
  try {
    const { data, error } = await client
      .from('workspace_settings')
      .select('platform_links')
      .eq('id', 'default')
      .maybeSingle();

    if (error || !data?.platform_links) return null;
    return pickPlatformLinks(data.platform_links as Partial<Record<string, unknown>>);
  } catch {
    return null;
  }
}

export async function saveRemotePlatformLinks(
  settings: CloudSettings,
  platformLinks: PlatformLinks,
): Promise<void> {
  const client = getSupabaseClient(settings);
  if (!client) return;
  const { error } = await client.from('workspace_settings').upsert({
    id: 'default',
    platform_links: platformLinks,
    updated_at: new Date().toISOString(),
  });
  if (error) {
    // Table might not exist on older setups; local storage still persists links
    console.warn('Could not sync platform links to workspace_settings:', error.message);
  }
}

export async function fetchProducts(settings: CloudSettings): Promise<Product[]> {
  const client = getSupabaseClient(settings);
  if (!client) {
    return loadLocalProducts();
  }

  const { data, error } = await client
    .from('products')
    .select('*')
    .order('updated_at', { ascending: false });

  if (error) {
    throw new Error(`تعذر جلب المنتجات من السحابة: ${error.message}`);
  }

  return (data as SupabaseProductRow[]).map(mapRowToProduct);
}

export async function uploadProductImageFile(
  file: File,
  settings: CloudSettings,
): Promise<ProductImage> {
  const id = crypto.randomUUID
    ? crypto.randomUUID()
    : `img-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const client = getSupabaseClient(settings);

  if (!client) {
    const dataUrl = await compressImageToDataUrl(file);
    return {
      id,
      name: file.name,
      url: dataUrl,
    };
  }

  const cleanExt =
    (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg';
  const storagePath = `products/${Date.now()}-${id}.${cleanExt}`;

  const { error: uploadError } = await client.storage
    .from(STORAGE_BUCKET)
    .upload(storagePath, file, { upsert: false });

  if (uploadError) {
    throw new Error(`فشل رفع الصورة إلى السحابة: ${uploadError.message}`);
  }

  const { data: publicUrlData } = client.storage.from(STORAGE_BUCKET).getPublicUrl(storagePath);
  return {
    id,
    name: file.name,
    url: publicUrlData.publicUrl,
    path: storagePath,
  };
}

export async function createProduct(draft: ProductDraft, settings: CloudSettings): Promise<Product> {
  const now = new Date().toISOString();
  const id = crypto.randomUUID ? crypto.randomUUID() : `prod-${Date.now()}`;
  const isPublished = computeIsPublished(
    draft.publishTarget,
    draft.socialPublished,
    draft.storePublished,
  );
  const product: Product = {
    id,
    ...draft,
    isPublished,
    createdAt: now,
    updatedAt: now,
  };

  const client = getSupabaseClient(settings);
  if (!client) {
    const current = loadLocalProducts();
    const updated = [product, ...current];
    saveLocalProducts(updated);
    return product;
  }

  const { data, error } = await client
    .from('products')
    .insert({
      id: product.id,
      name: product.name,
      notes: product.notes,
      images: product.images,
      content: product.content,
      published: serializePublishState(product),
      created_at: product.createdAt,
      updated_at: product.updatedAt,
    })
    .select()
    .single();

  if (error || !data) {
    throw new Error(`تعذر حفظ المنتج: ${error?.message || 'خطأ غير معروف'}`);
  }

  return mapRowToProduct(data as SupabaseProductRow);
}

export async function updateProduct(
  id: string,
  draft: ProductDraft,
  settings: CloudSettings,
): Promise<Product> {
  const now = new Date().toISOString();
  const isPublished = computeIsPublished(
    draft.publishTarget,
    draft.socialPublished,
    draft.storePublished,
  );
  const normalizedDraft: ProductDraft = { ...draft, isPublished };
  const client = getSupabaseClient(settings);

  if (!client) {
    const current = loadLocalProducts();
    let updatedItem: Product | null = null;
    const next = current.map((p) => {
      if (p.id !== id) return p;
      updatedItem = {
        ...p,
        ...normalizedDraft,
        updatedAt: now,
      };
      return updatedItem;
    });
    if (!updatedItem) {
      throw new Error('المنتج غير موجود.');
    }
    saveLocalProducts(next);
    return updatedItem;
  }

  const { data, error } = await client
    .from('products')
    .update({
      name: normalizedDraft.name,
      notes: normalizedDraft.notes,
      images: normalizedDraft.images,
      content: normalizedDraft.content,
      published: serializePublishState(normalizedDraft),
      updated_at: now,
    })
    .eq('id', id)
    .select()
    .single();

  if (error || !data) {
    throw new Error(`تعذر تحديث المنتج: ${error?.message || 'خطأ غير معروف'}`);
  }

  return mapRowToProduct(data as SupabaseProductRow);
}

export async function updateProductPublishState(
  id: string,
  nextState: {
    publishTarget: PublishTarget;
    socialPublished: boolean;
    storePublished: boolean;
  },
  settings: CloudSettings,
): Promise<Product> {
  const now = new Date().toISOString();
  const isPublished = computeIsPublished(
    nextState.publishTarget,
    nextState.socialPublished,
    nextState.storePublished,
  );
  const client = getSupabaseClient(settings);

  if (!client) {
    const current = loadLocalProducts();
    let updatedItem: Product | null = null;
    const next = current.map((p) => {
      if (p.id !== id) return p;
      updatedItem = { ...p, ...nextState, isPublished, updatedAt: now };
      return updatedItem;
    });
    if (!updatedItem) throw new Error('المنتج غير موجود.');
    saveLocalProducts(next);
    return updatedItem;
  }

  const { data, error } = await client
    .from('products')
    .update({ published: serializePublishState(nextState), updated_at: now })
    .eq('id', id)
    .select()
    .single();

  if (error || !data) {
    throw new Error(`تعذر تحديث حالة وأماكن النشر: ${error?.message || 'خطأ غير معروف'}`);
  }

  return mapRowToProduct(data as SupabaseProductRow);
}

export async function deleteStorageImages(
  paths: string[],
  settings: CloudSettings,
): Promise<void> {
  const uniquePaths = Array.from(new Set(paths.map((p) => p.trim()).filter(Boolean)));
  if (uniquePaths.length === 0) return;
  const client = getSupabaseClient(settings);
  if (!client) return;
  try {
    const { error } = await client.storage.from(STORAGE_BUCKET).remove(uniquePaths);
    if (error) {
      console.warn('Could not remove unused storage images:', error.message);
    }
  } catch (err) {
    console.warn('Could not remove unused storage images:', err);
  }
}

export async function deleteProduct(product: Product, settings: CloudSettings): Promise<void> {
  const client = getSupabaseClient(settings);

  if (!client) {
    const current = loadLocalProducts();
    saveLocalProducts(current.filter((p) => p.id !== product.id));
    return;
  }

  const paths = product.images.map((img) => img.path).filter((p): p is string => Boolean(p));
  if (paths.length > 0) {
    await deleteStorageImages(paths, settings);
  }

  const { error } = await client.from('products').delete().eq('id', product.id);
  if (error) {
    throw new Error(`تعذر حذف المنتج: ${error.message}`);
  }
}

export function exportProductsJson(products: Product[]): void {
  const json = JSON.stringify(products, null, 2);
  const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `products-backup-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function importLocalProductsJson(jsonText: string): Product[] {
  const parsed = JSON.parse(jsonText);
  if (!Array.isArray(parsed)) {
    throw new Error('ملف النسخة الاحتياطية غير صالح.');
  }
  const normalized: Product[] = parsed.map((item) => {
    const publishState = parsePublishState(item.published, {
      publishTarget: item.publishTarget,
      socialPublished: item.socialPublished,
      storePublished: item.storePublished,
      isPublished: item.isPublished,
    });
    return {
      id: String(item.id || `prod-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`),
      name: String(item.name || 'منتج بدون اسم'),
      notes: String(item.notes || ''),
      images: Array.isArray(item.images) ? item.images : [],
      content: pickContent(item.content),
      ...publishState,
      createdAt: String(item.createdAt || new Date().toISOString()),
      updatedAt: String(item.updatedAt || new Date().toISOString()),
    };
  });
  saveLocalProducts(normalized);
  return normalized;
}

export function resetLocalDemoProducts(): Product[] {
  saveLocalProducts(SAMPLE_PRODUCTS);
  return SAMPLE_PRODUCTS;
}
