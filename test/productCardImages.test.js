import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { initProductCardImages } from '../src/productCardImages.js';

function fixture(images = []) {
  const handlers = {};
  initProductCardImages({
    addEventListener(type, listener, capture) {
      assert.equal(capture, true);
      handlers[type] = listener;
    },
    querySelectorAll() { return images; },
  });
  return handlers;
}
function photo(complete, naturalWidth) {
  return { complete, naturalWidth, dataset: {}, matches: selector => selector === '.product-img-2' };
}
test('hover keeps the first photo visible for single-photo and loading cards', () => {
  const html = readFileSync(new URL('../store.html', import.meta.url), 'utf8');
  assert.doesNotMatch(html, /\.product-card:hover\s+\.product-img-1\s*\{\s*opacity:\s*0/);
  assert.match(html, /\.product-card:hover\s+\.product-img-2\[data-ready="true"\]\s*\{\s*opacity:\s*1/);
  const pending = photo(false, 0);
  fixture([pending]);
  assert.equal(pending.dataset.ready, undefined);
});
test('loaded second photos are shown, including cached and newly rendered cards', () => {
  const cached = photo(true, 800);
  const handlers = fixture([cached]);
  assert.equal(cached.dataset.ready, 'true');
  const dynamic = photo(true, 400);
  handlers.load({ target: dynamic });
  assert.equal(dynamic.dataset.ready, 'true');
});
test('missing or failed second photos retain the original photo', () => {
  const broken = photo(true, 0);
  const handlers = fixture([broken]);
  assert.equal(broken.dataset.ready, undefined);
  broken.dataset.ready = 'true';
  handlers.error({ target: broken });
  assert.equal(broken.dataset.ready, undefined);
});
