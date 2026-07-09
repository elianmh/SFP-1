import { Router } from 'express';
import { query } from '../db.js';
import { requireAuth, requireAdmin } from '../middleware/auth.js';
import { createMemoryUploader, saveUploadedFile } from '../lib/objectStorageUpload.js';

const ALLOWED_MIME = {
  'image/jpeg': 'jpg',
  'image/png':  'png',
  'image/webp': 'webp',
  'image/gif':  'gif',
};

const uploadBlogImage   = createMemoryUploader(ALLOWED_MIME, 10);
const uploadReviewPhoto = createMemoryUploader(ALLOWED_MIME, 10);

const router = Router();

function normalizeImageUrl(url) {
  if (!url || typeof url !== 'string') return url;
  const trimmed = url.trim();
  if (!trimmed) return trimmed;

  // Google Drive share links don't work directly as <img src>.
  // Convert common Drive URL formats into a direct-image URL.
  const driveFileMatch = trimmed.match(/drive\.google\.com\/file\/d\/([^/]+)/)
    || trimmed.match(/drive\.google\.com\/open\?id=([^&]+)/)
    || trimmed.match(/drive\.google\.com\/uc\?(?:export=[^&]+&)?id=([^&]+)/);
  if (driveFileMatch) {
    const fileId = driveFileMatch[1];
    return `https://lh3.googleusercontent.com/d/${fileId}`;
  }

  return trimmed;
}

function makeSlug(title) {
  return title.toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 80)
    + '-' + Date.now().toString(36);
}

// ── Public: get published posts ───────────────────────────
router.get('/posts', async (req, res) => {
  try {
    const lang = req.query.lang === 'es' ? 'es' : 'en';
    const result = await query(`
      SELECT id, title, slug, excerpt, author_name, type, cover_image, language, published_at, created_at
      FROM blog_posts
      WHERE status = 'published' AND language = $1
      ORDER BY published_at DESC NULLS LAST, created_at DESC
      LIMIT 50
    `, [lang]);
    res.json({ posts: result.rows });
  } catch (err) {
    console.error('[Blog] get posts error:', err.message);
    res.status(500).json({ error: 'Could not load posts.' });
  }
});

// ── Public: get single post ───────────────────────────────
router.get('/posts/:slug', async (req, res) => {
  try {
    const { slug } = req.params;
    const result = await query(
      `SELECT * FROM blog_posts WHERE slug = $1 AND status = 'published'`,
      [slug]
    );
    if (!result.rows.length) return res.status(404).json({ error: 'Post not found.' });

    const reviews = await query(
      `SELECT id, name, rating, content, created_at, photos
       FROM site_reviews WHERE post_id = $1 AND status = 'approved'
       ORDER BY created_at DESC`,
      [result.rows[0].id]
    );

    res.json({ post: result.rows[0], reviews: reviews.rows });
  } catch (err) {
    console.error('[Blog] get post error:', err.message);
    res.status(500).json({ error: 'Could not load post.' });
  }
});

// ── Public: submit a client blog post ────────────────────
router.post('/posts', async (req, res) => {
  try {
    const { title, content, excerpt, author_name, author_email, language } = req.body;
    if (!title?.trim() || !content?.trim() || !author_name?.trim()) {
      return res.status(400).json({ error: 'Title, content, and your name are required.' });
    }
    if (!author_email?.trim()) {
      return res.status(400).json({ error: 'Email is required to submit a post.' });
    }
    const lang = language === 'es' ? 'es' : 'en';

    const slug = makeSlug(title.trim());
    await query(
      `INSERT INTO blog_posts (title, slug, content, excerpt, author_name, author_email, type, status, language)
       VALUES ($1, $2, $3, $4, $5, $6, 'client', 'draft', $7)`,
      [title.trim(), slug, content.trim(), excerpt?.trim() || null,
       author_name.trim(), author_email.trim(), lang]
    );

    res.json({ ok: true, message: 'Your post has been submitted for review. Thank you!' });
  } catch (err) {
    console.error('[Blog] submit post error:', err.message);
    res.status(500).json({ error: 'Could not submit post.' });
  }
});

// ── Public: get approved reviews ─────────────────────────
// Note: reviews are testimonials, not translatable content — they are shown
// regardless of the site's active language (an EN review still shows on the
// Spanish site and vice versa).
router.get('/reviews', async (req, res) => {
  try {
    const result = await query(`
      SELECT id, name, rating, content, created_at, post_id, language, photos
      FROM site_reviews WHERE status = 'approved'
      ORDER BY created_at DESC LIMIT 30
    `);
    res.json({ reviews: result.rows });
  } catch (err) {
    console.error('[Blog] get reviews error:', err.message);
    res.status(500).json({ error: 'Could not load reviews.' });
  }
});

// ── Public: aggregate review stats (for schema.org aggregateRating) ──
// Returns real counts/averages only — never fabricated numbers. Consumed
// client-side by index.html to inject an accurate aggregateRating into the
// GeneralContractor JSON-LD block, so the structured data stays in sync
// with actual approved reviews without needing manual edits.
router.get('/reviews/stats', async (req, res) => {
  try {
    const result = await query(`
      SELECT COUNT(*)::int AS count, ROUND(AVG(rating)::numeric, 1) AS average
      FROM site_reviews WHERE status = 'approved'
    `);
    const { count, average } = result.rows[0];
    res.json({ count, average: average ? Number(average) : null });
  } catch (err) {
    console.error('[Blog] get review stats error:', err.message);
    res.status(500).json({ error: 'Could not load review stats.' });
  }
});

// ── Public: upload a photo for a review (before/with submission) ──
router.post('/reviews/upload-photo', (req, res) => {
  uploadReviewPhoto.single('photo')(req, res, async (err) => {
    if (err) return res.status(400).json({ error: err.message || 'Upload failed.' });
    if (!req.file) return res.status(400).json({ error: 'No photo uploaded.' });
    try {
      const path = await saveUploadedFile(req.file, 'reviews', 'review', ALLOWED_MIME);
      res.json({ ok: true, path });
    } catch (e) {
      console.error('[Blog] review photo upload error:', e.message);
      res.status(500).json({ error: 'Could not save uploaded photo.' });
    }
  });
});

// ── Public: submit a review ───────────────────────────────
router.post('/reviews', async (req, res) => {
  try {
    const { name, email, rating, content, post_id, language, photos } = req.body;
    if (!name?.trim() || !content?.trim()) {
      return res.status(400).json({ error: 'Name and review content are required.' });
    }
    const r = parseInt(rating) || 5;
    if (r < 1 || r > 5) return res.status(400).json({ error: 'Rating must be between 1 and 5.' });
    const lang = language === 'es' ? 'es' : 'en';

    let photoList = [];
    if (Array.isArray(photos)) {
      photoList = photos
        .filter(p => typeof p === 'string' && p.startsWith('/public-objects/reviews/'))
        .slice(0, 3);
    }

    await query(
      `INSERT INTO site_reviews (name, email, rating, content, post_id, status, language, photos)
       VALUES ($1, $2, $3, $4, $5, 'pending', $6, $7::jsonb)`,
      [name.trim(), email?.trim() || null, r, content.trim(), post_id || null, lang, JSON.stringify(photoList)]
    );

    res.json({ ok: true, message: 'Thank you for your review! It will appear after moderation.' });
  } catch (err) {
    console.error('[Blog] submit review error:', err.message);
    res.status(500).json({ error: 'Could not submit review.' });
  }
});

// ═══════════════════════════════════════════════════════════
// ADMIN ENDPOINTS
// ═══════════════════════════════════════════════════════════

// ── Admin: list all posts ─────────────────────────────────
router.get('/admin/posts', requireAuth, requireAdmin, async (_req, res) => {
  try {
    const result = await query(`
      SELECT id, title, slug, excerpt, author_name, author_email, type, status,
             cover_image, language, created_at, published_at
      FROM blog_posts ORDER BY created_at DESC LIMIT 200
    `);
    res.json({ posts: result.rows });
  } catch (err) {
    console.error('[Blog] admin posts error:', err.message);
    res.status(500).json({ error: 'Could not load posts.' });
  }
});

// ── Admin: upload a cover image for a post ────────────────
router.post('/admin/upload-image', requireAuth, requireAdmin, (req, res) => {
  uploadBlogImage.single('image')(req, res, async (err) => {
    if (err) return res.status(400).json({ error: err.message || 'Upload failed.' });
    if (!req.file) return res.status(400).json({ error: 'No image uploaded.' });
    try {
      const path = await saveUploadedFile(req.file, 'blog', 'post', ALLOWED_MIME);
      res.json({ ok: true, path });
    } catch (e) {
      console.error('[Blog] cover image upload error:', e.message);
      res.status(500).json({ error: 'Could not save uploaded image.' });
    }
  });
});

// ── Admin: create a post ──────────────────────────────────
router.post('/admin/posts', requireAuth, requireAdmin, async (req, res) => {
  try {
    const { title, content, excerpt, cover_image, status, language } = req.body;
    if (!title?.trim() || !content?.trim()) {
      return res.status(400).json({ error: 'Title and content are required.' });
    }

    const slug = makeSlug(title.trim());
    const postStatus = status === 'published' ? 'published' : 'draft';
    const postLang = language === 'es' ? 'es' : 'en';

    const result = await query(
      `INSERT INTO blog_posts
         (title, slug, content, excerpt, cover_image, author_name, type, status, language, published_at)
       VALUES ($1, $2, $3, $4, $5, 'Admin', 'admin', $6, $7,
               ${postStatus === 'published' ? 'NOW()' : 'NULL'})
       RETURNING id, slug`,
      [title.trim(), slug, content.trim(), excerpt?.trim() || null,
       normalizeImageUrl(cover_image) || null, postStatus, postLang]
    );

    res.json({ ok: true, post: result.rows[0] });
  } catch (err) {
    console.error('[Blog] admin create post error:', err.message);
    res.status(500).json({ error: 'Could not create post.' });
  }
});

// ── Admin: update a post ──────────────────────────────────
router.put('/admin/posts/:id', requireAuth, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { title, content, excerpt, cover_image, status, language } = req.body;

    const allowed = ['draft', 'published', 'hidden'];
    const postStatus = allowed.includes(status) ? status : 'draft';
    const postLang = language === 'en' || language === 'es' ? language : null;

    await query(
      `UPDATE blog_posts
       SET title = COALESCE($1, title),
           content = COALESCE($2, content),
           excerpt = COALESCE($3, excerpt),
           cover_image = COALESCE($4, cover_image),
           status = $5,
           language = COALESCE($6, language),
           published_at = CASE WHEN $5 = 'published' AND published_at IS NULL THEN NOW() ELSE published_at END,
           updated_at = NOW()
       WHERE id = $7`,
      [title?.trim() || null, content?.trim() || null,
       excerpt?.trim() || null, normalizeImageUrl(cover_image),
       postStatus, postLang, id]
    );

    res.json({ ok: true });
  } catch (err) {
    console.error('[Blog] admin update post error:', err.message);
    res.status(500).json({ error: 'Could not update post.' });
  }
});

// ── Admin: delete a post ──────────────────────────────────
router.delete('/admin/posts/:id', requireAuth, requireAdmin, async (req, res) => {
  try {
    await query(`DELETE FROM blog_posts WHERE id = $1`, [req.params.id]);
    res.json({ ok: true });
  } catch (err) {
    console.error('[Blog] admin delete post error:', err.message);
    res.status(500).json({ error: 'Could not delete post.' });
  }
});

// ── Admin: list all site reviews ──────────────────────────
router.get('/admin/reviews', requireAuth, requireAdmin, async (_req, res) => {
  try {
    const result = await query(`
      SELECT r.*, p.title AS post_title
      FROM site_reviews r
      LEFT JOIN blog_posts p ON p.id = r.post_id
      ORDER BY r.created_at DESC LIMIT 200
    `);
    res.json({ reviews: result.rows });
  } catch (err) {
    console.error('[Blog] admin reviews error:', err.message);
    res.status(500).json({ error: 'Could not load reviews.' });
  }
});

// ── Admin: update review status ───────────────────────────
router.patch('/admin/reviews/:id', requireAuth, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;
    if (!['pending', 'approved', 'hidden'].includes(status)) {
      return res.status(400).json({ error: 'Invalid status.' });
    }
    await query(`UPDATE site_reviews SET status = $1 WHERE id = $2`, [status, id]);
    res.json({ ok: true });
  } catch (err) {
    console.error('[Blog] admin review patch error:', err.message);
    res.status(500).json({ error: 'Could not update review.' });
  }
});

// ── Admin: delete a review ────────────────────────────────
router.delete('/admin/reviews/:id', requireAuth, requireAdmin, async (req, res) => {
  try {
    await query(`DELETE FROM site_reviews WHERE id = $1`, [req.params.id]);
    res.json({ ok: true });
  } catch (err) {
    console.error('[Blog] admin delete review error:', err.message);
    res.status(500).json({ error: 'Could not delete review.' });
  }
});

export default router;
