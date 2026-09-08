const SITE_URL = 'https://southfloridapatio.com';

const MARKDOWN_PAGES = new Map([
  ['/', {
    title: 'South Florida Patio',
    summary: 'South Florida Patio designs and builds custom aluminum and metal pergolas, bioclimatic outdoor kitchens, patio covers, and outdoor living spaces across Florida.',
    sections: [
      ['Core services', [
        'Custom aluminum and metal pergolas',
        'Bioclimatic pergola systems and motorized louvers',
        'Outdoor kitchens, grills, and patio appliances',
        'Outdoor-space design packages and project planning',
      ]],
      ['Contact', [
        'Phone: +1-786-905-3545',
        'Email: clients@southfloridapatio.com',
        'Studio: 10990 NW 138 St Unit 17, Hialeah Gardens, FL 33018',
      ]],
    ],
  }],
  ['/about.html', {
    title: 'About South Florida Patio',
    summary: 'South Florida Patio Design Inc is a Florida outdoor-living company focused on durable, climate-ready aluminum structures and complete patio environments.',
  }],
  ['/packages.html', {
    title: 'Design Packages and Pricing',
    summary: 'Compare Essential, Signature, and Master Plan design packages for pergolas, outdoor kitchens, and complete outdoor spaces.',
  }],
  ['/store.html', {
    title: 'Patio Shopping',
    summary: 'Browse outdoor kitchen appliances, grills, storage, refrigeration, and accessories selected for Florida outdoor spaces.',
  }],
  ['/areas.html', {
    title: 'Florida Service Areas',
    summary: 'Review the Florida cities and communities served by South Florida Patio.',
  }],
  ['/blog.html', {
    title: 'Outdoor Living Blog',
    summary: 'Read project stories, material guidance, pergola advice, and outdoor-living ideas.',
  }],
  ['/faq.html', {
    title: 'Frequently Asked Questions',
    summary: 'Find answers about pricing, permits, materials, warranties, timelines, and service areas.',
  }],
  ['/financing.html', {
    title: 'Financing Options',
    summary: 'Learn about third-party financing options available through Acorn Finance.',
  }],
  ['/privacy.html', {
    title: 'Privacy Policy',
    summary: 'Read how South Florida Patio collects, uses, and protects personal information.',
  }],
  ['/terms.html', {
    title: 'Terms and Conditions',
    summary: 'Read the terms governing website use, quote requests, design packages, purchases, and communications.',
  }],
]);

function parseMediaRange(raw, index) {
  const [typePart, ...parameters] = raw.trim().toLowerCase().split(';');
  if (!typePart.includes('/')) return null;
  let quality = 1;
  for (const parameter of parameters) {
    const [name, value] = parameter.trim().split('=');
    if (name === 'q') {
      const parsed = Number(value);
      quality = Number.isFinite(parsed) && parsed >= 0 && parsed <= 1 ? parsed : 0;
    }
  }
  const [type, subtype] = typePart.split('/');
  if (!type || !subtype) return null;
  return { type, subtype, quality, index };
}

function preferenceFor(mediaType, ranges) {
  const [targetType, targetSubtype] = mediaType.split('/');
  const matches = ranges
    .filter((range) => (
      (range.type === '*' || range.type === targetType)
      && (range.subtype === '*' || range.subtype === targetSubtype)
    ))
    .map((range) => ({
      ...range,
      specificity: (range.type === '*' ? 0 : 1) + (range.subtype === '*' ? 0 : 1),
    }))
    .sort((a, b) => b.specificity - a.specificity || a.index - b.index);
  return matches[0] || { quality: 0, specificity: -1, index: Number.MAX_SAFE_INTEGER };
}

export function selectDocumentRepresentation(acceptHeader) {
  if (!acceptHeader || acceptHeader.trim() === '') return 'html';
  const ranges = acceptHeader
    .split(',')
    .map(parseMediaRange)
    .filter(Boolean);
  if (!ranges.length) return null;

  const html = preferenceFor('text/html', ranges);
  const markdown = preferenceFor('text/markdown', ranges);
  if (html.quality <= 0 && markdown.quality <= 0) return null;
  if (markdown.quality > html.quality) return 'markdown';
  if (html.quality > markdown.quality) return 'html';
  if (markdown.specificity > html.specificity) return 'markdown';
  if (html.specificity > markdown.specificity) return 'html';
  if (markdown.index < html.index) return 'markdown';
  return 'html';
}

export function getAgentMarkdown(pathname) {
  const normalizedPath = pathname === '/index.html' ? '/' : pathname;
  const page = MARKDOWN_PAGES.get(normalizedPath);
  if (!page) return null;

  const sections = (page.sections || [])
    .map(([heading, items]) => `## ${heading}\n\n${items.map((item) => `- ${item}`).join('\n')}`)
    .join('\n\n');

  return [
    `# ${page.title}`,
    '',
    page.summary,
    sections ? `\n${sections}` : '',
    '## Useful links',
    '',
    `- [Website map](${SITE_URL}/sitemap.xml)`,
    `- [Agent instructions](${SITE_URL}/llms.txt)`,
    `- [About the company](${SITE_URL}/about.html)`,
    `- [Request a quote](${SITE_URL}/#contact)`,
    '',
  ].filter((line) => line !== '').join('\n\n');
}

export function getAgentFriendly404Markdown() {
  return [
    '# 404 — Page not found',
    '',
    'The requested page does not exist or may have moved.',
    '',
    '## Where to look next',
    '',
    `- [Website map](${SITE_URL}/sitemap.xml)`,
    `- [Agent instructions](${SITE_URL}/llms.txt)`,
    `- [Home](${SITE_URL}/)`,
    `- [Service areas](${SITE_URL}/areas.html)`,
    `- [Patio store](${SITE_URL}/store.html)`,
    '',
  ].join('\n');
}