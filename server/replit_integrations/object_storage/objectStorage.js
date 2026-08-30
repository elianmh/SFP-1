import { Storage } from "@google-cloud/storage";
import { randomUUID } from "crypto";

const REPLIT_SIDECAR_ENDPOINT = "http://127.0.0.1:1106";

// The object storage client is used to interact with the object storage service.
export const objectStorageClient = new Storage({
  credentials: {
    audience: "replit",
    subject_token_type: "access_token",
    token_url: `${REPLIT_SIDECAR_ENDPOINT}/token`,
    type: "external_account",
    credential_source: {
      url: `${REPLIT_SIDECAR_ENDPOINT}/credential`,
      format: {
        type: "json",
        subject_token_field_name: "access_token",
      },
    },
    universe_domain: "googleapis.com",
  },
  projectId: "",
});

export class ObjectNotFoundError extends Error {
  constructor() {
    super("Object not found");
    this.name = "ObjectNotFoundError";
    Object.setPrototypeOf(this, ObjectNotFoundError.prototype);
  }
}

function parseObjectPath(path) {
  if (!path.startsWith("/")) {
    path = `/${path}`;
  }
  const pathParts = path.split("/");
  if (pathParts.length < 3) {
    throw new Error("Invalid path: must contain at least a bucket name");
  }
  const bucketName = pathParts[1];
  const objectName = pathParts.slice(2).join("/");
  return { bucketName, objectName };
}

export class ObjectStorageService {
  // Gets the public object search paths (bucket-relative dirs that are served publicly).
  getPublicObjectSearchPaths() {
    const pathsStr = process.env.PUBLIC_OBJECT_SEARCH_PATHS || "";
    const paths = Array.from(
      new Set(
        pathsStr
          .split(",")
          .map((p) => p.trim())
          .filter((p) => p.length > 0)
      )
    );
    if (paths.length === 0) {
      throw new Error(
        "PUBLIC_OBJECT_SEARCH_PATHS not set. Create a bucket in 'Object Storage' tool."
      );
    }
    return paths;
  }

  getPrivateObjectDir() {
    const dir = process.env.PRIVATE_OBJECT_DIR || "";
    if (!dir) {
      throw new Error("PRIVATE_OBJECT_DIR not set. Create a bucket in 'Object Storage' tool.");
    }
    return dir;
  }

  // Uploads a buffer directly to a subfolder under the first public search path.
  // Returns the site-relative URL the file can be served from (/public-objects/<subfolder>/<filename>).
  async uploadPublicBuffer(buffer, subfolder, filename, contentType, options = {}) {
    const [basePath] = this.getPublicObjectSearchPaths();
    const fullPath = `${basePath}/${subfolder}/${filename}`;
    const { bucketName, objectName } = parseObjectPath(fullPath);
    const bucket = objectStorageClient.bucket(bucketName);
    const file = bucket.file(objectName);
    const publicUrl = `/public-objects/${subfolder}/${filename}`;
    try {
      // Generation-match is atomic. Content-addressed filenames make an
      // already-existing object equivalent to a successful idempotent write.
      await file.save(buffer, {
        contentType: contentType || "application/octet-stream",
        metadata: { cacheControl: options.cacheControl || "public, max-age=31536000, immutable" },
        resumable: false,
        ...(options.ifNotExists ? { preconditionOpts: { ifGenerationMatch: 0 } } : {}),
      });
      return publicUrl;
    } catch (error) {
      if (options.ifNotExists && Number(error?.code) === 412) return publicUrl;
      throw error;
    }
  }

  // Used by maintenance jobs. Only accepts public URLs, never arbitrary bucket paths.
  async downloadPublicBuffer(publicUrl) {
    if (!publicUrl || !publicUrl.startsWith("/public-objects/")) {
      throw new Error("Only /public-objects URLs may be downloaded");
    }
    const file = await this.searchPublicObject(publicUrl.slice("/public-objects/".length));
    if (!file) throw new ObjectNotFoundError();
    const [buffer] = await file.download();
    return buffer;
  }

  // Deletes a public object previously uploaded via uploadPublicBuffer, given its
  // /public-objects/<subfolder>/<filename> URL. Silently no-ops if not found.
  async deletePublicObject(publicUrl) {
    if (!publicUrl || !publicUrl.startsWith("/public-objects/")) return;
    const relative = publicUrl.slice("/public-objects/".length);
    const [basePath] = this.getPublicObjectSearchPaths();
    const fullPath = `${basePath}/${relative}`;
    const { bucketName, objectName } = parseObjectPath(fullPath);
    const bucket = objectStorageClient.bucket(bucketName);
    const file = bucket.file(objectName);
    try {
      await file.delete();
    } catch (_) { /* already gone or never existed */ }
  }

  // Searches for a public object across all configured search paths.
  async searchPublicObject(filePath) {
    for (const searchPath of this.getPublicObjectSearchPaths()) {
      const fullPath = `${searchPath}/${filePath}`;
      const { bucketName, objectName } = parseObjectPath(fullPath);
      const bucket = objectStorageClient.bucket(bucketName);
      const file = bucket.file(objectName);
      const [exists] = await file.exists();
      if (exists) return file;
    }
    return null;
  }

  // Streams a GCS file to an Express response.
  async downloadObject(file, res, cacheTtlSec = 31536000) {
    try {
      const [metadata] = await file.getMetadata();
      const etag = formatEtag(metadata.etag);
      const lastModified = metadata.updated ? new Date(metadata.updated) : null;
      res.set({
        "Content-Type": metadata.contentType || "application/octet-stream",
        "Content-Length": metadata.size,
        "Cache-Control": metadata.cacheControl || `public, max-age=${cacheTtlSec}, immutable`,
        ...(etag ? { ETag: etag } : {}),
        ...(lastModified ? { "Last-Modified": lastModified.toUTCString() } : {}),
      });
      if (
        (etag && reqMatchesEtag(res.req, etag))
        || (!res.req?.headers?.['if-none-match'] && lastModified && reqModifiedSince(res.req, lastModified))
      ) {
        res.removeHeader("Content-Length");
        return res.status(304).end();
      }
      const stream = file.createReadStream();
      stream.on("error", (err) => {
        console.error("[ObjectStorage] Stream error:", err);
        if (!res.headersSent) res.status(500).json({ error: "Error streaming file" });
      });
      stream.pipe(res);
    } catch (error) {
      console.error("[ObjectStorage] Error downloading file:", error);
      if (!res.headersSent) res.status(500).json({ error: "Error downloading file" });
    }
  }

  // Gets a presigned PUT URL for a private upload (used only if a protected upload flow is needed later).
  async getObjectEntityUploadURL() {
    const privateObjectDir = this.getPrivateObjectDir();
    const objectId = randomUUID();
    const fullPath = `${privateObjectDir}/uploads/${objectId}`;
    const { bucketName, objectName } = parseObjectPath(fullPath);
    return signObjectURL({ bucketName, objectName, method: "PUT", ttlSec: 900 });
  }
}

function formatEtag(value) {
  if (!value) return null;
  const etag = String(value).trim();
  return etag.startsWith('"') || etag.startsWith('W/"') ? etag : `"${etag}"`;
}

function reqMatchesEtag(req, etag) {
  const value = req?.headers?.['if-none-match'];
  const weakValue = (tag) => String(tag || '').trim().replace(/^W\//, '');
  return value === '*' || String(value || '').split(',').some((tag) => weakValue(tag) === weakValue(etag));
}

function reqModifiedSince(req, lastModified) {
  const value = req?.headers?.['if-modified-since'];
  if (!value) return false;
  const timestamp = Date.parse(value);
  return Number.isFinite(timestamp) && lastModified.getTime() <= timestamp + 999;
}

async function signObjectURL({ bucketName, objectName, method, ttlSec }) {
  const request = {
    bucket_name: bucketName,
    object_name: objectName,
    method,
    expires_at: new Date(Date.now() + ttlSec * 1000).toISOString(),
  };
  const response = await fetch(`${REPLIT_SIDECAR_ENDPOINT}/object-storage/signed-object-url`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(request),
  });
  if (!response.ok) {
    throw new Error(`Failed to sign object URL, errorcode: ${response.status}`);
  }
  const { signed_url: signedURL } = await response.json();
  return signedURL;
}
