import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getOrCreateDefaultStore } from "@/lib/store";

export const dynamic = "force-dynamic";

// Public fields only. Never expose internal data such as costPerItem.
const publicProductSelect = {
  id: true,
  title: true,
  description: true,
  price: true,
  comparePrice: true,
  sku: true,
  stock: true,
  outOfStock: true,
  status: true,
  category: true,
  vendor: true,
  tags: true,
  mediaJson: true,
  seoTitle: true,
  seoSlug: true,
  seoDesc: true,
  seoKeywords: true,
  createdAt: true,
} as const;

// Public Storefront API consumed by Vercel-deployed themes or external Netlify/custom theme URLs
export async function GET(req: NextRequest) {
  const { store } = await getOrCreateDefaultStore();
  const slug = req.nextUrl.searchParams.get("slug");

  if (slug) {
    // Both Active and Unlisted products are accessible directly by slug & indexable by Google
    const product = await prisma.product.findFirst({
      where: {
        storeId: store.id,
        seoSlug: slug,
        status: { in: ["Active", "Unlisted"] },
      },
      select: publicProductSelect,
    });
    if (!product) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 });
    }
    return NextResponse.json(
      { product },
      { headers: { "Access-Control-Allow-Origin": "*" } }
    );
  }

  // Storefront catalog only shows Active products (Unlisted & Draft are hidden from catalog)
  const products = await prisma.product.findMany({
    where: { storeId: store.id, status: "Active" },
    orderBy: { createdAt: "desc" },
    select: publicProductSelect,
  });

  return NextResponse.json(
    { store: { name: store.name, slug: store.slug }, products },
    { headers: { "Access-Control-Allow-Origin": "*" } }
  );
}
