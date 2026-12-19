import type { ProductImage } from '../types';

export const MAX_VIDEO_UPLOAD_MB = 25;
export const WARN_VIDEO_UPLOAD_MB = 8;

const VIDEO_EXT_RE = /\.(mp4|mov|webm|m4v)(\?|$)/i;
const JPEG_EXT_RE = /\.(jpe?g)(\?|$)/i;
const WEBP_EXT_RE = /\.webp(\?|$)/i;

export function isVideoFile(file: File): boolean {
  return file.type.startsWith('video/') || VIDEO_EXT_RE.test(file.name);
}

export function isVideoMedia(media: Pick<ProductImage, 'type' | 'name' | 'url'>): boolean {
  if (media.type === 'video') return true;
  if (media.type === 'image') return false;
  return VIDEO_EXT_RE.test(media.name || '') || VIDEO_EXT_RE.test(media.url || '');
}

export function isJpegMedia(media: Pick<ProductImage, 'type' | 'name' | 'url'>): boolean {
  if (isVideoMedia(media)) return false;
  return JPEG_EXT_RE.test(media.url || '') || JPEG_EXT_RE.test(media.name || '');
}

export function isWebpMedia(media: Pick<ProductImage, 'type' | 'name' | 'url'>): boolean {
  if (isVideoMedia(media)) return false;
  return WEBP_EXT_RE.test(media.url || '') || WEBP_EXT_RE.test(media.name || '');
}

/**
 * Ensures an uploaded image file is JPEG for Instagram Graph API compatibility.
 * - Existing JPEG files are returned 100% untouched byte-for-byte.
 * - Videos and SVGs are returned untouched.
 * - PNG/WebP/AVIF/GIF images are converted to high-quality JPEG (0.94) on a white background.
 */
export async function ensureJpegForInstagram(
  file: File,
  quality = 0.94,
): Promise<{ file: File; converted: boolean }> {
  if (isVideoFile(file)) return { file, converted: false };
  const lowerName = (file.name || '').toLowerCase();
  if (
    file.type === 'image/jpeg' ||
    file.type === 'image/jpg' ||
    /\.jpe?g$/i.test(lowerName) ||
    file.type === 'image/svg+xml' ||
    /\.svg$/i.test(lowerName)
  ) {
    return { file, converted: false };
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadImage(objectUrl);
    const width = img.naturalWidth || img.width;
    const height = img.naturalHeight || img.height;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return { file, converted: false };

    // Fill white background so transparent PNGs/WebPs don't turn black in JPEG
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);

    const jpegBlob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/jpeg', quality),
    );
    if (!jpegBlob) return { file, converted: false };

    const baseName = file.name.replace(/\.[^.]+$/, '') || 'product-image';
    const convertedFile = new File([jpegBlob], `${baseName}.jpg`, {
      type: 'image/jpeg',
      lastModified: Date.now(),
    });
    return { file: convertedFile, converted: true };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

/**
 * Converts an already-uploaded image URL into a high-quality JPEG File
 * compatible with Instagram Graph API auto-publishing.
 */
export async function convertImageUrlToJpegFile(
  imageUrl: string,
  imageName: string,
  quality = 0.94,
): Promise<{ file: File; originalBytes: number; nextBytes: number } | null> {
  const blob = await urlToBlob(imageUrl);
  if (blob.type === 'image/jpeg' || blob.type === 'image/svg+xml') {
    return null;
  }

  const objectUrl = URL.createObjectURL(blob);
  try {
    const img = await loadImage(objectUrl);
    const width = img.naturalWidth || img.width;
    const height = img.naturalHeight || img.height;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('تعذر تهيئة معالج الصور في المتصفح.');

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);

    const jpegBlob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/jpeg', quality),
    );
    if (!jpegBlob) throw new Error('تعذر تحويل الصورة إلى JPEG.');

    const baseName = imageName.replace(/\.[^.]+$/, '') || 'product-image';
    const file = new File([jpegBlob], `${baseName}.jpg`, {
      type: 'image/jpeg',
      lastModified: Date.now(),
    });
    return { file, originalBytes: blob.size, nextBytes: jpegBlob.size };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export async function inspectImageAspectRatio(
  imageUrl: string,
): Promise<{ width: number; height: number; ratio: number } | null> {
  try {
    const img = await loadImage(imageUrl);
    const width = img.naturalWidth || img.width;
    const height = img.naturalHeight || img.height;
    if (!width || !height) return null;
    return { width, height, ratio: width / height };
  } catch {
    return null;
  }
}

export function formatBytesShort(bytes?: number): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

/**
 * Compresses an uploaded image file in the browser so localStorage stays lightweight
 * while keeping sharp product visual quality.
 */
export async function compressImageToDataUrl(
  file: File,
  maxDimension = 1280,
  quality = 0.84,
): Promise<string> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadImage(objectUrl);
    const { width, height } = fitDimensions(img.naturalWidth || img.width, img.naturalHeight || img.height, maxDimension);

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('تعذر تهيئة معالج الصور في المتصفح.');
    }

    ctx.drawImage(img, 0, 0, width, height);
    const mime = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
    return canvas.toDataURL(mime, quality);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export interface ArchiveImageResult {
  file: File | null;
  originalBytes: number;
  archivedBytes: number;
  format: 'webp' | 'jpeg';
}

/**
 * Converts an already-uploaded product image URL into a crisp, lightweight WebP
 * (max 1400px, quality 0.85) ready for Kazzameza Store & long-term Supabase archive.
 * Falls back to JPEG only if the browser does not support WebP encoding.
 * Skips SVG images or images that are already WebP, <= maxDimension, and smaller.
 */
export async function compressImageUrlForArchive(
  imageUrl: string,
  imageName: string,
  maxDimension = 1400,
  quality = 0.85,
): Promise<ArchiveImageResult> {
  if (/\.svg$/i.test(imageName) || /\.svg(\?|$)/i.test(imageUrl)) {
    return { file: null, originalBytes: 0, archivedBytes: 0, format: 'webp' };
  }

  const blob = await urlToBlob(imageUrl);
  if (blob.type === 'image/svg+xml') {
    return { file: null, originalBytes: blob.size, archivedBytes: blob.size, format: 'webp' };
  }

  const objectUrl = URL.createObjectURL(blob);
  try {
    const img = await loadImage(objectUrl);
    const origW = img.naturalWidth || img.width;
    const origH = img.naturalHeight || img.height;
    const { width, height } = fitDimensions(origW, origH, maxDimension);
    const wasResized = width !== origW || height !== origH;

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('تعذر تهيئة معالج الصور في المتصفح.');
    }

    ctx.drawImage(img, 0, 0, width, height);

    let compressedBlob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/webp', quality),
    );
    let format: 'webp' | 'jpeg' = 'webp';

    if (!compressedBlob || compressedBlob.type !== 'image/webp') {
      format = 'jpeg';
      ctx.save();
      ctx.globalCompositeOperation = 'destination-over';
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, width, height);
      ctx.restore();
      compressedBlob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, 'image/jpeg', quality),
      );
    }

    if (!compressedBlob) {
      throw new Error('تعذر ضغط وتحويل الصورة إلى WebP.');
    }

    const finalMime = format === 'webp' ? 'image/webp' : 'image/jpeg';
    const alreadySameFormat = blob.type === finalMime;
    if (alreadySameFormat && !wasResized && compressedBlob.size >= blob.size) {
      return { file: null, originalBytes: blob.size, archivedBytes: blob.size, format };
    }

    const baseName = imageName.replace(/\.[^.]+$/, '') || 'product-store';
    const ext = format === 'webp' ? 'webp' : 'jpg';
    const archivedFile = new File([compressedBlob], `${baseName}.${ext}`, {
      type: finalMime,
      lastModified: Date.now(),
    });

    return {
      file: archivedFile,
      originalBytes: blob.size,
      archivedBytes: compressedBlob.size,
      format,
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

function fitDimensions(w: number, h: number, maxDim: number): { width: number; height: number } {
  if (!w || !h) return { width: maxDim, height: maxDim };
  if (w <= maxDim && h <= maxDim) return { width: w, height: h };
  const ratio = Math.min(maxDim / w, maxDim / h);
  return {
    width: Math.round(w * ratio),
    height: Math.round(h * ratio),
  };
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('تعذر تحميل الصورة للمعالجة.'));
    img.src = src;
  });
}

async function urlToBlob(url: string): Promise<Blob> {
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error('تعذر قراءة ملف الصورة للتحميل.');
  }
  return res.blob();
}

function sanitizeFileName(name: string): string {
  return name
    .trim()
    .replace(/[\\/:*?"<>|]+/g, '-')
    .replace(/\s+/g, '-');
}

function getExtensionFromBlob(blob: Blob, fallbackName: string): string {
  if (blob.type === 'image/png') return 'png';
  if (blob.type === 'image/jpeg') return 'jpg';
  if (blob.type === 'image/webp') return 'webp';
  if (blob.type === 'image/svg+xml') return 'svg';
  if (blob.type === 'video/mp4') return 'mp4';
  if (blob.type === 'video/webm') return 'webm';
  if (blob.type === 'video/quicktime') return 'mov';
  const match = fallbackName.match(/\.([a-zA-Z0-9]+)$/);
  return match ? match[1] : 'png';
}

export async function downloadSingleImage(image: ProductImage, prefix = 'product'): Promise<void> {
  const blob = await urlToBlob(image.url);
  const ext = getExtensionFromBlob(blob, image.name);
  const baseName = sanitizeFileName(image.name.replace(/\.[^.]+$/, '') || prefix);
  const fileName = `${baseName}.${ext}`;

  const link = document.createElement('a');
  const objectUrl = URL.createObjectURL(blob);
  link.href = objectUrl;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);
}

export async function downloadAllImagesAsZip(
  productName: string,
  images: ProductImage[],
): Promise<void> {
  if (images.length === 0) return;

  const { default: JSZip } = await import('jszip');
  const zip = new JSZip();
  const folderName = sanitizeFileName(productName) || 'product-images';
  const folder = zip.folder(folderName);
  if (!folder) return;

  await Promise.all(
    images.map(async (img, idx) => {
      const blob = await urlToBlob(img.url);
      const ext = getExtensionFromBlob(blob, img.name);
      const cleanName = sanitizeFileName(img.name.replace(/\.[^.]+$/, '') || `image-${idx + 1}`);
      folder.file(`${String(idx + 1).padStart(2, '0')}-${cleanName}.${ext}`, blob);
    }),
  );

  const zipBlob = await zip.generateAsync({ type: 'blob' });
  const link = document.createElement('a');
  const objectUrl = URL.createObjectURL(zipBlob);
  link.href = objectUrl;
  link.download = `${folderName}-images.zip`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);
}

export async function copyImageToClipboard(imageUrl: string): Promise<void> {
  if (!navigator.clipboard || typeof ClipboardItem === 'undefined') {
    throw new Error('المتصفح لا يدعم نسخ الصور مباشرة، استخدم زر التحميل.');
  }

  const img = await loadImage(imageUrl);
  const canvas = document.createElement('canvas');
  canvas.width = img.naturalWidth || 800;
  canvas.height = img.naturalHeight || 800;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('تعذر معالجة الصورة للنسخ.');
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

  const pngBlob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!pngBlob) throw new Error('تعذر تحويل الصورة إلى PNG.');

  await navigator.clipboard.write([new ClipboardItem({ 'image/png': pngBlob })]);
}

export function isMobileShareSupported(): boolean {
  return typeof navigator !== 'undefined' && typeof navigator.share === 'function' && typeof navigator.canShare === 'function';
}

export async function shareProductImages(
  productName: string,
  images: ProductImage[],
): Promise<boolean> {
  if (!isMobileShareSupported() || images.length === 0) return false;

  const files: File[] = await Promise.all(
    images.map(async (img, idx) => {
      const blob = await urlToBlob(img.url);
      // Convert SVG demo images to PNG so mobile share sheets accept them cleanly
      if (blob.type === 'image/svg+xml') {
        const loaded = await loadImage(img.url);
        const canvas = document.createElement('canvas');
        canvas.width = loaded.naturalWidth || 800;
        canvas.height = loaded.naturalHeight || 800;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(loaded, 0, 0, canvas.width, canvas.height);
          const pngBlob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
          if (pngBlob) {
            return new File([pngBlob], `${sanitizeFileName(productName)}-${idx + 1}.png`, {
              type: 'image/png',
            });
          }
        }
      }
      const ext = getExtensionFromBlob(blob, img.name);
      const fallbackMime = isVideoMedia(img) ? 'video/mp4' : 'image/jpeg';
      return new File([blob], `${sanitizeFileName(productName)}-${idx + 1}.${ext}`, {
        type: blob.type || fallbackMime,
      });
    }),
  );

  if (!navigator.canShare({ files })) {
    return false;
  }

  await navigator.share({
    title: productName,
    files,
  });
  return true;
}
