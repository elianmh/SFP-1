// Server-renders the Spanish body copy for `?lang=es` requests on the
// mostly-static bilingual pages (home, packages, store shell, blog shell,
// privacy, terms). These pages ship one English-literal body in source,
// with `data-i18n` / `data-i18n-opt` attributes that `applyTranslations()`
// (src/i18n.js) swaps client-side after hydration. Search engines and
// non-rendering AI crawlers only ever see the initial HTML, so a Spanish
// URL that still ships English (or mixed) body text breaks the promise
// made by the hreflang/`?lang=es` targeting. This module re-implements the
// same swap server-side, reusing the exact same translation strings, so
// the Spanish response contains real Spanish text from the first byte.
import { translations } from '../../src/i18n.js';

function escAttr(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// Finds the index of the `</tagName>` that closes the element whose opening
// tag ends at `fromIdx`, correctly skipping over any nested elements of the
// same tag name (e.g. a <div data-i18n="..."> that itself contains other
// <div>s would otherwise close on the first, innermost </div>).
function findMatchingClose(html, tagName, fromIdx) {
  const openRe = new RegExp(`<${tagName}\\b`, 'gi');
  const closeRe = new RegExp(`</${tagName}\\s*>`, 'gi');
  let depth = 1;
  let idx = fromIdx;
  while (depth > 0) {
    openRe.lastIndex = idx;
    closeRe.lastIndex = idx;
    const openMatch = openRe.exec(html);
    const closeMatch = closeRe.exec(html);
    if (!closeMatch) return -1;
    if (openMatch && openMatch.index < closeMatch.index) {
      depth++;
      idx = openMatch.index + openMatch[0].length;
    } else {
      depth--;
      if (depth === 0) return closeMatch.index;
      idx = closeMatch.index + closeMatch[0].length;
    }
  }
  return -1;
}

// Appends `?lang=es` to a same-site path (preserving any existing query
// string and hash target) so following an internal link from a Spanish page
// stays on the Spanish variant instead of bouncing back to the bare English
// URL. Leaves external, mailto:, tel:, javascript:, and hash-only links
// untouched.
function addLangParam(href) {
  if (!href || href.startsWith('#')) return href;
  if (/^(mailto:|tel:|javascript:)/i.test(href)) return href;
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(href) && !/^https?:\/\/(www\.)?southfloridapatio\.com/i.test(href)) return href;
  const [beforeHash, hash] = href.split('#');
  const [pathname, query] = beforeHash.split('?');
  const params = new URLSearchParams(query || '');
  params.set('lang', 'es');
  return `${pathname}?${params.toString()}${hash ? `#${hash}` : ''}`;
}

function rewriteAnchorsInSegment(segment) {
  return segment.replace(/<a\b([^>]*?)\shref="([^"]*)"([^>]*)>/gi, (full, pre, href, post) => {
    if (/data-no-lang-sync/.test(pre + post)) return full;
    const rewritten = addLangParam(href);
    if (rewritten === href) return full;
    return `<a${pre} href="${rewritten}"${post}>`;
  });
}

// Rewrites every internal `<a href="...">` in the rendered body to carry
// `?lang=es`, so crawlers following links from a server-rendered Spanish
// page (index, packages, store, blog, faq, privacy, terms, financing) land
// on the matching Spanish variant of the target page instead of its default
// English URL.
//
// Splits on <script>/<style> blocks first and only rewrites the markup
// segments in between — a naive whole-document regex would also match
// `href="..."` substrings that appear inside inline JS string templates
// (e.g. client-side link-building code), corrupting that JS rather than
// leaving it for the browser's own lang-aware helpers to handle.
function rewriteInternalLinks(html) {
  const parts = html.split(/(<script\b[^>]*>[\s\S]*?<\/script>|<style\b[^>]*>[\s\S]*?<\/style>)/gi);
  return parts
    .map((part) => (/^<(script|style)\b/i.test(part) ? part : rewriteAnchorsInSegment(part)))
    .join('');
}

export function renderBodyI18n(html, lang) {
  if (lang !== 'es') return html;
  const dict = translations.es || {};
  let result = html;

  // <input>/<textarea data-i18n="key"> → applyTranslations() sets .placeholder
  // for these, not innerHTML, so mirror that here.
  result = result.replace(/<(input|textarea)\b([^>]*)>/gi, (full, tag, attrs) => {
    const keyMatch = attrs.match(/data-i18n="([^"]+)"/);
    if (!keyMatch) return full;
    const val = dict[keyMatch[1]];
    if (val == null) return full;
    let newAttrs = /placeholder="[^"]*"/.test(attrs)
      ? attrs.replace(/placeholder="[^"]*"/, `placeholder="${escAttr(val)}"`)
      : `${attrs} placeholder="${escAttr(val)}"`;
    return `<${tag}${newAttrs}>`;
  });

  // <option data-i18n-opt="key">Label</option> → textContent swap.
  result = result.replace(
    /<option\b([^>]*)data-i18n-opt="([^"]+)"([^>]*)>([^<]*)<\/option>/gi,
    (full, pre, key, post, _oldText) => {
      const val = dict[key];
      if (val == null) return full;
      return `<option${pre}data-i18n-opt="${key}"${post}>${escAttr(val).replace(/&quot;/g, '"')}</option>`;
    }
  );

  // Generic <tag data-i18n="key">...</tag> → innerHTML swap (matches
  // applyTranslations()'s `el.innerHTML = val` for non-input/textarea
  // elements). Walk left-to-right so replacements don't disturb indices of
  // not-yet-processed matches.
  const openRe = /<([a-zA-Z][a-zA-Z0-9]*)\b([^>]*?)\sdata-i18n="([^"]+)"([^>]*?)>/g;
  let out = '';
  let cursor = 0;
  let match;
  while ((match = openRe.exec(result)) !== null) {
    const tag = match[1].toLowerCase();
    const key = match[3];
    const tagStart = match.index;
    const openEnd = tagStart + match[0].length;

    if (tag === 'input' || tag === 'textarea' || tag === 'option') {
      // Already handled above (or void element) — leave untouched.
      openRe.lastIndex = openEnd;
      continue;
    }

    const val = dict[key];
    const closeIdx = val != null ? findMatchingClose(result, tag, openEnd) : -1;
    if (closeIdx === -1) {
      openRe.lastIndex = openEnd;
      continue;
    }

    out += result.slice(cursor, openEnd);
    out += val;
    const closeTagMatch = /^<\/[a-zA-Z0-9]+\s*>/.exec(result.slice(closeIdx));
    const closeTagLen = closeTagMatch ? closeTagMatch[0].length : 0;
    out += result.slice(closeIdx, closeIdx + closeTagLen);
    cursor = closeIdx + closeTagLen;
    openRe.lastIndex = cursor;
  }
  out += result.slice(cursor);

  return rewriteInternalLinks(out);
}
