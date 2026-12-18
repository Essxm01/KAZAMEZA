import type { ProductImage } from '../types';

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

const CLOUD_SMALL_FILE_THRESHOLD_BYTES = 350 * 1024;

/**
 * Smart compression before uploading to Supabase Storage:
 * - Preserves SVG files as-is.
 * - Preserves already-small files (<= 350 KB and <= 1600px on both sides).
 * - Resizes larger images to max 1600px and encodes as high-quality JPEG (0.86)
 *   for 80-90% storage/bandwidth savings and full Instagram/Facebook Graph API compatibility.
 */
export async function compressImageForCloudUpload(
  file: File,
  maxDimension = 1600,
  quality = 0.86,
): Promise<File> {
  if (file.type === 'image/svg+xml' || /\.svg$/i.test(file.name)) {
    return file;
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadImage(objectUrl);
    const origW = img.naturalWidth || img.width;
    const origH = img.naturalHeight || img.height;

    const alreadyCompact =
      file.size <= CLOUD_SMALL_FILE_THRESHOLD_BYTES &&
      origW > 0 &&
      origH > 0 &&
      origW <= maxDimension &&
      origH <= maxDimension;

    if (alreadyCompact) {
      return file;
    }

    const { width, height } = fitDimensions(origW, origH, maxDimension);
    const wasResized = width !== origW || height !== origH;

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return file;
    }

    // Fill white background before drawing in case source image has alpha transparency
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);

    const compressedBlob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/jpeg', quality),
    );
    if (!compressedBlob) {
      return file;
    }

    if (!wasResized && compressedBlob.size >= file.size) {
      return file;
    }

    const baseName = file.name.replace(/\.[^.]+$/, '') || 'product-image';
    return new File([compressedBlob], `${baseName}.jpg`, {
      type: 'image/jpeg',
      lastModified: Date.now(),
    });
  } catch {
    // Fallback safely to the original file if browser cannot decode it on canvas
    return file;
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
      return new File([blob], `${sanitizeFileName(productName)}-${idx + 1}.${ext}`, {
        type: blob.type || 'image/jpeg',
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
