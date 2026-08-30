import rateLimit, { ipKeyGenerator } from 'express-rate-limit';

const RATE_LIMIT_MESSAGE = 'Too many requests. Please try again later.';

function rateLimitHandler(req, res) {
  const resetTime = req.rateLimit?.resetTime;
  const retryAfter = resetTime
    ? Math.max(1, Math.ceil((resetTime.getTime() - Date.now()) / 1000))
    : undefined;

  // express-rate-limit supplies the standardized RateLimit header. Set
  // Retry-After explicitly as well so browsers and API clients can reliably
  // back off, including when the backing store cannot provide a reset time.
  if (retryAfter) res.set('Retry-After', String(retryAfter));
  return res.status(429).json({
    error: RATE_LIMIT_MESSAGE,
    ...(retryAfter ? { retryAfter } : {}),
  });
}

function createIpLimiter({ windowMs, limit, match }) {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    keyGenerator: (req) => ipKeyGenerator(req.ip),
    skip: (req) => !match(req),
    handler: rateLimitHandler,
  });
}

const isPost = (path) => (req) => req.method === 'POST' && req.path === path;
const isUpload = (req) => req.method === 'POST' && (
  req.path === '/admin/media/upload'
  || /^\/admin\/products\/[^/]+\/images$/.test(req.path)
  || /^\/admin\/clients\/[^/]+\/documents$/.test(req.path)
  || req.path === '/admin/settings/upload-image'
  || req.path === '/admin/settings/upload-video'
  || req.path === '/blog/admin/upload-image'
  || req.path === '/catalog/admin/upload'
  || req.path === '/catalog/admin/pergolas/upload'
  || req.path === '/portfolio/admin/upload'
);
const isAnyUpload = (req) => isUpload(req) || isPost('/blog/reviews/upload-photo')(req);

function uploadIngressGuard() {
  let activeUploads = 0;
  const maxConcurrentUploads = 4;
  return (req, res, next) => {
    if (!isAnyUpload(req)) return next();
    const rawContentLength = req.headers['content-length'];
    const contentLength = Number(rawContentLength);
    if (
      req.headers['transfer-encoding']
      || rawContentLength === undefined
      || !Number.isSafeInteger(contentLength)
      || contentLength < 1
    ) {
      return res.status(411).json({ error: 'A valid Content-Length header is required for uploads.' });
    }
    const maxBytes = req.path === '/admin/settings/upload-video'
      ? 105 * 1024 * 1024
      : req.path === '/admin/media/upload'
        ? 65 * 1024 * 1024
        : 20 * 1024 * 1024;
    if (Number.isFinite(contentLength) && contentLength > maxBytes) {
      return res.status(413).json({ error: 'Upload is larger than the allowed request size.' });
    }
    if (activeUploads >= maxConcurrentUploads) {
      res.set('Retry-After', '5');
      return res.status(503).json({ error: 'Upload service is busy. Please try again shortly.' });
    }
    activeUploads++;
    let released = false;
    const release = () => {
      if (released) return;
      released = true;
      activeUploads = Math.max(0, activeUploads - 1);
    };
    res.once('finish', release);
    res.once('close', release);
    next();
  };
}

/**
 * Configure request throttling before API body parsers and route handlers.
 *
 * Replit places the application behind one reverse proxy. Trusting exactly
 * that one hop makes req.ip use the platform-provided client address while
 * avoiding `trust proxy: true`, which would trust arbitrary forwarded headers.
 */
export function configureRequestSecurity(app) {
  app.set('trust proxy', 1);

  // Broad protection for API reads and writes. Static pages, images, and
  // object-storage files are deliberately outside this mount.
  app.use('/api', createIpLimiter({
    windowMs: 15 * 60 * 1000,
    limit: 600,
    match: () => true,
  }));
  // Reject oversized or excessive concurrent multipart bodies before Multer
  // allocates their buffers.
  app.use('/api', uploadIngressGuard());

  // Public writes have smaller, independent quotas. Admin-only mutations are
  // intentionally not matched here, so normal back-office work is governed
  // only by the generous API-wide limit.
  app.use('/api', createIpLimiter({
    windowMs: 15 * 60 * 1000,
    limit: 12,
    match: isPost('/inquiries'),
  }));
  app.use('/api', createIpLimiter({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    match: isPost('/orders'),
  }));
  app.use('/api', createIpLimiter({
    windowMs: 60 * 60 * 1000,
    limit: 8,
    match: isPost('/chat/start'),
  }));
  app.use('/api', createIpLimiter({
    windowMs: 15 * 60 * 1000,
    limit: 30,
    match: isPost('/chat/message'),
  }));
  app.use('/api', createIpLimiter({
    windowMs: 60 * 60 * 1000,
    limit: 6,
    match: (req) => req.method === 'POST'
      && (req.path === '/blog/posts' || req.path === '/blog/reviews'),
  }));
  app.use('/api', createIpLimiter({
    windowMs: 60 * 60 * 1000,
    limit: 10,
    match: isPost('/blog/reviews/upload-photo'),
  }));
  app.use('/api', createIpLimiter({
    windowMs: 15 * 60 * 1000,
    limit: 120,
    match: isPost('/track/pageview'),
  }));

  // Uploading is resource-intensive even for authenticated staff. Cover every
  // multipart endpoint, not just the blog uploader, while leaving normal CRUD
  // requests on the more generous API-wide limit.
  app.use('/api', createIpLimiter({
    windowMs: 60 * 60 * 1000,
    limit: 60,
    match: isUpload,
  }));
}