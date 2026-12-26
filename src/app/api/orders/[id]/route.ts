import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getOrCreateDefaultStore } from "@/lib/store";
import { forbiddenOrigin, getSessionUser, isSameOrigin, unauthorized } from "@/lib/api-auth";

export const dynamic = "force-dynamic";

const PAYMENT_STATUSES = ["Pending", "Paid", "Failed", "Refunded"];
const FULFILLMENT_STATUSES = ["Unfulfilled", "Fulfilled", "Cancelled"];

export async function PATCH(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser();
  if (!user) return unauthorized();
  if (!isSameOrigin(req)) return forbiddenOrigin();

  const { id } = await context.params;

  try {
    const body = await req.json();
    const data: { paymentStatus?: string; fulfillmentStatus?: string } = {};

    if (body.paymentStatus !== undefined) {
      const status = String(body.paymentStatus);
      if (!PAYMENT_STATUSES.includes(status)) {
        return NextResponse.json({ error: "Invalid payment status." }, { status: 400 });
      }
      data.paymentStatus = status;
    }

    if (body.fulfillmentStatus !== undefined) {
      const status = String(body.fulfillmentStatus);
      if (!FULFILLMENT_STATUSES.includes(status)) {
        return NextResponse.json({ error: "Invalid fulfillment status." }, { status: 400 });
      }
      data.fulfillmentStatus = status;
    }

    if (Object.keys(data).length === 0) {
      return NextResponse.json({ error: "Nothing to update." }, { status: 400 });
    }

    const { store } = await getOrCreateDefaultStore();
    const existing = await prisma.order.findFirst({ where: { id, storeId: store.id } });
    if (!existing) {
      return NextResponse.json({ error: "Order not found." }, { status: 404 });
    }

    const order = await prisma.order.update({ where: { id: existing.id }, data });
    return NextResponse.json({ order });
  } catch (err) {
    console.error("update order error", err);
    return NextResponse.json({ error: "Could not update the order." }, { status: 500 });
  }
}
