import multer from 'multer';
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
export function createMemoryUploader(allowedMime, maxSizeMB = 10) {
  return multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: maxSizeMB * 1024 * 1024 },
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
