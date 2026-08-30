// Safe in both the browser and Node renderers. Public uploads are written as
// `name-w{width}.webp`; smaller standard-width siblings share the same stem.
const escapeAttribute = (value) => String(value ?? '')
  .replace(/&/g, '&amp;')
  .replace(/"/g, '&quot;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;');

export function optimizedStaticImageUrl(url) {
  const source = String(url ?? '');
  return source.replace(
    /^(\/images\/.+)\.(?:png|jpe?g)([?#].*)?$/i,
    '$1.webp$2',
  );
}

export function optimizedImageSources(url) {
  const source = String(url ?? '');
  // Do not infer variants for legacy files or third-party images. The width
  // encoded in the optimized main URL tells us exactly which smaller siblings
  // the upload pipeline generated, including sources narrower than 1600px.
  const match = source.match(/^(\/public-objects\/.+)-w(\d+)\.webp([?#].*)?$/i);
  if (!match) return null;
  const [, base, widthText, suffix = ''] = match;
  const width = Number(widthText);
  if (!Number.isFinite(width) || width < 1) return null;
  const candidates = [400, 800]
    .filter((candidate) => candidate < width)
    .map((candidate) => `${base}-w${candidate}.webp${suffix} ${candidate}w`);
  candidates.push(`${source} ${width}w`);
  return {
    src: source,
    srcset: candidates.join(', '),
  };
}

export function responsiveImageAttributes(url, {
  sizes,
  loading = 'lazy',
  fetchPriority,
  decoding = 'async',
} = {}) {
  const optimizedUrl = optimizedStaticImageUrl(url);
  const sources = optimizedImageSources(optimizedUrl);
  const src = escapeAttribute(optimizedUrl);
  const srcset = sources ? ` srcset="${escapeAttribute(sources.srcset)}"` : '';
  const sizeAttr = sources && sizes ? ` sizes="${escapeAttribute(sizes)}"` : '';
  const loadingAttr = loading ? ` loading="${loading}"` : '';
  const priorityAttr = fetchPriority ? ` fetchpriority="${fetchPriority}"` : '';
  const decodingAttr = decoding ? ` decoding="${decoding}"` : '';
  return `src="${src}"${srcset}${sizeAttr}${loadingAttr}${priorityAttr}${decodingAttr}`;
}