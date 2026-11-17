// Only reveal a hover photo after it has loaded successfully. Delegated
// listeners also cover cards recreated by filtering or language changes.
export function initProductCardImages(root = document) {
  const update = (image) => {
    if (!image?.matches?.('.product-img-2')) return;
    if (image.complete && image.naturalWidth > 0) image.dataset.ready = 'true';
    else delete image.dataset.ready;
  };
  root.addEventListener('load', event => update(event.target), true);
  root.addEventListener('error', event => {
    if (event.target?.matches?.('.product-img-2')) delete event.target.dataset.ready;
  }, true);
  root.querySelectorAll('.product-img-2').forEach(update);
}
