import rateLimit, { ipKeyGenerator } from 'express-rate-limit';
import { query } from '../db.js';

const RATE_LIMIT_MESSAGE = 'Too many requests. Please try again later.';
const RATE_LIMIT_STORE_ERROR_CODE = 'RATE_LIMIT_STORE_UNAVAILABLE';

/**
 * PostgreSQL-backed store for express-rate-limit.
 *
 * The store deliberately uses one namespace per limiter. That keeps the
 * public endpoint quotas independent from the broad API quota (and from
 * authentication quotas), while the rows themselves remain shared by every
 * application instance connected to the database.
 */
export class PostgresRateLimitStore {
  constructor(namespace) {
    this.namespace = namespace;
    // express-rate-limit uses this prefix when checking that multiple
    // limiters do not count the same request twice. Each limiter gets a
    // distinct prefix even though all stores use the same table.
    this.prefix = `${namespace}:`;
    this.localKeys = false;
    this.windowMs = 60 * 1000;
  }

  init(options) {
    this.windowMs = options.windowMs;
    if (this.cleanupTimer) clearInterval(this.cleanupTimer);

    // Expired rows are harmless for correctness (increment replaces them),
    // but periodic cleanup prevents a scan of unique client IPs from growing
    // the shared table forever.
    this.cleanupTimer = setInterval(() => {
      query(
        `DELETE FROM rate_limit_counters
         WHERE namespace = $1 AND reset_at <= NOW()`,
        [this.namespace],
      ).catch((error) => {
        console.error(`[RateLimit] Cleanup failed for ${this.namespace}:`, error.message);
      });
    }, Math.max(this.windowMs, 60 * 1000));
    this.cleanupTimer.unref?.();
  }

  async increment(key) {
    try {
      const result = await query(
        `INSERT INTO rate_limit_counters (namespace, key, total_hits, reset_at)
         VALUES ($1, $2, 1, clock_timestamp() + ($3::bigint * INTERVAL '1 millisecond'))
         ON CONFLICT (namespace, key) DO UPDATE
         SET (total_hits, reset_at) = (
           SELECT
             CASE
               WHEN rate_limit_counters.reset_at <= observed.at THEN 1
               ELSE rate_limit_counters.total_hits + 1
             END,
             CASE
               WHEN rate_limit_counters.reset_at <= observed.at
                 THEN observed.at + ($3::bigint * INTERVAL '1 millisecond')
               ELSE rate_limit_counters.reset_at
             END
           FROM (SELECT clock_timestamp() AS at) AS observed
         )
         RETURNING total_hits, reset_at`,
        [this.namespace, key, this.windowMs],
      );
      const row = result.rows[0];
      if (!row) throw new Error('Rate-limit counter was not returned by the database.');
      return {
        totalHits: Number(row.total_hits),
        resetTime: new Date(row.reset_at),
      };
    } catch (error) {
      throw this.storeError(error);
    }
  }

  async get(key) {
    try {
      const result = await query(
        `SELECT total_hits, reset_at
         FROM rate_limit_counters
         WHERE namespace = $1 AND key = $2 AND reset_at > NOW()`,
        [this.namespace, key],
      );
      const row = result.rows[0];
      if (!row) return undefined;
      return {
        totalHits: Number(row.total_hits),
        resetTime: new Date(row.reset_at),
      };
    } catch (error) {
      throw this.storeError(error);
    }
  }

  async decrement(key) {
    try {
      await query(
        `UPDATE rate_limit_counters
         SET total_hits = GREATEST(total_hits - 1, 0)
         WHERE namespace = $1 AND key = $2 AND reset_at > NOW()`,
        [this.namespace, key],
      );
    } catch (error) {
      throw this.storeError(error);
    }
  }

  async resetKey(key) {
    try {
      await query(
        `DELETE FROM rate_limit_counters WHERE namespace = $1 AND key = $2`,
        [this.namespace, key],
      );
    } catch (error) {
      throw this.storeError(error);
    }
  }

  async resetAll() {
    try {
      await query(
        `DELETE FROM rate_limit_counters WHERE namespace = $1`,
        [this.namespace],
      );
    } catch (error) {
      throw this.storeError(error);
    }
  }

  shutdown() {
    if (this.cleanupTimer) clearInterval(this.cleanupTimer);
  }

  storeError(error) {
    const wrapped = new Error('The shared rate-limit store is unavailable.');
    wrapped.code = RATE_LIMIT_STORE_ERROR_CODE;
    wrapped.cause = error;
    return wrapped;
  }
}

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

export function createRateLimitHandler(message = RATE_LIMIT_MESSAGE) {
  return (req, res) => {
    const resetTime = req.rateLimit?.resetTime;
    const retryAfter = resetTime
      ? Math.max(1, Math.ceil((resetTime.getTime() - Date.now()) / 1000))
      : undefined;
    if (retryAfter) res.set('Retry-After', String(retryAfter));
    return res.status(429).json({
      error: message,
      ...(retryAfter ? { retryAfter } : {}),
    });
  };
}

export function createDistributedRateLimiter({
  namespace,
  windowMs,
  limit,
  match = () => true,
  keyGenerator = (req) => ipKeyGenerator(req.ip),
  handler = rateLimitHandler,
}) {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    keyGenerator,
    skip: (req) => !match(req),
    handler,
    store: new PostgresRateLimitStore(namespace),
    // A failed shared-store operation must fail closed. The default is
    // false, but keeping it explicit protects this invariant during future
    // option changes.
    passOnStoreError: false,
  });
}

function createIpLimiter({ namespace, windowMs, limit, match }) {
  return createDistributedRateLimiter({ namespace, windowMs, limit, match });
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
    namespace: 'api-general',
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
    namespace: 'public-inquiries',
    windowMs: 15 * 60 * 1000,
    limit: 12,
    match: (req) => isPost('/inquiries')(req) || isPost('/furniture/requests')(req),
  }));
  app.use('/api', createIpLimiter({
    namespace: 'public-orders',
    windowMs: 15 * 60 * 1000,
    limit: 10,
    match: isPost('/orders'),
  }));
  app.use('/api', createIpLimiter({
    namespace: 'public-chat-start',
    windowMs: 60 * 60 * 1000,
    limit: 8,
    match: isPost('/chat/start'),
  }));
  app.use('/api', createIpLimiter({
    namespace: 'public-chat-messages',
    windowMs: 15 * 60 * 1000,
    limit: 30,
    match: isPost('/chat/message'),
  }));
  app.use('/api', createIpLimiter({
    namespace: 'public-content',
    windowMs: 60 * 60 * 1000,
    limit: 6,
    match: (req) => req.method === 'POST'
      && (req.path === '/blog/posts' || req.path === '/blog/reviews'),
  }));
  app.use('/api', createIpLimiter({
    namespace: 'public-review-uploads',
    windowMs: 60 * 60 * 1000,
    limit: 10,
    match: isPost('/blog/reviews/upload-photo'),
  }));
  app.use('/api', createIpLimiter({
    namespace: 'public-pageviews',
    windowMs: 15 * 60 * 1000,
    limit: 120,
    match: isPost('/track/pageview'),
  }));

  // Uploading is resource-intensive even for authenticated staff. Cover every
  // multipart endpoint, not just the blog uploader, while leaving normal CRUD
  // requests on the more generous API-wide limit.
  app.use('/api', createIpLimiter({
    namespace: 'admin-uploads',
    windowMs: 60 * 60 * 1000,
    limit: 60,
    match: isUpload,
  }));
}