import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getOrCreateDefaultStore } from "@/lib/store";
import { forbiddenOrigin, getSessionUser, isSameOrigin, unauthorized } from "@/lib/api-auth";
import { parsePaymentMethodInput } from "@/lib/payments";

export const dynamic = "force-dynamic";

async function ownedMethod(id: string, storeId: string) {
  return prisma.paymentMethod.findFirst({ where: { id, storeId } });
}

export async function PUT(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser();
  if (!user) return unauthorized();
  if (!isSameOrigin(req)) return forbiddenOrigin();

  const { id } = await context.params;

  try {
    const { store } = await getOrCreateDefaultStore();
    const existing = await ownedMethod(id, store.id);
    if (!existing) {
      return NextResponse.json({ error: "Payment method not found." }, { status: 404 });
    }

    const body = await req.json();
    const parsed = parsePaymentMethodInput(body);
    if (!parsed.ok) {
      return NextResponse.json({ error: parsed.error }, { status: 400 });
    }

    const paymentMethod = await prisma.paymentMethod.update({
      where: { id: existing.id },
      data: parsed.data,
    });

    return NextResponse.json({ paymentMethod });
  } catch (err) {
    console.error("update payment method error", err);
    return NextResponse.json({ error: "Could not update the payment method." }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser();
  if (!user) return unauthorized();
  if (!isSameOrigin(req)) return forbiddenOrigin();

  const { id } = await context.params;

  try {
    const { store } = await getOrCreateDefaultStore();
    const existing = await ownedMethod(id, store.id);
    if (!existing) {
      return NextResponse.json({ error: "Payment method not found." }, { status: 404 });
    }

    await prisma.paymentMethod.delete({ where: { id: existing.id } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("delete payment method error", err);
    return NextResponse.json({ error: "Could not delete the payment method." }, { status: 500 });
  }
}
