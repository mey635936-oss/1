import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getOrCreateDefaultStore } from "@/lib/store";
import { forbiddenOrigin, getSessionUser, isSameOrigin, unauthorized } from "@/lib/api-auth";
import { rateLimit } from "@/lib/rate-limit";
import { parseProductsFromCsv, slugify } from "@/lib/product-csv";

export const dynamic = "force-dynamic";

const MAX_BYTES = 5 * 1024 * 1024; // 5 MB
const MAX_PRODUCTS = 2000;

function randomSku(): string {
  return `ZRT-${Math.floor(1000 + Math.random() * 9000)}`;
}

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return unauthorized();
  if (!isSameOrigin(req)) return forbiddenOrigin();

  const limit = rateLimit(`product-import:${user.id}`, 20, 60 * 60 * 1000);
  if (!limit.ok) {
    return NextResponse.json(
      { error: `Too many imports. Try again in ${limit.retryAfter} seconds.` },
      { status: 429 }
    );
  }

  try {
    const body = await req.json();
    const csv = typeof body.csv === "string" ? body.csv : "";

    if (!csv.trim()) {
      return NextResponse.json({ error: "Choose a CSV file to import." }, { status: 400 });
    }
    if (Buffer.byteLength(csv, "utf8") > MAX_BYTES) {
      return NextResponse.json({ error: "CSV file is too large (maximum 5 MB)." }, { status: 413 });
    }

    const parsed = parseProductsFromCsv(csv);

    if (parsed.products.length === 0) {
      return NextResponse.json(
        {
          error:
            "No products found in this CSV. Make sure it has a Title/Name column and at least one product row.",
          errors: parsed.errors,
        },
        { status: 400 }
      );
    }
    if (parsed.products.length > MAX_PRODUCTS) {
      return NextResponse.json(
        { error: `Too many products in one file (maximum ${MAX_PRODUCTS}). Split the CSV and try again.` },
        { status: 400 }
      );
    }

    const { store } = await getOrCreateDefaultStore();

    const existing = await prisma.product.findMany({
      where: { storeId: store.id },
      select: { id: true, sku: true, seoSlug: true },
    });

    const skuToId = new Map<any, any>(existing.map((product: any) => [product.sku, product.id]));
    const slugSet = new Set(existing.map((product: any) => product.seoSlug));

    const uniqueSlug = (base: string) => {
      const root = slugify(base) || "product";
      let candidate = root;
      let counter = 2;
      while (slugSet.has(candidate)) {
        candidate = `${root}-${counter++}`;
      }
      slugSet.add(candidate);
      return candidate;
    };

    const uniqueSku = (wanted: string) => {
      let sku = wanted || randomSku();
      while (!wanted && skuToId.has(sku)) sku = randomSku();
      return sku;
    };

    const errors: string[] = [...parsed.errors];
    let created = 0;
    let updated = 0;
    let skipped = parsed.skipped;

    for (const item of parsed.products) {
      try {
        const sku = uniqueSku(item.sku);
        const existingId = item.sku ? skuToId.get(item.sku) : undefined;

        if (existingId) {
          await prisma.product.update({
            where: { id: existingId },
            data: {
              title: item.title,
              description: item.description,
              price: item.price,
              comparePrice: item.comparePrice,
              costPerItem: item.costPerItem,
              barcode: item.barcode,
              stock: item.stock,
              outOfStock: item.outOfStock,
              status: item.status,
              category: item.category,
              vendor: item.vendor,
              tags: item.tags,
              mediaJson: JSON.stringify(item.media),
              seoTitle: item.seoTitle,
              seoDesc: item.seoDesc,
              seoKeywords: JSON.stringify(item.seoKeywords),
            },
          });
          updated++;
          continue;
        }

        const data = {
          storeId: store.id,
          title: item.title,
          description: item.description,
          price: item.price,
          comparePrice: item.comparePrice,
          costPerItem: item.costPerItem,
          sku,
          barcode: item.barcode,
          stock: item.stock,
          outOfStock: item.outOfStock,
          status: item.status,
          category: item.category,
          vendor: item.vendor,
          tags: item.tags,
          mediaJson: JSON.stringify(item.media),
          seoTitle: item.seoTitle,
          seoSlug: uniqueSlug(item.seoSlug || item.title),
          seoDesc: item.seoDesc,
          seoKeywords: JSON.stringify(item.seoKeywords),
        };

        const product = await prisma.product.create({ data });
        if (item.sku) skuToId.set(item.sku, product.id);
        created++;
      } catch (err) {
        console.error("import product error", err);
        skipped++;
        if (errors.length < 10) {
          errors.push(`Could not import “${item.title}”.`);
        }
      }
    }

    return NextResponse.json({
      created,
      updated,
      skipped,
      total: created + updated + skipped,
      errors,
    });
  } catch (err) {
    console.error("product import error", err);
    return NextResponse.json({ error: "Import failed. Please try again." }, { status: 500 });
  }
}
