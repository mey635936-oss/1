import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { forbiddenOrigin, getSessionUser, isSameOrigin, unauthorized } from "@/lib/api-auth";

export async function PATCH(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser();
  if (!user) return unauthorized();
  if (!isSameOrigin(req)) return forbiddenOrigin();

  try {
    const { id } = await context.params;
    const body = await req.json();
    const stock = body.stock !== undefined ? Number(body.stock) : undefined;
    const outOfStock =
      body.outOfStock !== undefined
        ? Boolean(body.outOfStock) || (stock !== undefined && stock <= 0)
        : undefined;

    const product = await prisma.product.update({
      where: { id },
      data: {
        ...(body.title !== undefined && { title: String(body.title) }),
        ...(body.description !== undefined && { description: String(body.description) }),
        ...(body.price !== undefined && { price: Number(body.price) }),
        ...(body.currency !== undefined && { currency: String(body.currency) }),
        ...(body.sku !== undefined && { sku: String(body.sku) }),
        ...(stock !== undefined && { stock }),
        ...(outOfStock !== undefined && { outOfStock }),
        ...(body.status !== undefined && { status: String(body.status) }),
        ...(body.category !== undefined && { category: String(body.category) }),
        ...(body.media !== undefined && { mediaJson: JSON.stringify(body.media) }),
        ...(body.seoTitle !== undefined && { seoTitle: String(body.seoTitle) }),
        ...(body.seoSlug !== undefined && { seoSlug: String(body.seoSlug) }),
        ...(body.seoDesc !== undefined && { seoDesc: String(body.seoDesc) }),
        ...(body.seoKeywords !== undefined && { seoKeywords: JSON.stringify(body.seoKeywords) }),
      },
    });
    return NextResponse.json({ product });
  } catch (err) {
    console.error("update product error", err);
    return NextResponse.json({ error: "Failed to update product." }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser();
  if (!user) return unauthorized();
  if (!isSameOrigin(req)) return forbiddenOrigin();

  try {
    const { id } = await context.params;
    await prisma.product.delete({ where: { id } });
    return NextResponse.json({ deleted: true });
  } catch (err) {
    console.error("delete product error", err);
    return NextResponse.json({ error: "Failed to delete product." }, { status: 500 });
  }
}
