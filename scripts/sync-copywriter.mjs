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

const IMAGE_MIME_BY_EXT = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.avif': 'image/avif',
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
      // Columns: | الرقم | المجلد | التاريخ | المنتج | ...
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
    // posts_history.md is optional; fallback title extraction will be used
  }
  return titleByFolder;
}

function extractProductTitle(folderName, postText, historyTitle) {
  if (historyTitle && historyTitle.trim()) {
    return historyTitle.trim();
  }
  // Fallback 1: look for product heading line starting with # (skipping hashtags line at bottom)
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
  // Fallback 2: folder name without numeric prefix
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

async function collectImages(folderPath) {
  const entries = await fs.readdir(folderPath, { withFileTypes: true });
  return entries
    .filter((entry) => {
      if (!entry.isFile()) return false;
      const ext = path.extname(entry.name).toLowerCase();
      return Boolean(IMAGE_MIME_BY_EXT[ext]);
    })
    .map((entry) => ({
      name: entry.name,
      fullPath: path.join(folderPath, entry.name),
      ext: path.extname(entry.name).toLowerCase(),
      mime: IMAGE_MIME_BY_EXT[path.extname(entry.name).toLowerCase()],
    }))
    .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
}

async function syncFolder(supabase, folder, historyTitles, options) {
  const postPath = path.join(folder.fullPath, 'post.txt');
  const markerPath = path.join(folder.fullPath, SYNC_MARKER_FILENAME);

  let rawPost;
  try {
    rawPost = await fs.readFile(postPath, 'utf8');
  } catch {
    console.log(`[SKIP] ${folder.name}: no post.txt found`);
    return { status: 'skipped' };
  }

  // Strip UTF-8 BOM if present while keeping exact post formatting verbatim
  const postText = rawPost.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').trim();
  if (!postText) {
    console.log(`[SKIP] ${folder.name}: post.txt is empty`);
    return { status: 'skipped' };
  }

  const postHash = sha256(postText);
  const title = extractProductTitle(folder.name, postText, historyTitles.get(folder.name));
  const existingMarker = await readJsonSafe(markerPath);

  if (existingMarker?.productId) {
    if (!options.update) {
      const changedNote = existingMarker.postHash && existingMarker.postHash !== postHash
        ? ' (post.txt modified — run with --update to sync caption)'
        : '';
      console.log(`[ALREADY SYNCED] ${folder.name} -> ${existingMarker.productId}${changedNote}`);
      return { status: 'already_synced', productId: existingMarker.productId };
    }

    if (options.dryRun) {
      console.log(`[DRY-RUN UPDATE] ${folder.name} -> ${existingMarker.productId} ("${title}")`);
      return { status: 'dry_run' };
    }

    const now = new Date().toISOString();
    const { data, error } = await supabase
      .from('products')
      .update({
        name: title,
        content: { facebook: postText, instagram: postText },
        updated_at: now,
      })
      .eq('id', existingMarker.productId)
      .select('id, name')
      .single();

    if (error || !data) {
      throw new Error(`Failed updating product ${existingMarker.productId}: ${error?.message || 'unknown error'}`);
    }

    await fs.writeFile(
      markerPath,
      JSON.stringify(
        {
          ...existingMarker,
          name: title,
          postHash,
          updatedAt: now,
        },
        null,
        2,
      ),
      'utf8',
    );

    console.log(`[UPDATED] ${folder.name} -> "${title}" (${data.id})`);
    return { status: 'updated', productId: data.id, name: title };
  }

  const imageFiles = await collectImages(folder.fullPath);
  if (imageFiles.length === 0) {
    console.log(`[SKIP] ${folder.name}: no image files found`);
    return { status: 'skipped' };
  }

  if (options.dryRun) {
    console.log(
      `[DRY-RUN UPLOAD] ${folder.name} -> "${title}" (${imageFiles.length} image(s), ${postText.length} chars)`,
    );
    return { status: 'dry_run' };
  }

  const uploadedImages = [];
  const uploadedPaths = [];

  try {
    for (const img of imageFiles) {
      const buffer = await fs.readFile(img.fullPath);
      const imgId = crypto.randomUUID();
      const cleanExt = img.ext.replace(/^\./, '') || 'jpg';
      const storagePath = `products/${Date.now()}-${imgId}.${cleanExt}`;

      const { error: uploadError } = await supabase.storage
        .from(STORAGE_BUCKET)
        .upload(storagePath, buffer, {
          upsert: false,
          contentType: img.mime,
        });

      if (uploadError) {
        throw new Error(`Failed uploading image ${img.name}: ${uploadError.message}`);
      }

      uploadedPaths.push(storagePath);
      const { data: publicUrlData } = supabase.storage
        .from(STORAGE_BUCKET)
        .getPublicUrl(storagePath);

      uploadedImages.push({
        id: imgId,
        name: img.name,
        url: publicUrlData.publicUrl,
        path: storagePath,
      });
    }

    const now = new Date().toISOString();
    const productId = crypto.randomUUID();
    const { data, error: insertError } = await supabase
      .from('products')
      .insert({
        id: productId,
        name: title,
        notes: '',
        images: uploadedImages,
        content: {
          facebook: postText,
          instagram: postText,
        },
        published: {
          done: false,
          target: 'social_store',
          social: false,
          store: false,
          scheduledAt: null,
          metaStatus: 'draft',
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
          imageCount: uploadedImages.length,
          postHash,
          syncedAt: now,
        },
        null,
        2,
      ),
      'utf8',
    );

    console.log(
      `[UPLOADED] ${folder.name} -> "${title}" | id=${data.id} | images=${uploadedImages.length} | chars=${postText.length}`,
    );
    return { status: 'uploaded', productId: data.id, name: title, imageCount: uploadedImages.length };
  } catch (err) {
    if (uploadedPaths.length > 0) {
      await supabase.storage.from(STORAGE_BUCKET).remove(uploadedPaths);
    }
    throw err;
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

  if (folders.length === 0) {
    console.log('No product folders found in', productsDir);
    return;
  }

  let uploaded = 0;
  let updated = 0;
  let alreadySynced = 0;
  let skipped = 0;

  for (const folder of folders) {
    const res = await syncFolder(supabase, folder, historyTitles, options);
    if (res.status === 'uploaded') uploaded += 1;
    else if (res.status === 'updated') updated += 1;
    else if (res.status === 'already_synced') alreadySynced += 1;
    else if (res.status === 'skipped') skipped += 1;
  }

  console.log(
    `Done. uploaded=${uploaded}, updated=${updated}, already_synced=${alreadySynced}, skipped=${skipped}`,
  );
}

main().catch((err) => {
  console.error('Sync failed:', err instanceof Error ? err.message : err);
  process.exit(1);
});
