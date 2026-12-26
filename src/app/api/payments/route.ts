import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getOrCreateDefaultStore } from "@/lib/store";
import { forbiddenOrigin, getSessionUser, isSameOrigin, unauthorized } from "@/lib/api-auth";
import { rateLimit } from "@/lib/rate-limit";
import { parsePaymentMethodInput } from "@/lib/payments";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getSessionUser();
  if (!user) return unauthorized();

  const { store } = await getOrCreateDefaultStore();
  const paymentMethods = await prisma.paymentMethod.findMany({
    where: { storeId: store.id },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({ paymentMethods });
}

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return unauthorized();
  if (!isSameOrigin(req)) return forbiddenOrigin();

  const limit = rateLimit(`payments-save:${user.id}`, 40, 60 * 60 * 1000);
  if (!limit.ok) {
    return NextResponse.json(
      { error: `Too many changes. Try again in ${limit.retryAfter} seconds.` },
      { status: 429 }
    );
  }

  try {
    const body = await req.json();
    const parsed = parsePaymentMethodInput(body);
    if (!parsed.ok) {
      return NextResponse.json({ error: parsed.error }, { status: 400 });
    }

    const { store } = await getOrCreateDefaultStore();
    const count = await prisma.paymentMethod.count({ where: { storeId: store.id } });
    if (count >= 20) {
      return NextResponse.json(
        { error: "You can save up to 20 payment methods. Delete one to add another." },
        { status: 400 }
      );
    }

    const paymentMethod = await prisma.paymentMethod.create({
      data: { ...parsed.data, storeId: store.id },
    });

    return NextResponse.json({ paymentMethod }, { status: 201 });
  } catch (err) {
    console.error("create payment method error", err);
    return NextResponse.json({ error: "Could not save the payment method." }, { status: 500 });
  }
}
