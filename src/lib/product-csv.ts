import type { Product } from "@prisma/client";
import { buildCsv, csvCell, normalizeHeader, parseCsv } from "@/lib/csv";

export type CsvRecord = Record<string, string>;

export type ImportedProduct = {
  title: string;
  description: string;
  price: number;
  comparePrice: number | null;
  costPerItem: number | null;
  sku: string;
  barcode: string | null;
  stock: number;
  outOfStock: boolean;
  status: "Active" | "Draft" | "Unlisted";
  category: string;
  vendor: string;
  tags: string;
  media: string[];
  seoTitle: string;
  seoSlug: string;
  seoDesc: string;
  seoKeywords: string[];
};

export type ParsedProducts = {
  products: ImportedProduct[];
  skipped: number;
  errors: string[];
};

const ALIASES = {
  title: ["title", "name", "product name", "product title", "item name", "item title"],
  description: ["description", "body (html)", "body html", "body", "product description", "details", "detail"],
  price: ["price", "variant price", "selling price", "current price", "regular price"],
  salePrice: ["special price", "specialprice", "sale price", "discounted price", "discount price"],
  comparePrice: [
    "compare price",
    "compare at price",
    "variant compare at price",
    "compareprice",
    "original price",
    "list price",
    "old price",
    "market price",
    "strike price",
  ],
  costPerItem: ["cost per item", "costperitem", "cost", "cost price", "purchase price"],
  sku: [
    "sku",
    "variant sku",
    "seller sku",
    "seller sku #",
    "seller sku number",
    "seller sku id",
    "sellersku",
    "product code",
    "item sku",
  ],
  barcode: ["barcode", "variant barcode", "ean", "upc", "isbn"],
  stock: [
    "stock",
    "quantity",
    "qty",
    "variant inventory qty",
    "inventory quantity",
    "inventory qty",
    "available quantity",
    "available stock",
  ],
  category: ["category", "product category", "type", "product type", "category name"],
  vendor: ["vendor", "brand", "brand name", "manufacturer"],
  tags: ["tags", "tag"],
  status: ["status", "published", "is active", "active", "visibility", "product status", "live"],
  outOfStock: ["out of stock", "outofstock", "sold out", "is out of stock"],
  handle: ["handle", "slug", "url key", "seo slug", "permalink"],
  seoTitle: ["seo title", "seotitle", "meta title", "page title", "google title"],
  seoDesc: ["seo description", "seodescription", "meta description", "google description", "search description"],
  seoKeywords: ["seo keywords", "seokeywords", "meta keywords"],
};

/** Turn CSV text into header-keyed records with normalised keys. */
export function csvRecords(csv: string): CsvRecord[] {
  const rows = parseCsv(csv);
  if (rows.length < 2) return [];

  const headers = rows[0].map(normalizeHeader);
  return rows.slice(1).map((cells) => {
    const record: CsvRecord = {};
    headers.forEach((header, index) => {
      if (!header || record[header] !== undefined) return;
      record[header] = (cells[index] ?? "").trim();
    });
    return record;
  });
}

function pick(row: CsvRecord, keys: string[]): string {
  for (const key of keys) {
    const value = row[key];
    if (value !== undefined && value !== "") return value;
  }
  return "";
}

function parseMoney(value: string): number {
  const cleaned = value.replace(/[^0-9.,-]/g, "").replace(/,/g, "");
  const number = Number(cleaned);
  return Number.isFinite(number) && number > 0 ? number : 0;
}

function parseInteger(value: string): number {
  const number = Number(value.replace(/[^0-9-]/g, ""));
  return Number.isFinite(number) && number > 0 ? Math.floor(number) : 0;
}

function parseBoolean(value: string): boolean {
  return ["true", "1", "yes", "y", "on"].includes(value.trim().toLowerCase());
}

function parseStatus(row: CsvRecord): "Active" | "Draft" | "Unlisted" {
  const published = pick(row, ["published"]).toLowerCase();
  if (published) {
    if (["false", "0", "no", "draft", "unpublished"].includes(published)) return "Draft";
    if (["true", "1", "yes", "active", "live", "published"].includes(published)) return "Active";
  }

  const status = pick(row, ALIASES.status).toLowerCase();
  if (status.includes("unlisted") || status.includes("hidden") || status.includes("private")) {
    return "Unlisted";
  }
  if (
    status.includes("draft") ||
    status.includes("inactive") ||
    status.includes("disabled") ||
    status.includes("offline")
  ) {
    return "Draft";
  }
  return "Active";
}

export function slugify(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[^\w\s-]/g, "")
    .trim()
    .toLowerCase()
    .replace(/[\s_-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

function stripHtml(value: string): string {
  return value.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
}

function splitKeywords(value: string): string[] {
  return [
    ...new Set(
      value
        .split(/[,;|]+/)
        .map((part) => part.trim())
        .filter(Boolean)
    ),
  ];
}

function collectImages(row: CsvRecord): string[] {
  const found: string[] = [];

  for (const [key, value] of Object.entries(row)) {
    if (!value) continue;
    const isImageField =
      key === "image" ||
      key === "image src" ||
      key === "image url" ||
      key === "main image" ||
      key === "thumbnail" ||
      key === "featured image" ||
      key === "product image" ||
      /^(product ?)?image ?\d+$/.test(key) ||
      /^(product ?)?photo ?\d+$/.test(key);

    if (!isImageField) continue;

    for (const piece of value.split(/[\n,]+/)) {
      const url = piece.trim();
      if (/^https?:\/\//i.test(url)) found.push(url);
    }
  }

  return [...new Set(found)];
}

/**
 * Read Shopify, Daraz or Zorith product CSV files.
 * Column names are matched case-insensitively and variant rows are merged by
 * handle/SKU, so standard marketplace exports work without manual mapping.
 */
export function parseProductsFromCsv(csv: string): ParsedProducts {
  const records = csvRecords(csv);
  const products: ImportedProduct[] = [];
  const byHandle = new Map<string, ImportedProduct>();
  const bySku = new Map<string, ImportedProduct>();
  const errors: string[] = [];
  let skipped = 0;

  records.forEach((row, index) => {
    const title = pick(row, ALIASES.title).trim();
    const handle = pick(row, ALIASES.handle).trim();
    const rawSku = pick(row, ALIASES.sku).trim();

    // Continuation rows for a variant only add images to the parent product.
    if (!title) {
      const parent = (handle && byHandle.get(handle)) || (rawSku && bySku.get(rawSku));
      if (parent) {
        for (const image of collectImages(row)) {
          if (!parent.media.includes(image)) parent.media.push(image);
        }
        skipped++; // variant row merged into its parent product
      } else {
        skipped++;
      }
      return;
    }

    if (handle && byHandle.has(handle)) {
      const parent = byHandle.get(handle) as ImportedProduct;
      for (const image of collectImages(row)) {
        if (!parent.media.includes(image)) parent.media.push(image);
      }
      skipped++;
      return;
    }

    if (rawSku && bySku.has(rawSku)) {
      const parent = bySku.get(rawSku) as ImportedProduct;
      for (const image of collectImages(row)) {
        if (!parent.media.includes(image)) parent.media.push(image);
      }
      skipped++;
      return;
    }

    const description = pick(row, ALIASES.description);
    const regularPrice = parseMoney(pick(row, ALIASES.price));
    const salePrice = parseMoney(pick(row, ALIASES.salePrice));
    let price = salePrice > 0 ? salePrice : regularPrice;
    let compare = parseMoney(pick(row, ALIASES.comparePrice));
    // Daraz/Lazada style: Price is the original price, SpecialPrice is the sale price.
    if (salePrice > 0 && regularPrice > salePrice) {
      compare = compare > 0 ? compare : regularPrice;
    }
    const cost = parseMoney(pick(row, ALIASES.costPerItem));
    const stock = parseInteger(pick(row, ALIASES.stock));
    const explicitOutOfStock = parseBoolean(pick(row, ALIASES.outOfStock));
    const seoKeywordsRaw = pick(row, ALIASES.seoKeywords);
    const seoSlugRaw = pick(row, ALIASES.handle);

    const product: ImportedProduct = {
      title: title.slice(0, 250),
      description,
      price,
      comparePrice: compare > 0 ? compare : null,
      costPerItem: cost > 0 ? cost : null,
      sku: rawSku,
      barcode: pick(row, ALIASES.barcode) || null,
      stock,
      outOfStock: explicitOutOfStock || stock <= 0,
      status: parseStatus(row),
      category: pick(row, ALIASES.category) || "General",
      vendor: pick(row, ALIASES.vendor) || "Zorith",
      tags: pick(row, ALIASES.tags),
      media: collectImages(row),
      seoTitle: pick(row, ALIASES.seoTitle) || `${title} | Zorith Commerce`,
      seoSlug: slugify(seoSlugRaw || title) || `product-${index + 1}`,
      seoDesc: (pick(row, ALIASES.seoDesc) || stripHtml(description)).slice(0, 160),
      seoKeywords: splitKeywords(seoKeywordsRaw),
    };

    // Keep marketplace prices sane; a compare price below the price is ignored.
    if (product.comparePrice !== null && product.comparePrice <= product.price) {
      product.comparePrice = null;
    }

    products.push(product);
    if (handle) byHandle.set(handle, product);
    if (rawSku) bySku.set(rawSku, product);
  });

  return { products, skipped, errors };
}

export function parseMedia(mediaJson: string): string[] {
  try {
    const parsed = JSON.parse(mediaJson || "[]");
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is string => typeof item === "string" && /^https?:\/\//i.test(item));
  } catch {
    return [];
  }
}

function published(product: Product): string {
  return product.status === "Active" ? "TRUE" : "FALSE";
}

export function buildShopifyCsv(products: Product[]): string {
  const headers = [
    "Handle",
    "Title",
    "Body (HTML)",
    "Vendor",
    "Type",
    "Tags",
    "Published",
    "Option1 Name",
    "Option1 Value",
    "Variant SKU",
    "Variant Grams",
    "Variant Inventory Tracker",
    "Variant Inventory Qty",
    "Variant Inventory Policy",
    "Variant Fulfillment Service",
    "Variant Price",
    "Variant Compare At Price",
    "Variant Requires Shipping",
    "Variant Taxable",
    "Variant Barcode",
    "Image Src",
    "Image Position",
    "Image Alt Text",
    "SEO Title",
    "SEO Description",
  ];

  const rows = products.map((product) => {
    const images = parseMedia(product.mediaJson);
    return [
      product.seoSlug,
      product.title,
      product.description,
      product.vendor,
      product.category,
      product.tags,
      published(product),
      "Title",
      "Default Title",
      product.sku,
      "",
      "shopify",
      product.stock,
      "deny",
      "manual",
      product.price,
      product.comparePrice ?? "",
      "TRUE",
      "TRUE",
      product.barcode ?? "",
      images[0] ?? "",
      images[0] ? "1" : "",
      images[0] ? product.title : "",
      product.seoTitle,
      product.seoDesc,
    ];
  });

  return buildCsv(headers, rows);
}

export function buildDarazCsv(products: Product[]): string {
  const headers = [
    "SellerSKU",
    "Name",
    "Description",
    "Brand",
    "Category",
    "Price",
    "SpecialPrice",
    "Quantity",
    ...Array.from({ length: 8 }, (_, i) => `ProductImage${i + 1}`),
    "Status",
    "PackageContent",
    "PackageWeight",
    "WarrantyType",
    "WarrantyPeriod",
    "WarrantyPolicy",
  ];

  const rows = products.map((product) => {
    const images = parseMedia(product.mediaJson);
    const hasDiscount = product.comparePrice !== null && product.comparePrice > product.price;
    const imageCells = Array.from({ length: 8 }, (_, i) => images[i] ?? "");

    return [
      product.sku,
      product.title,
      product.description,
      product.vendor,
      product.category,
      hasDiscount ? product.comparePrice : product.price,
      hasDiscount ? product.price : "",
      product.stock,
      ...imageCells,
      product.status === "Active" ? "Active" : "Inactive",
      "",
      "",
      "",
      "",
      "",
    ];
  });

  return buildCsv(headers, rows);
}

export function buildZorithCsv(products: Product[]): string {
  const headers = [
    "Handle",
    "Title",
    "Description",
    "Vendor",
    "Category",
    "Tags",
    "Status",
    "SKU",
    "Price",
    "ComparePrice",
    "CostPerItem",
    "Barcode",
    "Stock",
    "OutOfStock",
    ...Array.from({ length: 8 }, (_, i) => `Image${i + 1}`),
    "SEOTitle",
    "SEODescription",
    "SEOKeywords",
  ];

  const rows = products.map((product) => {
    const images = parseMedia(product.mediaJson);
    const keywords = (() => {
      try {
        const parsed = JSON.parse(product.seoKeywords || "[]");
        return Array.isArray(parsed) ? parsed.join(", ") : "";
      } catch {
        return "";
      }
    })();

    return [
      product.seoSlug,
      product.title,
      product.description,
      product.vendor,
      product.category,
      product.tags,
      product.status,
      product.sku,
      product.price,
      product.comparePrice ?? "",
      product.costPerItem ?? "",
      product.barcode ?? "",
      product.stock,
      product.outOfStock ? "TRUE" : "FALSE",
      ...Array.from({ length: 8 }, (_, i) => images[i] ?? ""),
      product.seoTitle,
      product.seoDesc,
      keywords,
    ];
  });

  return buildCsv(headers, rows);
}

export function buildExport(format: "shopify" | "daraz" | "zorith", products: Product[]): string {
  if (format === "shopify") return buildShopifyCsv(products);
  if (format === "daraz") return buildDarazCsv(products);
  return buildZorithCsv(products);
}

// Re-export so route handlers can quote values if needed.
export { csvCell };
