import multer from 'multer';
import sharp from 'sharp';
import { createHash } from 'crypto';
import { ObjectStorageService } from '../replit_integrations/object_storage/index.js';

// Shared instance — this class holds no per-request state, it's just a thin
// wrapper around the Object Storage bucket configured via env vars.
export const objectStorageService = new ObjectStorageService();

// All admin file uploads (catalog/portfolio/product/blog/review images,
// client documents) go through this instead of multer.diskStorage(). The
// container's disk is rebuilt from scratch on every deploy/redeploy, so
// anything written there at runtime — i.e. every admin upload — was
// silently wiped the next time the app was published. Files are buffered
// in memory here, then handed off to ObjectStorageService#uploadPublicBuffer
// which writes them to the persistent Object Storage bucket.
export function createMemoryUploader(allowedMime, maxSizeMB = 10, maxFiles = 10) {
  return multer({
    storage: multer.memoryStorage(),
    // Memory storage is intentional (we never write user files to disk), so
    // bound files and non-file multipart fields before Busboy buffers them.
    limits: {
      fileSize: maxSizeMB * 1024 * 1024,
      files: maxFiles,
      fields: 10,
      fieldSize: 16 * 1024,
      parts: maxFiles + 10,
      headerPairs: 100,
    },
    fileFilter: (_req, file, cb) => {
      if (allowedMime[file.mimetype]) cb(null, true);
      else cb(new Error('File type not allowed.'));
    },
  });
}

// Uploads a multer memory-storage file to Object Storage under
// public/<subfolder>/<prefix>-<timestamp>-<random>.<ext> and returns the
// site-relative URL to store in the DB (served by the /public-objects
// route registered in server/index.js).
export async function saveUploadedFile(file, subfolder, prefix, allowedMime) {
  const ext = allowedMime[file.mimetype] || 'bin';
  const filename = `${prefix}-${Date.now()}-${Math.round(Math.random() * 1e6)}.${ext}`;
  return objectStorageService.uploadPublicBuffer(file.buffer, subfolder, filename, file.mimetype);
}

const IMAGE_WIDTHS = [400, 800, 1600];
const MAX_IMAGE_PIXELS = 40_000_000;
const MAX_IMAGE_DIMENSION = 10_000;
const MAX_ACTIVE_IMAGE_JOBS = 2;
const MAX_QUEUED_IMAGE_JOBS = 12;
let activeImageJobs = 0;
const imageJobQueue = [];

async function acquireImageSlot() {
  if (activeImageJobs < MAX_ACTIVE_IMAGE_JOBS) {
    activeImageJobs++;
    return;
  }
  if (imageJobQueue.length >= MAX_QUEUED_IMAGE_JOBS) {
    throw new Error('Image processor is busy. Please try again in a moment.');
  }
  await new Promise((resolve) => imageJobQueue.push(resolve));
  activeImageJobs++;
}

function releaseImageSlot() {
  activeImageJobs--;
  imageJobQueue.shift()?.();
}

/**
 * Validates bytes rather than trusting multipart headers and writes WebP
 * derivatives only. The returned path is always the largest available
 * derivative; sibling variants are deterministically `${stem}-w{width}.webp`.
 * Animated GIFs are deliberately rejected: converting one with sharp would
 * silently turn it into a still image.
 */
export async function saveUploadedImage(file, subfolder, prefix) {
  await acquireImageSlot();
  try {
    return await processUploadedImage(file, subfolder, prefix);
  } finally {
    releaseImageSlot();
  }
}

async function processUploadedImage(file, subfolder, prefix) {
  if (!file?.buffer?.length) throw new Error('Image file is empty.');
  let metadata;
  try {
    metadata = await sharp(file.buffer, {
      animated: true,
      limitInputPixels: MAX_IMAGE_PIXELS,
      failOn: 'error',
    }).metadata();
  } catch (_) {
    throw new Error('Upload is not a valid supported image.');
  }

  if (!['jpeg', 'png', 'webp', 'gif'].includes(metadata.format)) {
    throw new Error('Upload is not a supported image format.');
  }
  if (metadata.pages > 1) {
    throw new Error('Animated GIFs are not supported for photo uploads. Upload a JPEG, PNG, or WebP instead.');
  }
  const orientedWidth = metadata.autoOrient?.width || metadata.width;
  const orientedHeight = metadata.autoOrient?.height || metadata.height;
  if (!orientedWidth || !orientedHeight ||
      orientedWidth > MAX_IMAGE_DIMENSION || orientedHeight > MAX_IMAGE_DIMENSION ||
      orientedWidth * orientedHeight > MAX_IMAGE_PIXELS) {
    throw new Error('Image dimensions are too large.');
  }

  const sourceHash = createHash('sha256').update(file.buffer).digest('hex').slice(0, 24);
  const safePrefix = String(prefix || 'image').replace(/[^a-z0-9_-]/gi, '-').slice(0, 64) || 'image';
  const stem = `${safePrefix}-${sourceHash}`;
  // Include the source width as the largest derivative when it falls between
  // breakpoints, and never enlarge a small source.
  const outputWidths = [...new Set([
    ...IMAGE_WIDTHS.filter((width) => width < orientedWidth),
    Math.min(1600, orientedWidth),
  ])].sort((a, b) => a - b);
  // Encode/upload one derivative at a time so a single request cannot retain
  // several full-size output buffers concurrently.
  const outputs = [];
  for (const width of outputWidths) {
    const buffer = await sharp(file.buffer, {
      limitInputPixels: MAX_IMAGE_PIXELS,
      failOn: 'error',
    })
      .rotate()
      .resize({ width, withoutEnlargement: true, fit: 'inside' })
      .webp({ quality: 82, effort: 4 })
      .toBuffer();
    const filename = `${stem}-w${width}.webp`;
    const path = await objectStorageService.uploadPublicBuffer(
      buffer, subfolder, filename, 'image/webp', {
        cacheControl: 'public, max-age=31536000, immutable',
        ifNotExists: true,
      }
    );
    outputs.push({ width, path, size: buffer.length });
  }
  const largest = outputs.reduce((best, item) => item.width > best.width ? item : best);
  return { path: largest.path, mimeType: 'image/webp', fileSize: largest.size, variants: outputs };
}
