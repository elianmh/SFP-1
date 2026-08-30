#!/usr/bin/env node
// Idempotently creates WebP derivatives for existing Object Storage originals.
// It never removes the original object. Use --dry-run to report candidates.
import pool, { getClient, query } from '../server/db.js';
import { objectStorageService, saveUploadedImage } from '../server/lib/objectStorageUpload.js';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

export async function optimizeExistingImages({ dryRun = false } = {}) {
const optimized = new Map();
let changed = 0;
let skipped = 0;
let candidates = 0;
let lockClient = null;

function isCandidate(value) {
  return typeof value === 'string'
    && value.startsWith('/public-objects/')
    && !/-w\d+\.webp(?:$|[?#])/.test(value);
}

function locationFor(url) {
  const relative = url.slice('/public-objects/'.length).split('/');
  if (relative.length < 2 || relative.some((part) => !part || part === '.' || part === '..')) {
    throw new Error('Invalid public object URL');
  }
  const basename = relative.at(-1).replace(/\.[^.]+$/, '').replace(/[^a-z0-9_-]/gi, '-').slice(0, 48);
  return { subfolder: relative.slice(0, -1).join('/'), prefix: `migration-${basename || 'image'}` };
}

async function convert(url) {
  if (!isCandidate(url)) return url;
  if (optimized.has(url)) return optimized.get(url);
  try {
    const { subfolder, prefix } = locationFor(url);
    const buffer = await objectStorageService.downloadPublicBuffer(url);
    if (dryRun) {
      console.log(`[dry-run] would optimize ${url}`);
      candidates++;
      optimized.set(url, url);
      return url;
    }
    const result = await saveUploadedImage({ buffer }, subfolder, prefix);
    optimized.set(url, result);
    return result;
  } catch (error) {
    // Invalid bytes and animated GIFs remain referenced rather than being
    // flattened or lost. Continue so one historic object does not block all.
    console.warn(`[skip] ${url}: ${error.message}`);
    skipped++;
    optimized.set(url, url);
    return url;
  }
}

async function updateScalar(table, column) {
  const rows = (await query(`SELECT id, ${column} AS image FROM ${table}`)).rows;
  for (const row of rows) {
    if (!isCandidate(row.image)) continue;
    const result = await convert(row.image);
    const path = typeof result === 'string' ? result : result.path;
    if (path === row.image) continue;
    if (dryRun) continue;
    const timestamp = table === 'pergola_catalog_images' ? '' : ', updated_at = NOW()';
    const updated = await query(
      `UPDATE ${table} SET ${column} = $1${timestamp}
       WHERE id = $2 AND ${column} IS NOT DISTINCT FROM $3
       RETURNING id`,
      [path, row.id, row.image]
    );
    if (updated.rowCount) changed++;
    else console.warn(`[conflict] ${table}.${column} changed during optimization; left the newer value untouched.`);
  }
}

async function updateJsonArray(table, column) {
  const rows = (await query(`SELECT id, ${column} AS images FROM ${table}`)).rows;
  for (const row of rows) {
    if (!Array.isArray(row.images)) continue;
    const next = [];
    let dirty = false;
    for (const image of row.images) {
      const result = await convert(image);
      const path = typeof result === 'string' ? result : result.path;
      dirty ||= path !== image;
      next.push(path);
    }
    if (!dirty) continue;
    if (dryRun) continue;
    const updated = await query(
      `UPDATE ${table}
       SET ${column} = $1::jsonb${table === 'products' ? ', updated_at = NOW()' : ''}
       WHERE id = $2 AND ${column} = $3::jsonb
       RETURNING id`,
      [JSON.stringify(next), row.id, JSON.stringify(row.images)]
    );
    if (updated.rowCount) changed++;
    else console.warn(`[conflict] ${table}.${column} changed during optimization; left the newer value untouched.`);
  }
}

async function updateMedia() {
  const rows = (await query('SELECT id, path FROM media_library')).rows;
  for (const row of rows) {
    const result = await convert(row.path);
    if (typeof result === 'string' || result.path === row.path) continue;
    if (dryRun) continue;
    const updated = await query(
      `UPDATE media_library SET path = $1, mime_type = $2, file_size = $3
       WHERE id = $4 AND path = $5 RETURNING id`,
      [result.path, result.mimeType, result.fileSize, row.id, row.path]
    );
    if (updated.rowCount) changed++;
    else console.warn('[conflict] media_library.path changed during optimization; left the newer value untouched.');
  }
}

async function replaceSettings() {
  const rows = (await query('SELECT key, value FROM site_settings')).rows;
  async function visit(value) {
    if (typeof value === 'string') {
      const result = await convert(value);
      return typeof result === 'string' ? result : result.path;
    }
    if (Array.isArray(value)) return Promise.all(value.map(visit));
    if (value && typeof value === 'object') {
      const next = {};
      for (const [key, child] of Object.entries(value)) next[key] = await visit(child);
      return next;
    }
    return value;
  }
  for (const row of rows) {
    const next = await visit(row.value);
    if (JSON.stringify(next) === JSON.stringify(row.value)) continue;
    if (dryRun) continue;
    const updated = await query(
      `UPDATE site_settings SET value = $1::jsonb, updated_at = NOW()
       WHERE key = $2 AND value = $3::jsonb RETURNING key`,
      [JSON.stringify(next), row.key, JSON.stringify(row.value)]
    );
    if (updated.rowCount) changed++;
    else console.warn(`[conflict] site_settings.${row.key} changed during optimization; left the newer value untouched.`);
  }
}

  try {
    if (!dryRun) {
      // A session advisory lock allows only one deployment replica to run the
      // migration. Other replicas keep serving traffic and skip the duplicate
      // CPU/storage work.
      lockClient = await getClient();
      const lock = await lockClient.query(
        'SELECT pg_try_advisory_lock($1) AS acquired',
        [58190427]
      );
      if (!lock.rows[0]?.acquired) {
        console.log('[Images] Optimization already running on another instance; skipping.');
        return { changed: 0, candidates: 0, skipped: 0, locked: true };
      }
    }

    await updateScalar('portfolio_projects', 'image');
    await updateScalar('catalog_materials', 'image');
    await updateScalar('pergola_catalog_pages', 'image');
    await updateScalar('pergola_catalog_images', 'image');
    await updateScalar('blog_posts', 'cover_image');
    await updateJsonArray('products', 'images');
    await updateJsonArray('site_reviews', 'photos');
    await updateMedia();
    await replaceSettings();
    console.log(dryRun
      ? `Found ${candidates} unique images eligible for optimization; skipped ${skipped} unsafe/unreadable objects.`
      : `Updated ${changed} database references; skipped ${skipped} unsafe/unreadable objects.`);
    return { changed, candidates, skipped };
  } finally {
    if (lockClient) {
      await lockClient.query('SELECT pg_advisory_unlock($1)', [58190427]).catch(() => {});
      lockClient.release();
    }
  }
}

const isDirectRun = process.argv[1]
  && resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectRun) {
  try {
    await optimizeExistingImages({ dryRun: process.argv.includes('--dry-run') });
  } finally {
    await pool.end();
  }
}