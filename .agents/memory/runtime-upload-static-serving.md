---
name: Runtime uploads must go to persistent storage, not container disk
description: Admin file uploads (images, documents) were written to local disk via multer.diskStorage; the container disk is wiped on every redeploy, so every uploaded file was lost on republish, not just 404ing in prod.
---

Any admin-uploaded file (catalog materials, portfolio projects, product images, blog covers, review photos, client documents) must never be written to the app's own filesystem with `multer.diskStorage()`. The Replit container's disk is rebuilt from scratch on every deploy/redeploy — files written there at runtime (i.e. every admin upload) are silently gone the next time the app is republished, even though the upload appeared to succeed at the time.

**Why:** this was first misdiagnosed as a narrower issue (prod only serving `dist/`, runtime uploads 404ing — see history below), but the real root cause is broader: the disk itself doesn't survive a redeploy at all, in dev or prod. A static-mount fix only papers over it until the next publish wipes the files.

**How to apply:** route all admin/user file uploads through Replit Object Storage instead of disk. Pattern used here: `multer.memoryStorage()` to buffer the file, then `ObjectStorageService#uploadPublicBuffer(buffer, subfolder, filename, contentType)` to write it to the persistent bucket, returning a `/public-objects/<subfolder>/<filename>` URL. Serve those URLs via a catch-all route (`GET /public-objects/:filePath(*)`) that streams the file back from the bucket — do NOT rely on `express.static` for anything uploaded after build time. Keep the old `/images` disk-based static mount only for pre-existing files already baked into the repo (e.g. seed product photos checked into git); never point new uploads at it.
