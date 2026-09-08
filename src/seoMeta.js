// Single source of truth for per-page, per-language SEO metadata.
// Consumed both by the browser (via setPageMeta in each page's inline
// script, for the client-side language toggle) and by the Express server
// (server/lib/pageSeo.js, for server-rendered per-language head tags) so
// the two never drift out of sync.
export const PAGE_META = {
  index: {
    path: '/',
    en: {
      title: 'South Florida Patio | Aluminum & Metal Pergolas in Miami, FL',
      description: 'Custom aluminum pergolas, metal pergolas and modern bioclimatic outdoor kitchens engineered for the Florida sun. Aluminum patios, terraces and luxury gazebos in Miami, FL.',
      ogTitle: 'South Florida Patio | Aluminum & Metal Pergolas in Miami',
      ogDescription: 'Custom aluminum pergolas, metal pergolas and modern bioclimatic outdoor kitchens engineered for the Florida sun.',
      twitterTitle: 'South Florida Patio | Backyards & Pergolas',
      twitterDescription: 'Custom bioclimatic pergolas, outdoor kitchens, and luxury gazebos engineered for the Florida sun.',
    },
    es: {
      title: 'South Florida Patio | Pérgolas de Aluminio y Metal en Miami, FL',
      description: 'Pérgolas de aluminio, pérgolas metálicas y cocinas exteriores bioclimáticas modernas diseñadas para el sol de Florida. Patios, terrazas y gazebos de lujo en aluminio en Miami, FL.',
      ogTitle: 'South Florida Patio | Pérgolas de Aluminio y Metal en Miami',
      ogDescription: 'Pérgolas de aluminio, pérgolas metálicas y cocinas exteriores bioclimáticas modernas diseñadas para el sol de Florida.',
      twitterTitle: 'South Florida Patio | Patios y Pérgolas',
      twitterDescription: 'Pérgolas bioclimáticas, cocinas exteriores y gazebos de lujo diseñados para el sol de Florida.',
    },
  },
  packages: {
    path: '/packages.html',
    en: {
      title: 'Design Packages & Pricing | South Florida Patio',
      description: 'Compare Essential, Signature and Master Plan design packages for custom aluminum pergolas, metal pergolas, modern outdoor kitchens and gazebos. Transparent pricing from $350.',
      ogTitle: 'Design Packages & Pricing | South Florida Patio',
      ogDescription: 'Compare Essential, Signature and Master Plan design packages for custom pergolas, outdoor kitchens and gazebos.',
    },
    es: {
      title: 'Paquetes de Diseño y Precios | South Florida Patio',
      description: 'Compara los paquetes Essential, Signature y Master Plan para pérgolas de aluminio, pérgolas metálicas, cocinas exteriores modernas y gazebos. Precios transparentes desde $350.',
      ogTitle: 'Paquetes de Diseño y Precios | South Florida Patio',
      ogDescription: 'Compara los paquetes Essential, Signature y Master Plan para pérgolas, cocinas exteriores y gazebos personalizados.',
    },
  },
  store: {
    path: '/store.html',
    en: {
      title: 'Patio Shopping | Outdoor Kitchen Appliances & Grills | South Florida Patio',
      description: 'Shop premium outdoor kitchen appliances, grills and accessories for aluminum pergolas and modern outdoor kitchens — curated by South Florida Patio, engineered for the Florida climate.',
      ogTitle: 'Patio Shopping | South Florida Patio',
      ogDescription: 'Shop premium outdoor kitchen appliances, grills and accessories curated by South Florida Patio.',
    },
    es: {
      title: 'Catálogo de Patio | Electrodomésticos y Parrillas para Exterior | South Florida Patio',
      description: 'Compra electrodomésticos, parrillas y accesorios premium para cocinas exteriores y pérgolas de aluminio — seleccionados por South Florida Patio, diseñados para el clima de Florida.',
      ogTitle: 'Catálogo de Patio | South Florida Patio',
      ogDescription: 'Compra electrodomésticos, parrillas y accesorios premium para exteriores, seleccionados por South Florida Patio.',
    },
  },
  privacy: {
    path: '/privacy.html',
    en: {
      title: 'Privacy Policy | South Florida Patio',
      description: 'South Florida Patio Privacy Policy — how we collect, use and protect your personal information. We never sell your data.',
      ogDescription: 'How South Florida Patio collects, uses and protects your personal information.',
    },
    es: {
      title: 'Política de Privacidad | South Florida Patio',
      description: 'Política de Privacidad de South Florida Patio — cómo recopilamos, usamos y protegemos tu información personal. Nunca vendemos tus datos.',
      ogDescription: 'Cómo South Florida Patio recopila, usa y protege tu información personal.',
    },
  },
  about: {
    path: '/about.html',
    en: {
      title: 'About Our Outdoor Living Company | South Florida Patio',
      description: 'Meet South Florida Patio, a bilingual Florida team designing durable aluminum pergolas, outdoor kitchens, and complete outdoor living spaces.',
      ogTitle: 'About South Florida Patio',
      ogDescription: 'Learn how our Florida team plans durable pergolas, outdoor kitchens, and complete outdoor living spaces.',
    },
    es: {
      title: 'Conoce Nuestra Empresa de Patios | South Florida Patio',
      description: 'Conoce a South Florida Patio, un equipo bilingüe que diseña pérgolas de aluminio, cocinas exteriores y espacios de patio duraderos en Florida.',
      ogTitle: 'Conoce South Florida Patio',
      ogDescription: 'Descubre cómo nuestro equipo diseña pérgolas, cocinas exteriores y espacios de patio completos para Florida.',
    },
  },
  terms: {
    path: '/terms.html',
    en: {
      title: 'Terms & Conditions | South Florida Patio',
      description: 'South Florida Patio Terms & Conditions — website use, quote requests, design packages, purchases, payments, refunds and liability.',
      ogDescription: 'South Florida Patio Terms & Conditions for website use, quote requests, design packages and purchases.',
    },
    es: {
      title: 'Términos y Condiciones | South Florida Patio',
      description: 'Términos y Condiciones de South Florida Patio — uso del sitio, solicitudes de cotización, paquetes de diseño, compras, pagos, reembolsos y responsabilidad.',
      ogDescription: 'Términos y Condiciones de South Florida Patio para el uso del sitio, cotizaciones, paquetes de diseño y compras.',
    },
  },
  blog: {
    path: '/blog.html',
    en: {
      title: 'Blog & Stories | South Florida Patio',
      description: 'Outdoor living tips, project showcases and design inspiration from South Florida Patio — aluminum pergolas, metal pergolas, modern outdoor kitchens and gazebos for the Miami climate.',
      ogTitle: 'Blog & Stories | South Florida Patio',
      ogDescription: 'Outdoor living tips, project showcases and design inspiration from South Florida Patio.',
    },
    es: {
      title: 'Blog e Historias | South Florida Patio',
      description: 'Tips de vida al aire libre, proyectos destacados e inspiración de diseño de South Florida Patio — pérgolas de aluminio, pérgolas metálicas, cocinas exteriores modernas y gazebos para el clima de Miami.',
      ogTitle: 'Blog e Historias | South Florida Patio',
      ogDescription: 'Tips de vida al aire libre, proyectos destacados e inspiración de diseño de South Florida Patio.',
    },
  },
  financing: {
    path: '/financing.html',
    en: {
      title: 'Financing Options | Acorn Finance | South Florida Patio',
      description: 'Make your outdoor space a reality today. Apply with our financing partner, Acorn Finance, in minutes. Rates and terms determined by Acorn Finance.',
      ogTitle: 'Financing Options | South Florida Patio',
      ogDescription: 'Apply for financing on your pergola, outdoor kitchen or gazebo project through our partner, Acorn Finance.',
    },
    es: {
      title: 'Opciones de Financiamiento | Acorn Finance | South Florida Patio',
      description: 'Haz realidad tu espacio exterior hoy. Aplica con nuestro socio de financiamiento, Acorn Finance, en minutos. Tasas y términos determinados por Acorn Finance.',
      ogTitle: 'Opciones de Financiamiento | South Florida Patio',
      ogDescription: 'Aplica para financiamiento en tu proyecto de pérgola, cocina exterior o gazebo a través de nuestro socio, Acorn Finance.',
    },
  },
  faq: {
    path: '/faq.html',
    en: {
      title: 'Frequently Asked Questions | South Florida Patio',
      description: "Answers to the most common questions about aluminum pergolas, permits, pricing, warranty, and South Florida Patio's service area in Miami-Dade, Broward, and Palm Beach.",
      ogTitle: 'Frequently Asked Questions | South Florida Patio',
      ogDescription: 'Answers to the most common questions about cost, permits, materials, and warranty for our aluminum pergolas in South Florida.',
    },
    es: {
      title: 'Preguntas Frecuentes | South Florida Patio',
      description: 'Respuestas a las preguntas más comunes sobre pérgolas de aluminio, permisos, precios, garantía y área de servicio de South Florida Patio en Miami-Dade, Broward y Palm Beach.',
      ogTitle: 'Preguntas Frecuentes | South Florida Patio',
      ogDescription: 'Respuestas a las preguntas más comunes sobre costos, permisos, materiales y garantía de nuestras pérgolas de aluminio en el sur de Florida.',
    },
  },
};
