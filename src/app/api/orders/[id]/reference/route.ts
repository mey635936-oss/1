import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getOrCreateDefaultStore } from "@/lib/store";
import { clientIp, forbiddenOrigin, isSameOrigin } from "@/lib/api-auth";
import { rateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

// Public endpoint: the customer can add a transaction id after paying.
// The order id plus the phone number used at checkout are required. Never
// accepts or stores card numbers, PINs, passwords or OTPs.
export async function POST(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    if (!isSameOrigin(req)) return forbiddenOrigin();

    const limit = rateLimit(`order-reference:${clientIp(req)}`, 30, 60 * 60 * 1000);
    if (!limit.ok) {
      return NextResponse.json(
        { error: `Too many attempts. Try again in ${limit.retryAfter} seconds.` },
        { status: 429 }
      );
    }

    const { id } = await context.params;
    const body = await req.json();
    const customerPhone = String(body.customerPhone || "").trim().slice(0, 40);
    const paymentReference = String(body.paymentReference || "").trim().slice(0, 140);

    if (!customerPhone || !paymentReference) {
      return NextResponse.json(
        { error: "Phone number and transaction ID are required." },
        { status: 400 }
      );
    }

    const { store } = await getOrCreateDefaultStore();
    const existing = await prisma.order.findFirst({
      where: { id, storeId: store.id },
    });

    if (!existing || existing.customerPhone !== customerPhone) {
      return NextResponse.json({ error: "Order not found." }, { status: 404 });
    }

    if (existing.paymentChannel === "cod") {
      return NextResponse.json(
        { error: "Cash on Delivery orders do not need a transaction ID." },
        { status: 400 }
      );
    }

    if (existing.paymentStatus === "Paid" || existing.paymentStatus === "Refunded") {
      return NextResponse.json(
        { error: "This payment is already confirmed. Contact the seller if you need help." },
        { status: 400 }
      );
    }

    const order = await prisma.order.update({
      where: { id: existing.id },
      data: { paymentReference },
    });

    return NextResponse.json({ order });
  } catch (err) {
    console.error("save order reference error", err);
    return NextResponse.json({ error: "Could not save the transaction ID." }, { status: 500 });
  }
}
