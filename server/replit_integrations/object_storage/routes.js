import { ObjectStorageService, ObjectNotFoundError } from "./objectStorage.js";

/**
 * Registers the /public-objects/* route which serves files previously
 * uploaded via ObjectStorageService#uploadPublicBuffer. This replaces the
 * old express.static("public/images") mount for admin-uploaded files, so
 * uploads survive redeploys (they live in the persistent Object Storage
 * bucket, not the container's ephemeral disk).
 */
export function registerObjectStorageRoutes(app) {
  const objectStorageService = new ObjectStorageService();

  app.get("/public-objects/:filePath(*)", async (req, res) => {
    const filePath = req.params.filePath;
    const safeParts = String(filePath || "").split("/");
    if (
      !filePath
      || filePath.length > 1024
      || !/^[a-zA-Z0-9._/-]+$/.test(filePath)
      || safeParts.some((part) => !part || part === "." || part === "..")
    ) {
      return res.status(400).json({ error: "Invalid file path" });
    }
    try {
      const file = await objectStorageService.searchPublicObject(filePath);
      if (!file) {
        return res.status(404).json({ error: "File not found" });
      }
      await objectStorageService.downloadObject(file, res);
    } catch (error) {
      if (error instanceof ObjectNotFoundError) {
        return res.status(404).json({ error: "File not found" });
      }
      console.error("[ObjectStorage] Error serving public object:", error);
      res.status(500).json({ error: "Failed to serve file" });
    }
  });
}
