import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createClient } from '@supabase/supabase-js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..');

const DEFAULT_COPYWRITER_DIR = 'D:\\Copywriter';
const STORAGE_BUCKET = 'product-images';
const SYNC_MARKER_FILENAME = '.kazameza-social.json';
const FREE_STORAGE_LIMIT_MB = 1024;
const MAX_VIDEO_MB = 25;
const WARN_VIDEO_MB = 8;
const META_ACTIVE_SLOTS = [
  { hour: 14, minute: 0 },
  { hour: 19, minute: 0 },
  { hour: 22, minute: 0 },
  { hour: 23, minute: 0 },
];

function pad2(n) {
  return String(n).padStart(2, '0');
}

function getCairoNowParts(now = new Date()) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Africa/Cairo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(now);
  const pick = (type) => Number(parts.find((p) => p.type === type)?.value ?? 0);
  return {
    year: pick('year'),
    month: pick('month'),
    day: pick('day'),
    hour: pick('hour') % 24,
    minute: pick('minute'),
  };
}

function addCalendarDays(year, month, day, offset) {
  const dt = new Date(Date.UTC(year, month - 1, day + offset));
  return {
    year: dt.getUTCFullYear(),
    month: dt.getUTCMonth() + 1,
    day: dt.getUTCDate(),
  };
}

function normalizeScheduledAt(raw) {
  if (typeof raw !== 'string') return null;
  const m = raw.trim().match(/^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2})/);
  return m ? m[1] : null;
}

async function fetchOccupiedSlots(supabase) {
  const occupied = new Set();
  const { data, error } = await supabase.from('products').select('published');
  if (error) {
    console.warn('[WARN] Could not fetch existing scheduled slots:', error.message);
    return occupied;
  }
  for (const row of data ?? []) {
    const norm = normalizeScheduledAt(row?.published?.scheduledAt);
    if (norm) occupied.add(norm);
  }
  return occupied;
}

function findNextAvailableSlot(occupied, now = new Date()) {
  const cairo = getCairoNowParts(now);
  const nowMinutes = cairo.hour * 60 + cairo.minute;
  let fallback = null;
  for (let offset = 0; offset < 30; offset += 1) {
    const d = addCalendarDays(cairo.year, cairo.month, cairo.day, offset);
    for (const slot of META_ACTIVE_SLOTS) {
      const slotMinutes = slot.hour * 60 + slot.minute;
      if (offset === 0 && slotMinutes <= nowMinutes + 25) continue;
      const value = `${d.year}-${pad2(d.month)}-${pad2(d.day)}T${pad2(slot.hour)}:${pad2(slot.minute)}`;
      if (!fallback) fallback = value;
      if (!occupied.has(value)) {
        occupied.add(value);
        return value;
      }
    }
  }
  if (fallback) occupied.add(fallback);
  return fallback;
}

const IMAGE_MIME_BY_EXT = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.avif': 'image/avif',
};

const VIDEO_MIME_BY_EXT = {
  '.mp4': 'video/mp4',
  '.mov': 'video/quicktime',
  '.webm': 'video/webm',
  '.m4v': 'video/mp4',
};

function parseArgs(argv) {
  const args = {
    sourceDir: DEFAULT_COPYWRITER_DIR,
    folder: null,
    update: false,
    dryRun: false,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token === '--update') {
      args.update = true;
    } else if (token === '--dry-run') {
      args.dryRun = true;
    } else if (token === '--folder' && argv[i + 1]) {
      args.folder = argv[i + 1];
      i += 1;
    } else if (token === '--source' && argv[i + 1]) {
      args.sourceDir = argv[i + 1];
      i += 1;
    }
  }
  return args;
}

async function loadSupabaseConfig() {
  const envPath = path.join(REPO_ROOT, '.env.production');
  const raw = await fs.readFile(envPath, 'utf8');
  const map = new Map();
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    const val = trimmed.slice(eqIdx + 1).trim();
    map.set(key, val);
  }
  const url = process.env.VITE_SUPABASE_URL || map.get('VITE_SUPABASE_URL');
  const anonKey = process.env.VITE_SUPABASE_ANON_KEY || map.get('VITE_SUPABASE_ANON_KEY');
  if (!url || !anonKey) {
    throw new Error('Missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY in .env.production');
  }
  return { url, anonKey };
}

async function parsePostsHistoryTitles(copywriterDir) {
  const historyPath = path.join(copywriterDir, 'posts_history.md');
  const titleByFolder = new Map();
  try {
    const raw = await fs.readFile(historyPath, 'utf8');
    for (const line of raw.split(/\r?\n/)) {
      if (!line.trim().startsWith('|')) continue;
      const cells = line
        .split('|')
        .slice(1, -1)
        .map((c) => c.trim());
      if (cells.length < 4) continue;
      const folderCell = cells[1].replace(/^`|`$/g, '').trim();
      const productName = cells[3].trim();
      if (!folderCell || !productName || folderCell === 'المجلد' || folderCell.startsWith('---')) {
        continue;
      }
      const baseName = path.basename(folderCell.replace(/\\/g, '/'));
      titleByFolder.set(baseName, productName);
    }
  } catch {
    // posts_history.md is optional
  }
  return titleByFolder;
}

function extractProductTitle(folderName, postText, historyTitle) {
  if (historyTitle && historyTitle.trim()) {
    return historyTitle.trim();
  }
  const lines = postText.split(/\r?\n/).map((l) => l.trim());
  for (const line of lines.slice(0, 8)) {
    if (line.startsWith('#') && !line.startsWith('#الأكثر') && line.includes(' ')) {
      const cleaned = line
        .replace(/^#+\s*/, '')
        .replace(/[🥇👑💎🔥✨]+/gu, '')
        .trim();
      if (cleaned.length >= 4) return cleaned;
    }
  }
  return folderName.replace(/^\d+[_-]+/, '').replace(/_/g, ' ').trim() || folderName;
}

function sha256(text) {
  return crypto.createHash('sha256').update(text, 'utf8').digest('hex');
}

async function readJsonSafe(filePath) {
  try {
    const raw = await fs.readFile(filePath, 'utf8');
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

async function listProductFolders(productsDir, singleFolder) {
  if (singleFolder) {
    const candidate = path.isAbsolute(singleFolder)
      ? singleFolder
      : path.join(productsDir, singleFolder);
    const stat = await fs.stat(candidate);
    if (!stat.isDirectory()) {
      throw new Error(`Not a directory: ${candidate}`);
    }
    return [{ name: path.basename(candidate), fullPath: candidate }];
  }

  const entries = await fs.readdir(productsDir, { withFileTypes: true });
  return entries
    .filter((entry) => entry.isDirectory() && !entry.name.startsWith('.'))
    .map((entry) => ({
      name: entry.name,
      fullPath: path.join(productsDir, entry.name),
    }))
    .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
}

async function collectMediaFiles(folderPath) {
  const entries = await fs.readdir(folderPath, { withFileTypes: true });
  const images = [];
  const videos = [];

  for (const entry of entries) {
    if (!entry.isFile()) continue;
    const ext = path.extname(entry.name).toLowerCase();
    const fullPath = path.join(folderPath, entry.name);
    if (IMAGE_MIME_BY_EXT[ext]) {
      const stat = await fs.stat(fullPath);
      images.push({
        name: entry.name,
        fullPath,
        ext,
        mime: IMAGE_MIME_BY_EXT[ext],
        type: 'image',
        sizeBytes: stat.size,
      });
    } else if (VIDEO_MIME_BY_EXT[ext]) {
      const stat = await fs.stat(fullPath);
      const sizeMB = stat.size / (1024 * 1024);
      if (sizeMB > MAX_VIDEO_MB) {
        console.warn(
          `[WARN] Skipping oversized video ${entry.name} (${sizeMB.toFixed(1)} MB > ${MAX_VIDEO_MB} MB safe limit)`,
        );
        continue;
      }
      if (sizeMB > WARN_VIDEO_MB) {
        console.warn(
          `[WARN] Video ${entry.name} is ${sizeMB.toFixed(1)} MB (recommended <= ${WARN_VIDEO_MB} MB to protect Supabase 1 GB storage / 5 GB monthly egress)`,
        );
      }
      videos.push({
        name: entry.name,
        fullPath,
        ext,
        mime: VIDEO_MIME_BY_EXT[ext],
        type: 'video',
        sizeBytes: stat.size,
      });
    }
  }

  // Always order images first (so image_01 is cover), followed by videos
  images.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
  videos.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
  return [...images, ...videos];
}

async function uploadMediaList(supabase, mediaFiles) {
  const uploadedItems = [];
  const uploadedPaths = [];

  try {
    for (const item of mediaFiles) {
      const buffer = await fs.readFile(item.fullPath);
      const itemId = crypto.randomUUID();
      const cleanExt = item.ext.replace(/^\./, '') || (item.type === 'video' ? 'mp4' : 'jpg');
      const storagePath = `products/${Date.now()}-${itemId}.${cleanExt}`;

      const { error: uploadError } = await supabase.storage
        .from(STORAGE_BUCKET)
        .upload(storagePath, buffer, {
          upsert: false,
          contentType: item.mime,
        });

      if (uploadError) {
        throw new Error(`Failed uploading ${item.type} ${item.name}: ${uploadError.message}`);
      }

      uploadedPaths.push(storagePath);
      const { data: publicUrlData } = supabase.storage
        .from(STORAGE_BUCKET)
        .getPublicUrl(storagePath);

      uploadedItems.push({
        id: itemId,
        name: item.name,
        url: publicUrlData.publicUrl,
        path: storagePath,
        type: item.type,
        sizeBytes: buffer.length,
      });
    }
    return { uploadedItems, uploadedPaths };
  } catch (err) {
    if (uploadedPaths.length > 0) {
      await supabase.storage.from(STORAGE_BUCKET).remove(uploadedPaths);
    }
    throw err;
  }
}

async function syncFolder(supabase, folder, historyTitles, options, occupiedSlots) {
  const postPath = path.join(folder.fullPath, 'post.txt');
  const markerPath = path.join(folder.fullPath, SYNC_MARKER_FILENAME);

  let rawPost;
  try {
    rawPost = await fs.readFile(postPath, 'utf8');
  } catch {
    console.log(`[SKIP] ${folder.name}: no post.txt found`);
    return { status: 'skipped' };
  }

  const postText = rawPost.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').trim();
  if (!postText) {
    console.log(`[SKIP] ${folder.name}: post.txt is empty`);
    return { status: 'skipped' };
  }

  const postHash = sha256(postText);
  const title = extractProductTitle(folder.name, postText, historyTitles.get(folder.name));
  const mediaFiles = await collectMediaFiles(folder.fullPath);
  const existingMarker = await readJsonSafe(markerPath);

  if (existingMarker?.productId) {
    if (!options.update) {
      const changedNote = existingMarker.postHash && existingMarker.postHash !== postHash
        ? ' (post.txt modified — run with --update to sync)'
        : '';
      console.log(`[ALREADY SYNCED] ${folder.name} -> ${existingMarker.productId}${changedNote}`);
      return { status: 'already_synced', productId: existingMarker.productId };
    }

    const { data: existingRow, error: fetchError } = await supabase
      .from('products')
      .select('id, name, images')
      .eq('id', existingMarker.productId)
      .single();

    if (fetchError || !existingRow) {
      throw new Error(
        `Product ${existingMarker.productId} not found in Supabase: ${fetchError?.message || 'missing row'}`,
      );
    }

    const currentMedia = Array.isArray(existingRow.images) ? existingRow.images : [];
    const existingNames = new Set(currentMedia.map((m) => String(m.name || '').toLowerCase()));
    const missingMediaFiles = mediaFiles.filter((m) => !existingNames.has(m.name.toLowerCase()));

    if (options.dryRun) {
      console.log(
        `[DRY-RUN UPDATE] ${folder.name} -> ${existingMarker.productId} ("${title}", +${missingMediaFiles.length} new media file(s))`,
      );
      return { status: 'dry_run' };
    }

    let uploadedItems = [];
    let uploadedPaths = [];
    if (missingMediaFiles.length > 0) {
      const res = await uploadMediaList(supabase, missingMediaFiles);
      uploadedItems = res.uploadedItems;
      uploadedPaths = res.uploadedPaths;
    }

    const mergedMedia = [...currentMedia, ...uploadedItems];
    const now = new Date().toISOString();
    const { data, error } = await supabase
      .from('products')
      .update({
        name: title,
        images: mergedMedia,
        content: { facebook: postText, instagram: postText },
        updated_at: now,
      })
      .eq('id', existingMarker.productId)
      .select('id, name')
      .single();

    if (error || !data) {
      if (uploadedPaths.length > 0) {
        await supabase.storage.from(STORAGE_BUCKET).remove(uploadedPaths);
      }
      throw new Error(`Failed updating product ${existingMarker.productId}: ${error?.message || 'unknown error'}`);
    }

    const imgCount = mergedMedia.filter((m) => m.type !== 'video' && !/\.(mp4|mov|webm|m4v)$/i.test(m.name || '')).length;
    const vidCount = mergedMedia.length - imgCount;

    await fs.writeFile(
      markerPath,
      JSON.stringify(
        {
          ...existingMarker,
          name: title,
          imageCount: imgCount,
          videoCount: vidCount,
          postHash,
          updatedAt: now,
        },
        null,
        2,
      ),
      'utf8',
    );

    console.log(
      `[UPDATED] ${folder.name} -> "${title}" (${data.id}) | images=${imgCount} | videos=${vidCount} (+${uploadedItems.length} added)`,
    );
    return { status: 'updated', productId: data.id, name: title };
  }

  if (mediaFiles.length === 0) {
    console.log(`[SKIP] ${folder.name}: no image or video files found`);
    return { status: 'skipped' };
  }

  const imgFilesCount = mediaFiles.filter((m) => m.type === 'image').length;
  const vidFilesCount = mediaFiles.filter((m) => m.type === 'video').length;

  if (options.dryRun) {
    const previewSlot = findNextAvailableSlot(new Set(occupiedSlots));
    console.log(
      `[DRY-RUN UPLOAD] ${folder.name} -> "${title}" (${imgFilesCount} image(s), ${vidFilesCount} video(s), ${postText.length} chars, auto-slot=${previewSlot})`,
    );
    return { status: 'dry_run' };
  }

  const { uploadedItems, uploadedPaths } = await uploadMediaList(supabase, mediaFiles);

  try {
    const now = new Date().toISOString();
    const productId = crypto.randomUUID();
    const nextSlot = findNextAvailableSlot(occupiedSlots);
    const metaRequestId = crypto.randomUUID();
    const { data, error: insertError } = await supabase
      .from('products')
      .insert({
        id: productId,
        name: title,
        notes: '',
        images: uploadedItems,
        content: {
          facebook: postText,
          instagram: postText,
        },
        published: {
          done: false,
          target: 'social_store',
          social: false,
          store: false,
          scheduledAt: nextSlot,
          metaStatus: 'ready',
          metaRequestId,
          metaRequestedAt: now,
          imagesArchived: false,
        },
        created_at: now,
        updated_at: now,
      })
      .select('id, name')
      .single();

    if (insertError || !data) {
      throw new Error(`Failed inserting product "${title}": ${insertError?.message || 'unknown error'}`);
    }

    await fs.writeFile(
      markerPath,
      JSON.stringify(
        {
          productId: data.id,
          folderName: folder.name,
          name: title,
          imageCount: imgFilesCount,
          videoCount: vidFilesCount,
          postHash,
          syncedAt: now,
        },
        null,
        2,
      ),
      'utf8',
    );

    console.log(
      `[UPLOADED] ${folder.name} -> "${title}" | id=${data.id} | images=${imgFilesCount} | videos=${vidFilesCount} | chars=${postText.length} | metaStatus=ready | slot=${nextSlot}`,
    );
    return { status: 'uploaded', productId: data.id, name: title };
  } catch (err) {
    if (uploadedPaths.length > 0) {
      await supabase.storage.from(STORAGE_BUCKET).remove(uploadedPaths);
    }
    throw err;
  }
}

async function printStorageQuotaReport(supabase) {
  let totalBytes = 0;
  let imageCount = 0;
  let videoCount = 0;
  let imageBytes = 0;
  let videoBytes = 0;
  let offset = 0;
  const pageSize = 1000;

  while (true) {
    const { data, error } = await supabase.storage
      .from(STORAGE_BUCKET)
      .list('products', { limit: pageSize, offset });

    if (error) {
      console.warn('[STORAGE] Could not read storage usage:', error.message);
      return;
    }

    const items = data ?? [];
    for (const item of items) {
      const size = Number(item.metadata?.size ?? 0);
      const safeSize = Number.isFinite(size) ? size : 0;
      totalBytes += safeSize;
      const isVid =
        Boolean(item.metadata?.mimetype?.startsWith('video/')) ||
        /\.(mp4|mov|webm|m4v)$/i.test(item.name || '');
      if (isVid) {
        videoCount += 1;
        videoBytes += safeSize;
      } else {
        imageCount += 1;
        imageBytes += safeSize;
      }
    }

    if (items.length < pageSize) break;
    offset += pageSize;
  }

  const totalMB = totalBytes / (1024 * 1024);
  const imageMB = imageBytes / (1024 * 1024);
  const videoMB = videoBytes / (1024 * 1024);
  const percent = (totalMB / FREE_STORAGE_LIMIT_MB) * 100;
  const remainingMB = Math.max(0, FREE_STORAGE_LIMIT_MB - totalMB);

  console.log(
    `[STORAGE] ${totalMB.toFixed(2)} MB / ${FREE_STORAGE_LIMIT_MB} MB (${percent.toFixed(1)}%) | ${imageCount} images (${imageMB.toFixed(2)} MB) + ${videoCount} videos (${videoMB.toFixed(2)} MB) | Remaining: ${remainingMB.toFixed(2)} MB`,
  );

  if (percent >= 85) {
    console.warn(
      '[ALERT] Supabase Free Storage >= 85%! Archive/delete old published videos & images immediately.',
    );
  } else if (percent >= 55 || videoMB >= 300) {
    console.warn(
      '[NOTICE] Storage >= 55% or Videos >= 300 MB. Delete videos from finished products to protect 1 GB storage & 5 GB/mo egress.',
    );
  }
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  const productsDir = path.join(options.sourceDir, 'products');

  try {
    await fs.access(productsDir);
  } catch {
    throw new Error(`Copywriter products directory not found: ${productsDir}`);
  }

  const { url, anonKey } = await loadSupabaseConfig();
  const supabase = createClient(url, anonKey);
  const historyTitles = await parsePostsHistoryTitles(options.sourceDir);
  const folders = await listProductFolders(productsDir, options.folder);
  const occupiedSlots = await fetchOccupiedSlots(supabase);

  if (folders.length === 0) {
    console.log('No product folders found in', productsDir);
    return;
  }

  let uploaded = 0;
  let updated = 0;
  let alreadySynced = 0;
  let skipped = 0;

  for (const folder of folders) {
    const res = await syncFolder(supabase, folder, historyTitles, options, occupiedSlots);
    if (res.status === 'uploaded') uploaded += 1;
    else if (res.status === 'updated') updated += 1;
    else if (res.status === 'already_synced') alreadySynced += 1;
    else if (res.status === 'skipped') skipped += 1;
  }

  console.log(
    `Done. uploaded=${uploaded}, updated=${updated}, already_synced=${alreadySynced}, skipped=${skipped}`,
  );

  if (!options.dryRun) {
    await printStorageQuotaReport(supabase);
  }
}

main().catch((err) => {
  console.error('Sync failed:', err instanceof Error ? err.message : err);
  process.exit(1);
});
