import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getOrCreateDefaultStore } from "@/lib/store";
import { forbiddenOrigin, getSessionUser, isSameOrigin, unauthorized } from "@/lib/api-auth";

export async function GET() {
  const user = await getSessionUser();
  if (!user) return unauthorized();

  const { store } = await getOrCreateDefaultStore();
  const products = await prisma.product.findMany({
    where: { storeId: store.id },
    orderBy: { createdAt: "desc" },
  });
  return NextResponse.json({ products });
}

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return unauthorized();
  if (!isSameOrigin(req)) return forbiddenOrigin();

  try {
    const body = await req.json();
    const { store } = await getOrCreateDefaultStore();

    const title = String(body.title || "").trim();
    if (!title) {
      return NextResponse.json({ error: "Product title is required." }, { status: 400 });
    }

    const baseSlug = (body.seoSlug || title)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "");
    const uniqueSlug = `${baseSlug || "product"}-${Date.now().toString(36).slice(-4)}`;

    const stock = Number(body.stock ?? 0);
    const outOfStock = Boolean(body.outOfStock) || stock <= 0;

    const product = await prisma.product.create({
      data: {
        storeId: store.id,
        title,
        description: String(body.description || ""),
        price: Number(body.price || 0),
        currency: String(body.currency || "PKR"),
        comparePrice: body.comparePrice ? Number(body.comparePrice) : null,
        costPerItem: body.costPerItem ? Number(body.costPerItem) : null,
        sku: String(body.sku || `ZRT-${Math.floor(1000 + Math.random() * 9000)}`),
        barcode: body.barcode ? String(body.barcode) : null,
        stock,
        outOfStock,
        status: ["Active", "Draft", "Unlisted"].includes(body.status) ? body.status : "Active",
        category: String(body.category || "General"),
        vendor: String(body.vendor || "Zorith"),
        tags: String(body.tags || ""),
        mediaJson: JSON.stringify(Array.isArray(body.media) ? body.media : []),
        seoTitle: String(body.seoTitle || `${title} | Zorith Commerce`),
        seoSlug: uniqueSlug,
        seoDesc: String(body.seoDesc || body.description || "").slice(0, 160),
        seoKeywords: JSON.stringify(Array.isArray(body.seoKeywords) ? body.seoKeywords : []),
      },
    });

    return NextResponse.json({ product }, { status: 201 });
  } catch (err) {
    console.error("create product error", err);
    return NextResponse.json({ error: "Failed to create product." }, { status: 500 });
  }
}
