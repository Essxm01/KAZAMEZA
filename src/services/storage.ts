import { createClient, type SupabaseClient, type User } from '@supabase/supabase-js';
import { computeIsPublished, EMPTY_CONTENT, EMPTY_PLATFORM_LINKS } from '../constants/platforms';
import { SAMPLE_PRODUCTS } from '../data/sampleProducts';
import type {
  CloudSettings,
  MetaPublishStatus,
  PlatformContent,
  PlatformLinks,
  Product,
  ProductDraft,
  ProductImage,
  PublishTarget,
  StorageUsageStats,
  StoreProductData,
} from '../types';
import {
  compressImageToDataUrl,
  compressImageUrlForArchive,
  convertImageUrlToJpegFile,
  isJpegMedia,
  isVideoFile,
  isVideoMedia,
  MAX_VIDEO_UPLOAD_MB,
} from '../utils/imageUtils';
import { getSocialLifecycleState, normalizeScheduledAt } from '../utils/scheduleUtils';
import { normalizeStoreData } from '../utils/storeUtils';

const PRODUCTS_STORAGE_KEY = 'pch_products_v1';
const CLOUD_SETTINGS_KEY = 'pch_cloud_settings_v1';
const STORAGE_BUCKET = 'product-images';
const FREE_STORAGE_LIMIT_MB = 1024;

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
  scheduledAt?: string | null;
  previousScheduledAt?: string | null;
  fbPostId?: string;
  metaStatus?: MetaPublishStatus;
  metaRequestId?: string;
  metaRequestedAt?: string;
  imagesArchived?: boolean;
  storeData?: StoreProductData;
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
  return value === 'social_store' || value === 'social';
}

function isMetaPublishStatus(value: unknown): value is MetaPublishStatus {
  return (
    value === 'draft' ||
    value === 'ready' ||
    value === 'awaiting_approval' ||
    value === 'scheduled'
  );
}

function parsePublishState(
  rawPublished?: SupabasePublishedPayload | null,
  fallback?: {
    publishTarget?: unknown;
    socialPublished?: unknown;
    storePublished?: unknown;
    isPublished?: unknown;
    scheduledAt?: unknown;
    previousScheduledAt?: unknown;
    fbPostId?: unknown;
    metaStatus?: unknown;
    metaRequestId?: unknown;
    metaRequestedAt?: unknown;
    imagesArchived?: unknown;
    storeData?: unknown;
  },
): {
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
  imagesArchived: boolean;
  storeData?: StoreProductData;
} {
  const publishTarget: PublishTarget = isPublishTarget(fallback?.publishTarget)
    ? fallback.publishTarget
    : isPublishTarget(rawPublished?.target)
      ? rawPublished.target
      : 'social_store';

  const legacyDone = Boolean(fallback?.isPublished ?? rawPublished?.done);
  const socialPublished =
    typeof fallback?.socialPublished === 'boolean'
      ? fallback.socialPublished
      : typeof rawPublished?.social === 'boolean'
        ? rawPublished.social
        : legacyDone;

  const storePublished =
    typeof fallback?.storePublished === 'boolean'
      ? fallback.storePublished
      : typeof rawPublished?.store === 'boolean'
        ? rawPublished.store
        : publishTarget === 'social_store'
          ? legacyDone
          : false;

  const isPublished = computeIsPublished(publishTarget, socialPublished, storePublished);
  const scheduledAt =
    normalizeScheduledAt(fallback?.scheduledAt) ??
    normalizeScheduledAt(rawPublished?.scheduledAt) ??
    null;

  const previousScheduledAt =
    normalizeScheduledAt(fallback?.previousScheduledAt) ??
    normalizeScheduledAt(rawPublished?.previousScheduledAt) ??
    undefined;

  const fbPostId =
    typeof fallback?.fbPostId === 'string' && fallback.fbPostId.trim()
      ? fallback.fbPostId.trim()
      : typeof rawPublished?.fbPostId === 'string' && rawPublished.fbPostId.trim()
        ? rawPublished.fbPostId.trim()
        : undefined;

  const explicitMetaStatus = isMetaPublishStatus(fallback?.metaStatus)
    ? fallback.metaStatus
    : isMetaPublishStatus(rawPublished?.metaStatus)
      ? rawPublished.metaStatus
      : null;

  const metaStatus: MetaPublishStatus =
    explicitMetaStatus ?? (socialPublished ? 'scheduled' : 'draft');

  const metaRequestId =
    typeof fallback?.metaRequestId === 'string' && fallback.metaRequestId.trim()
      ? fallback.metaRequestId.trim()
      : typeof rawPublished?.metaRequestId === 'string' && rawPublished.metaRequestId.trim()
        ? rawPublished.metaRequestId.trim()
        : undefined;

  const metaRequestedAt =
    typeof fallback?.metaRequestedAt === 'string' && fallback.metaRequestedAt.trim()
      ? fallback.metaRequestedAt.trim()
      : typeof rawPublished?.metaRequestedAt === 'string' && rawPublished.metaRequestedAt.trim()
        ? rawPublished.metaRequestedAt.trim()
        : undefined;

  const imagesArchived =
    typeof fallback?.imagesArchived === 'boolean'
      ? fallback.imagesArchived
      : Boolean(rawPublished?.imagesArchived);

  const storeData =
    normalizeStoreData(fallback?.storeData) ?? normalizeStoreData(rawPublished?.storeData);

  return {
    publishTarget,
    socialPublished,
    storePublished,
    isPublished,
    scheduledAt,
    ...(previousScheduledAt ? { previousScheduledAt } : {}),
    ...(fbPostId ? { fbPostId } : {}),
    metaStatus,
    imagesArchived,
    ...(metaRequestId ? { metaRequestId } : {}),
    ...(metaRequestedAt ? { metaRequestedAt } : {}),
    ...(storeData ? { storeData } : {}),
  };
}

function serializePublishState(state: {
  publishTarget: PublishTarget;
  socialPublished: boolean;
  storePublished: boolean;
  scheduledAt: string | null;
  previousScheduledAt?: string | null;
  fbPostId?: string;
  metaStatus: MetaPublishStatus;
  metaRequestId?: string;
  metaRequestedAt?: string;
  imagesArchived?: boolean;
  storeData?: StoreProductData;
}): SupabasePublishedPayload {
  const normalizedStoreData = normalizeStoreData(state.storeData);
  const payload: SupabasePublishedPayload = {
    done: computeIsPublished(state.publishTarget, state.socialPublished, state.storePublished),
    target: state.publishTarget,
    social: state.socialPublished,
    store: state.storePublished,
    scheduledAt: normalizeScheduledAt(state.scheduledAt),
    metaStatus: state.metaStatus,
    imagesArchived: Boolean(state.imagesArchived),
  };
  if (state.previousScheduledAt) {
    payload.previousScheduledAt = normalizeScheduledAt(state.previousScheduledAt);
  }
  if (state.fbPostId) {
    payload.fbPostId = state.fbPostId;
  }
  if (state.metaRequestId) {
    payload.metaRequestId = state.metaRequestId;
  }
  if (state.metaRequestedAt) {
    payload.metaRequestedAt = state.metaRequestedAt;
  }
  if (normalizedStoreData) {
    payload.storeData = normalizedStoreData;
  }
  return payload;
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
        scheduledAt: item.scheduledAt,
        metaStatus: item.metaStatus,
        metaRequestId: item.metaRequestId,
        metaRequestedAt: item.metaRequestedAt,
        imagesArchived: item.imagesArchived,
        storeData: item.storeData,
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
  const video = isVideoFile(file);
  const client = getSupabaseClient(settings);

  if (!client) {
    if (video) {
      throw new Error(
        'رفع الفيديوهات يتطلب تفعيل المزامنة السحابية (Supabase) لأن مساحة المتصفح المحلية محدودة.',
      );
    }
    const dataUrl = await compressImageToDataUrl(file);
    return {
      id,
      name: file.name,
      url: dataUrl,
      type: 'image',
      sizeBytes: file.size,
    };
  }

  if (video && file.size > MAX_VIDEO_UPLOAD_MB * 1024 * 1024) {
    throw new Error(
      `حجم الفيديو (${(file.size / (1024 * 1024)).toFixed(1)} MB) يتجاوز الحد الآمن (${MAX_VIDEO_UPLOAD_MB} MB). يرجى ضغط الفيديو قبل الرفع لحماية باقة Supabase المجانية.`,
    );
  }

  const cleanExt =
    (file.name.split('.').pop() || (video ? 'mp4' : 'jpg')).toLowerCase().replace(/[^a-z0-9]/g, '') ||
    (video ? 'mp4' : 'jpg');
  const storagePath = `products/${Date.now()}-${id}.${cleanExt}`;

  // Upload 100% original file without any compression, resizing, or format conversion
  const { error: uploadError } = await client.storage
    .from(STORAGE_BUCKET)
    .upload(storagePath, file, {
      upsert: false,
      contentType: file.type || (video ? 'video/mp4' : undefined),
    });

  if (uploadError) {
    throw new Error(`فشل رفع ${video ? 'الفيديو' : 'الصورة'} إلى السحابة: ${uploadError.message}`);
  }

  const { data: publicUrlData } = client.storage.from(STORAGE_BUCKET).getPublicUrl(storagePath);
  return {
    id,
    name: file.name,
    url: publicUrlData.publicUrl,
    path: storagePath,
    type: video ? 'video' : 'image',
    sizeBytes: file.size,
  };
}

export async function fetchCloudStorageUsage(
  settings: CloudSettings,
): Promise<StorageUsageStats | null> {
  const client = getSupabaseClient(settings);
  if (!client) return null;

  try {
    let totalBytes = 0;
    let fileCount = 0;
    let imageCount = 0;
    let videoCount = 0;
    let imageBytes = 0;
    let videoBytes = 0;
    let offset = 0;
    const pageSize = 1000;

    while (true) {
      const { data, error } = await client.storage
        .from(STORAGE_BUCKET)
        .list('products', { limit: pageSize, offset });

      if (error) {
        console.warn('Could not read storage usage:', error.message);
        return null;
      }

      const items = data ?? [];
      for (const item of items) {
        const meta = item.metadata as { size?: number; mimetype?: string } | null;
        const size = Number(meta?.size ?? 0);
        if (size > 0 || item.id) {
          const safeSize = Number.isFinite(size) ? size : 0;
          totalBytes += safeSize;
          fileCount += 1;
          const isVid =
            Boolean(meta?.mimetype?.startsWith('video/')) ||
            /\.(mp4|mov|webm|m4v)$/i.test(item.name || '');
          if (isVid) {
            videoCount += 1;
            videoBytes += safeSize;
          } else {
            imageCount += 1;
            imageBytes += safeSize;
          }
        }
      }

      if (items.length < pageSize) break;
      offset += pageSize;
    }

    const totalMB = totalBytes / (1024 * 1024);
    const percent = Math.min(100, (totalMB / FREE_STORAGE_LIMIT_MB) * 100);
    return {
      totalBytes,
      totalMB,
      limitMB: FREE_STORAGE_LIMIT_MB,
      percent,
      fileCount,
      imageCount,
      videoCount,
      imageBytes,
      videoBytes,
    };
  } catch (err) {
    console.warn('Could not calculate storage usage:', err);
    return null;
  }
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

export interface PublishStateUpdate {
  publishTarget: PublishTarget;
  socialPublished: boolean;
  storePublished: boolean;
  scheduledAt: string | null;
  previousScheduledAt?: string | null;
  fbPostId?: string;
  metaStatus: MetaPublishStatus;
  metaRequestId?: string;
  metaRequestedAt?: string;
  imagesArchived?: boolean;
  storeData?: StoreProductData;
}

export async function updateProductPublishState(
  id: string,
  nextState: PublishStateUpdate,
  settings: CloudSettings,
): Promise<Product> {
  const now = new Date().toISOString();
  const isPublished = computeIsPublished(
    nextState.publishTarget,
    nextState.socialPublished,
    nextState.storePublished,
  );
  const normalizedState: PublishStateUpdate = {
    ...nextState,
    scheduledAt: normalizeScheduledAt(nextState.scheduledAt),
  };
  const client = getSupabaseClient(settings);

  if (!client) {
    const current = loadLocalProducts();
    let updatedItem: Product | null = null;
    const next = current.map((p) => {
      if (p.id !== id) return p;
      updatedItem = { ...p, ...normalizedState, isPublished, updatedAt: now };
      return updatedItem;
    });
    if (!updatedItem) throw new Error('المنتج غير موجود.');
    saveLocalProducts(next);
    return updatedItem;
  }

  const { data, error } = await client
    .from('products')
    .update({ published: serializePublishState(normalizedState), updated_at: now })
    .eq('id', id)
    .select()
    .single();

  if (error || !data) {
    throw new Error(`تعذر تحديث حالة وأماكن النشر: ${error?.message || 'خطأ غير معروف'}`);
  }

  return mapRowToProduct(data as SupabaseProductRow);
}

export function generateMetaRequestId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `meta-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export async function requestMetaPublish(
  product: Product,
  settings: CloudSettings,
): Promise<Product> {
  const now = new Date().toISOString();
  return updateProductPublishState(
    product.id,
    {
      publishTarget: product.publishTarget,
      socialPublished: product.socialPublished,
      storePublished: product.storePublished,
      scheduledAt: normalizeScheduledAt(product.scheduledAt),
      ...(product.previousScheduledAt ? { previousScheduledAt: product.previousScheduledAt } : {}),
      ...(product.fbPostId ? { fbPostId: product.fbPostId } : {}),
      metaStatus: 'ready',
      metaRequestId: generateMetaRequestId(),
      metaRequestedAt: now,
      imagesArchived: Boolean(product.imagesArchived),
      ...(product.storeData ? { storeData: product.storeData } : {}),
    },
    settings,
  );
}

export async function cancelMetaPublishRequest(
  product: Product,
  settings: CloudSettings,
): Promise<Product> {
  return updateProductPublishState(
    product.id,
    {
      publishTarget: product.publishTarget,
      socialPublished: product.socialPublished,
      storePublished: product.storePublished,
      scheduledAt: normalizeScheduledAt(product.scheduledAt),
      ...(product.previousScheduledAt ? { previousScheduledAt: product.previousScheduledAt } : {}),
      ...(product.fbPostId ? { fbPostId: product.fbPostId } : {}),
      metaStatus: 'draft',
      imagesArchived: Boolean(product.imagesArchived),
      ...(product.storeData ? { storeData: product.storeData } : {}),
    },
    settings,
  );
}

export interface ArchiveProductImagesResult {
  product: Product;
  savedBytes: number;
  archivedCount: number;
  format: 'webp' | 'jpeg';
}

/**
 * Converts cloud images of a LIVE social-published product into crisp WebP versions
 * (max 1400px, quality 0.85) ready for Kazzameza Store & lightweight Supabase archive.
 * Guarded until `published_live` because Instagram Graph API requires JPEG prior to publish.
 */
export async function archiveProductImages(
  product: Product,
  settings: CloudSettings,
): Promise<ArchiveProductImagesResult> {
  const client = getSupabaseClient(settings);
  if (!client) {
    throw new Error('ميزة تحويل الصور إلى WebP متاحة فقط في وضع المزامنة السحابية (Supabase).');
  }

  const isReschedulePending = Boolean(
    product.socialPublished &&
      (product.metaStatus === 'ready' || product.metaStatus === 'awaiting_approval'),
  );
  if (isReschedulePending || getSocialLifecycleState(product) !== 'published_live') {
    throw new Error(
      'لا يمكن تحويل الصور إلى WebP قبل نشر المنشور فعلياً على السوشيال ميديا (لأن إنستجرام يتطلب صور JPEG وقت النشر).',
    );
  }

  const hasCloudImages = product.images.some((img) => Boolean(img.path) && !isVideoMedia(img));
  if (!hasCloudImages) {
    throw new Error('لا توجد صور سحابية لهذا المنتج لتحويلها.');
  }

  const nextImages: ProductImage[] = [];
  const newlyUploadedPaths: string[] = [];
  const oldPathsToDelete: string[] = [];
  let savedBytes = 0;
  let archivedCount = 0;
  let lastFormat: 'webp' | 'jpeg' = 'webp';

  try {
    for (const img of product.images) {
      if (!img.path || isVideoMedia(img)) {
        nextImages.push(img);
        continue;
      }

      const compressed = await compressImageUrlForArchive(img.url, img.name, 1400, 0.85);
      lastFormat = compressed.format;
      if (!compressed.file) {
        nextImages.push(img);
        continue;
      }

      const archiveId =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : `webp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const ext = compressed.format === 'webp' ? 'webp' : 'jpg';
      const contentType = compressed.format === 'webp' ? 'image/webp' : 'image/jpeg';
      const storagePath = `products/webp-${Date.now()}-${archiveId}.${ext}`;

      const { error: uploadError } = await client.storage
        .from(STORAGE_BUCKET)
        .upload(storagePath, compressed.file, {
          upsert: false,
          contentType,
        });

      if (uploadError) {
        throw new Error(`تعذر رفع نسخة WebP للصورة (${img.name}): ${uploadError.message}`);
      }

      newlyUploadedPaths.push(storagePath);
      oldPathsToDelete.push(img.path);
      savedBytes += Math.max(0, compressed.originalBytes - compressed.archivedBytes);
      archivedCount += 1;

      const { data: publicUrlData } = client.storage.from(STORAGE_BUCKET).getPublicUrl(storagePath);
      nextImages.push({
        id: img.id,
        name: compressed.file.name,
        url: publicUrlData.publicUrl,
        path: storagePath,
        type: 'image',
        sizeBytes: compressed.archivedBytes,
      });
    }

    const now = new Date().toISOString();
    const nextPublished = serializePublishState({
      publishTarget: product.publishTarget,
      socialPublished: product.socialPublished,
      storePublished: product.storePublished,
      scheduledAt: product.scheduledAt,
      ...(product.previousScheduledAt ? { previousScheduledAt: product.previousScheduledAt } : {}),
      ...(product.fbPostId ? { fbPostId: product.fbPostId } : {}),
      metaStatus: product.metaStatus,
      metaRequestId: product.metaRequestId,
      metaRequestedAt: product.metaRequestedAt,
      imagesArchived: true,
      ...(product.storeData ? { storeData: product.storeData } : {}),
    });

    const { data, error } = await client
      .from('products')
      .update({
        images: nextImages,
        published: nextPublished,
        updated_at: now,
      })
      .eq('id', product.id)
      .select()
      .single();

    if (error || !data) {
      throw new Error(`تعذر تحديث روابط صور WebP: ${error?.message || 'خطأ غير معروف'}`);
    }

    // Only delete old heavy original files AFTER the new WebP URLs are safely saved in DB
    if (oldPathsToDelete.length > 0) {
      await deleteStorageImages(oldPathsToDelete, settings);
    }

    return {
      product: mapRowToProduct(data as SupabaseProductRow),
      savedBytes,
      archivedCount,
      format: lastFormat,
    };
  } catch (err) {
    // Roll back any newly uploaded WebP images if an error occurred before DB commit
    if (newlyUploadedPaths.length > 0) {
      await deleteStorageImages(newlyUploadedPaths, settings);
    }
    throw err;
  }
}

export interface ConvertProductJpegResult {
  product: Product;
  convertedCount: number;
}

/**
 * Converts non-JPEG cloud images (PNG/WebP/AVIF) of a product into high-quality JPEG
 * so Instagram Graph API auto-publishing succeeds reliably.
 */
export async function convertProductImagesToJpeg(
  product: Product,
  settings: CloudSettings,
): Promise<ConvertProductJpegResult> {
  const client = getSupabaseClient(settings);
  if (!client) {
    throw new Error('ميزة تحويل الصور إلى JPEG متاحة فقط في وضع المزامنة السحابية (Supabase).');
  }

  const targetPhotos = product.images.filter(
    (img) => Boolean(img.path) && !isVideoMedia(img) && !isJpegMedia(img),
  );
  if (targetPhotos.length === 0) {
    return { product, convertedCount: 0 };
  }

  const nextImages: ProductImage[] = [];
  const newlyUploadedPaths: string[] = [];
  const oldPathsToDelete: string[] = [];
  let convertedCount = 0;

  try {
    for (const img of product.images) {
      if (!img.path || isVideoMedia(img) || isJpegMedia(img)) {
        nextImages.push(img);
        continue;
      }

      const converted = await convertImageUrlToJpegFile(img.url, img.name, 0.94);
      if (!converted) {
        nextImages.push(img);
        continue;
      }

      const jpegId =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : `jpg-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const storagePath = `products/${Date.now()}-${jpegId}.jpg`;

      const { error: uploadError } = await client.storage
        .from(STORAGE_BUCKET)
        .upload(storagePath, converted.file, {
          upsert: false,
          contentType: 'image/jpeg',
        });

      if (uploadError) {
        throw new Error(`تعذر رفع نسخة JPEG للصورة (${img.name}): ${uploadError.message}`);
      }

      newlyUploadedPaths.push(storagePath);
      oldPathsToDelete.push(img.path);
      convertedCount += 1;

      const { data: publicUrlData } = client.storage.from(STORAGE_BUCKET).getPublicUrl(storagePath);
      nextImages.push({
        id: img.id,
        name: converted.file.name,
        url: publicUrlData.publicUrl,
        path: storagePath,
        type: 'image',
        sizeBytes: converted.nextBytes,
      });
    }

    if (convertedCount === 0) {
      return { product, convertedCount: 0 };
    }

    const now = new Date().toISOString();
    const nextPublished = serializePublishState({
      publishTarget: product.publishTarget,
      socialPublished: product.socialPublished,
      storePublished: product.storePublished,
      scheduledAt: product.scheduledAt,
      ...(product.previousScheduledAt ? { previousScheduledAt: product.previousScheduledAt } : {}),
      ...(product.fbPostId ? { fbPostId: product.fbPostId } : {}),
      metaStatus: product.metaStatus,
      metaRequestId: product.metaRequestId,
      metaRequestedAt: product.metaRequestedAt,
      imagesArchived: false,
      ...(product.storeData ? { storeData: product.storeData } : {}),
    });

    const { data, error } = await client
      .from('products')
      .update({
        images: nextImages,
        published: nextPublished,
        updated_at: now,
      })
      .eq('id', product.id)
      .select()
      .single();

    if (error || !data) {
      throw new Error(`تعذر تحديث روابط صور JPEG: ${error?.message || 'خطأ غير معروف'}`);
    }

    if (oldPathsToDelete.length > 0) {
      await deleteStorageImages(oldPathsToDelete, settings);
    }

    return {
      product: mapRowToProduct(data as SupabaseProductRow),
      convertedCount,
    };
  } catch (err) {
    if (newlyUploadedPaths.length > 0) {
      await deleteStorageImages(newlyUploadedPaths, settings);
    }
    throw err;
  }
}

export interface DeleteProductCloudVideosResult {
  product: Product;
  freedBytes: number;
  removedCount: number;
}

/**
 * Deletes cloud video files of a LIVE social-published product from Supabase Storage
 * while keeping all product photos intact. Original local videos remain safe on disk.
 */
export async function deleteProductCloudVideos(
  product: Product,
  settings: CloudSettings,
): Promise<DeleteProductCloudVideosResult> {
  const client = getSupabaseClient(settings);
  if (!client) {
    throw new Error('ميزة حذف الفيديوهات من السحابة متاحة فقط في وضع المزامنة السحابية (Supabase).');
  }

  const isReschedulePending = Boolean(
    product.socialPublished &&
      (product.metaStatus === 'ready' || product.metaStatus === 'awaiting_approval'),
  );
  if (isReschedulePending || getSocialLifecycleState(product) !== 'published_live') {
    throw new Error(
      'لا يمكن حذف الفيديو من السحابة قبل نشر المنشور فعلياً على السوشيال ميديا حتى لا يتعطل النشر على Meta.',
    );
  }

  const cloudVideos = product.images.filter((img) => isVideoMedia(img) && Boolean(img.path));
  if (cloudVideos.length === 0) {
    throw new Error('لا توجد فيديوهات سحابية لهذا المنتج لحذفها.');
  }

  const videoPaths = cloudVideos
    .map((v) => v.path)
    .filter((p): p is string => typeof p === 'string' && p.length > 0);
  const freedBytes = cloudVideos.reduce((sum, v) => sum + (v.sizeBytes ?? 0), 0);
  const nextImages = product.images.filter((img) => !(isVideoMedia(img) && Boolean(img.path)));
  const now = new Date().toISOString();

  const { data, error } = await client
    .from('products')
    .update({
      images: nextImages,
      updated_at: now,
    })
    .eq('id', product.id)
    .select()
    .single();

  if (error || !data) {
    throw new Error(`تعذر تحديث ملفات المنتج بعد حذف الفيديو: ${error?.message || 'خطأ غير معروف'}`);
  }

  // Delete from Storage AFTER DB row no longer references the videos
  if (videoPaths.length > 0) {
    await deleteStorageImages(videoPaths, settings);
  }

  return {
    product: mapRowToProduct(data as SupabaseProductRow),
    freedBytes,
    removedCount: cloudVideos.length,
  };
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
      scheduledAt: item.scheduledAt,
      metaStatus: item.metaStatus,
      metaRequestId: item.metaRequestId,
      metaRequestedAt: item.metaRequestedAt,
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
