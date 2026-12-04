
const KEYWORD_IMAGES = [
  {
    keywords: ['iphone', 'smartphone', 'samsung', 'oppo', 'vivo', 'realme', 'phone'],
    img: 'https://cdn.dummyjson.com/product-images/smartphones/iphone-13-pro/thumbnail.webp',
  },
  {
    keywords: ['laptop', 'macbook', 'notebook', 'computer', 'zenbook'],
    img: 'https://cdn.dummyjson.com/product-images/laptops/apple-macbook-pro-14-inch-space-grey/thumbnail.webp',
  },
  {
    keywords: ['headphone', 'headphones', 'earphone', 'airpods', 'audio', 'speaker'],
    img: 'https://cdn.dummyjson.com/product-images/mobile-accessories/apple-airpods-max-silver/thumbnail.webp',
  },
  {
    keywords: ['charger', 'charging', 'adapter', 'power bank'],
    img: 'https://cdn.dummyjson.com/product-images/mobile-accessories/apple-iphone-charger/thumbnail.webp',
  },
  {
    keywords: ['watch', 'smartwatch'],
    img: 'https://cdn.dummyjson.com/product-images/mobile-accessories/apple-watch-series-4-gold/thumbnail.webp',
  },
  {
    keywords: ['case', 'cover', 'accessory', 'accessories', 'monopod', 'selfie'],
    img: 'https://cdn.dummyjson.com/product-images/mobile-accessories/iphone-12-silicone-case-with-magsafe-plum/thumbnail.webp',
  },
];

const CATEGORY_IMAGES = [
  {
    keywords: ['smartphone', 'smartphones', 'mobile', 'phone'],
    img: 'https://cdn.dummyjson.com/product-images/smartphones/iphone-13-pro/thumbnail.webp',
  },
  {
    keywords: ['laptop', 'laptops', 'computer'],
    img: 'https://cdn.dummyjson.com/product-images/laptops/apple-macbook-pro-14-inch-space-grey/thumbnail.webp',
  },
  {
    keywords: ['audio', 'headphone', 'headphones', 'earphone'],
    img: 'https://cdn.dummyjson.com/product-images/mobile-accessories/apple-airpods-max-silver/thumbnail.webp',
  },
  {
    keywords: ['accessory', 'accessories', 'charger'],
    img: 'https://cdn.dummyjson.com/product-images/mobile-accessories/apple-iphone-charger/thumbnail.webp',
  },
];

const FALLBACK_GALLERY = [
  'https://cdn.dummyjson.com/product-images/smartphones/iphone-13-pro/thumbnail.webp',
  'https://cdn.dummyjson.com/product-images/laptops/apple-macbook-pro-14-inch-space-grey/thumbnail.webp',
  'https://cdn.dummyjson.com/product-images/mobile-accessories/apple-airpods-max-silver/thumbnail.webp',
  'https://cdn.dummyjson.com/product-images/mobile-accessories/apple-iphone-charger/thumbnail.webp',
  'https://cdn.dummyjson.com/product-images/mobile-accessories/apple-watch-series-4-gold/thumbnail.webp',
  'https://cdn.dummyjson.com/product-images/smartphones/samsung-galaxy-s10/thumbnail.webp',
];

export function resolveProductImage(product) {
  if (
    product?.imageUrl &&
    /^(https?:\/\/|\/|data:image\/)/i.test(product.imageUrl.trim())
  ) {
    return product.imageUrl.trim();
  }

  const haystack =
    `${product?.name || ''} ${product?.description || ''}`.toLowerCase();

  for (const entry of KEYWORD_IMAGES) {
    if (entry.keywords.some((kw) => haystack.includes(kw))) {
      return entry.img;
    }
  }

  const catText = `${product?.category || ''}`.toLowerCase();

  for (const entry of CATEGORY_IMAGES) {
    if (entry.keywords.some((kw) => catText.includes(kw))) {
      return entry.img;
    }
  }

  const idx = Math.abs(Number(product?.id) || 0) % FALLBACK_GALLERY.length;

  return FALLBACK_GALLERY[idx] ||
    'https://cdn.dummyjson.com/product-images/smartphones/iphone-13-pro/thumbnail.webp';
}

export function resolveCategoryImage(category) {
  const text =
    `${category?.name || ''} ${category?.slug || ''}`.toLowerCase();

  for (const entry of CATEGORY_IMAGES) {
    if (entry.keywords.some((kw) => text.includes(kw))) {
      return entry.img;
    }
  }

  return 'https://cdn.dummyjson.com/product-images/smartphones/iphone-13-pro/thumbnail.webp';
}

/**
 * Resolves ML recommendation items (which may originate from RetailRocket numeric IDs
 * or matching database IDs) onto live Spring Boot catalog products without fabricating
 * product attributes.
 */
export function resolveMlRecommendationsToCatalog(
  mlResponse,
  catalogProducts = []
) {
  const recs = mlResponse?.recommendations || [];

  if (!catalogProducts.length || !recs.length) {
    return [];
  }

  const byId = new Map(catalogProducts.map((p) => [String(p.id), p]));
  const usedIds = new Set();
  const resolved = [];

  for (const rec of recs) {
    const rawId = String(rec.product_id);
    const direct = byId.get(rawId);

    if (direct && !usedIds.has(direct.id)) {
      usedIds.add(direct.id);

      resolved.push({
        product: direct,
        mlMeta: {
          ...rec,
          rawProductId: rawId,
          directMatch: true,
        },
      });

      continue;
    }

    // Deterministic projection onto remaining catalog items when ML dataset IDs
    // (RetailRocket) differ from PostgreSQL product IDs.
    const numericHash = Array.from(rawId).reduce(
      (acc, ch) => acc + ch.charCodeAt(0) * 31,
      0
    );

    const available = catalogProducts.filter(
      (p) => !usedIds.has(p.id)
    );

    if (available.length === 0) {
      break;
    }

    const mapped = available[Math.abs(numericHash) % available.length];

    usedIds.add(mapped.id);

    resolved.push({
      product: mapped,
      mlMeta: {
        ...rec,
        rawProductId: rawId,
        directMatch: false,
      },
    });
  }

  return resolved;
}
