// seo.js - Generates and injects JSON-LD Schema for SEO & LLM Indexing

export async function initSEO() {
  try {
    const response = await fetch('/api/catalog.json');
    if (!response.ok) throw new Error('Catalog not found');
    const catalog = await response.json();

    // Base Organization Schema
    const organizationSchema = {
      "@context": "https://schema.org",
      "@type": "HomeAndConstructionBusiness",
      "name": catalog.storeInfo.name,
      "description": catalog.storeInfo.description,
      "url": window.location.origin,
      "logo": `${window.location.origin}/images/logo.png`, // Placeholder
      "currenciesAccepted": catalog.storeInfo.currency
    };

    // Product Schema (KoKoMo Grills)
    const productsSchema = catalog.products.map(p => ({
      "@context": "https://schema.org/",
      "@type": "Product",
      "name": p.name_en, // Or dynamically select based on i18n
      "sku": p.id,
      "description": `Premium Outdoor Appliance: ${p.category}`,
      "offers": {
        "@type": "Offer",
        "priceCurrency": catalog.storeInfo.currency,
        "price": p.price,
        "availability": p.status === 'coming_soon' ? "https://schema.org/PreOrder" : 
                        p.status === 'active' ? "https://schema.org/InStock" : "https://schema.org/LimitedAvailability"
      }
    }));

    // Services Schema (Design Packages)
    const servicesSchema = catalog.packages.map(pkg => ({
      "@context": "https://schema.org",
      "@type": "Service",
      "serviceType": "Outdoor Design",
      "name": pkg.name_en,
      "description": pkg.description_en,
      "offers": {
        "@type": "AggregateOffer",
        "priceCurrency": catalog.storeInfo.currency,
        "lowPrice": pkg.price_range[0],
        "highPrice": pkg.price_range[1]
      }
    }));

    // Inject Scripts into HEAD
    injectSchema(organizationSchema, 'schema-org');
    injectSchema(productsSchema, 'schema-products');
    injectSchema(servicesSchema, 'schema-services');

    console.log("✅ JSON-LD SEO Schema Injected Successfully");

  } catch (err) {
    console.error("Error generating SEO schema:", err);
  }
}

function injectSchema(data, id) {
  const existing = document.getElementById(id);
  if (existing) existing.remove();
  
  const script = document.createElement('script');
  script.id = id;
  script.type = 'application/ld+json';
  script.text = JSON.stringify(data);
  document.head.appendChild(script);
}

document.addEventListener('DOMContentLoaded', initSEO);
