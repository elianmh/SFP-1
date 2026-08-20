---
name: Object Storage preview proxy
description: Ensures development previews can render files served from persistent Object Storage.
---

When a browser-facing upload is stored under `/public-objects`, configure Vite to proxy that path to the API server alongside `/api`.

**Why:** Object Storage files are served by the API server, not by Vite's static-file middleware. Without this proxy, Vite can return the app's HTML with a successful status instead of the requested image, producing broken gallery images only in development previews.

**How to apply:** Add or preserve the `/public-objects` development proxy whenever a feature renders persisted upload URLs. Verify the response content type is the expected media type through the preview server, not just the API port.