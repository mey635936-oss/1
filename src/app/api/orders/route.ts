import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getOrCreateDefaultStore } from "@/lib/store";
import { clientIp, forbiddenOrigin, getSessionUser, isSameOrigin, unauthorized } from "@/lib/api-auth";
import { rateLimit } from "@/lib/rate-limit";

export async function GET() {
  const user = await getSessionUser();
  if (!user) return unauthorized();

  const { store } = await getOrCreateDefaultStore();
  const orders = await prisma.order.findMany({
    where: { storeId: store.id },
    orderBy: { createdAt: "desc" },
  });
  return NextResponse.json({ orders });
}

// Public endpoint: customers place orders from the storefront.
export async function POST(req: NextRequest) {
  try {
    if (!isSameOrigin(req)) return forbiddenOrigin();

    const limit = rateLimit(`order:${clientIp(req)}`, 20, 60 * 60 * 1000);
    if (!limit.ok) {
      return NextResponse.json(
        { error: `Too many orders. Try again in ${limit.retryAfter} seconds.` },
        { status: 429 }
      );
    }

    const body = await req.json();
    const { store } = await getOrCreateDefaultStore();

    const customerName = String(body.customerName || "").trim().slice(0, 120);
    const customerPhone = String(body.customerPhone || "").trim().slice(0, 40);
    const customerAddress = String(body.customerAddress || "").trim().slice(0, 400);
    const customerEmail = body.customerEmail
      ? String(body.customerEmail).trim().slice(0, 200)
      : null;

    if (!customerName || !customerPhone || !customerAddress) {
      return NextResponse.json(
        { error: "Customer Name, Phone Number, and Shipping Address are required." },
        { status: 400 }
      );
    }

    // COD needs no account. Online/other payments use the seller's saved
    // account details. Customers enter a transaction id only - never a PIN,
    // password, OTP or card number.
    const requestedChannel = String(body.paymentChannel || "").trim().toLowerCase();
    const paymentMethodId = body.paymentMethodId
      ? String(body.paymentMethodId).trim().slice(0, 100)
      : null;
    const customerBankName = body.customerBankName
      ? String(body.customerBankName).trim().slice(0, 80)
      : null;
    const paymentReference =
      body.paymentReference ? String(body.paymentReference).trim().slice(0, 140) : null;

    let paymentChannel: "cod" | "online" | "other" = ["cod", "online", "other"].includes(
      requestedChannel
    )
      ? (requestedChannel as "cod" | "online" | "other")
      : paymentMethodId
        ? "online"
        : "cod";

    let paymentMethod = null;
    let paymentMethodLabel: string | null = null;
    let paymentMethodDetails: string | null = null;
    let savedReference: string | null = null;

    if (paymentChannel === "cod") {
      paymentMethodLabel = "Cash on Delivery";
    } else {
      if (!paymentMethodId) {
        return NextResponse.json(
          { error: "Choose a payment account to continue." },
          { status: 400 }
        );
      }
      if (paymentChannel === "other" && !customerBankName) {
        return NextResponse.json(
          { error: "Enter the name of your bank or payment app." },
          { status: 400 }
        );
      }

      paymentMethod = await prisma.paymentMethod.findFirst({
        where: { id: paymentMethodId, storeId: store.id, isActive: true },
      });
      if (!paymentMethod) {
        return NextResponse.json(
          { error: "The selected payment method is no longer available. Please choose another." },
          { status: 400 }
        );
      }

      paymentMethodLabel = paymentMethod.label;
      paymentMethodDetails = JSON.stringify({
        type: paymentMethod.type,
        label: paymentMethod.label,
        accountName: paymentMethod.accountName,
        accountNumber: paymentMethod.accountNumber,
        bankName: paymentMethod.bankName,
        country: paymentMethod.country,
        instructions: paymentMethod.instructions,
        ...(paymentChannel === "other" && customerBankName
          ? { customerBankName }
          : {}),
      });
      savedReference = paymentReference;
    }

    const rawItems = Array.isArray(body.items) ? body.items.slice(0, 20) : [];
    if (rawItems.length === 0) {
      return NextResponse.json({ error: "Your cart is empty." }, { status: 400 });
    }

    const skus = rawItems
      .map((it: { sku?: unknown }) => String(it.sku || "").trim())
      .filter(Boolean);

    const dbProducts = skus.length
      ? await prisma.product.findMany({
          where: { storeId: store.id, sku: { in: skus } },
        })
      : [];

    const bySku = new Map<string, any>(dbProducts.map((p: any) => [p.sku, p]));
    const items: Array<{ title: string; sku: string; qty: number; price: number }> = [];

    for (const it of rawItems as Array<{ sku?: unknown; qty?: unknown }>) {
      const sku = String(it.sku || "").trim();
      const product = bySku.get(sku);
      if (!product) {
        return NextResponse.json(
          { error: "One or more items are no longer available." },
          { status: 400 }
        );
      }
      const qty = Math.min(99, Math.max(1, Math.floor(Number(it.qty) || 1)));
      // Always use the database price, never the price sent by the browser.
      items.push({ title: product.title, sku: product.sku, qty, price: product.price });
    }

    const total = items.reduce((sum, it) => sum + it.qty * it.price, 0);

    const order = await prisma.order.create({
      data: {
        orderNumber: `ZRT-${Math.floor(1000 + Math.random() * 9000)}`,
        storeId: store.id,
        customerName,
        customerPhone,
        customerAddress,
        customerEmail,
        itemsJson: JSON.stringify(items),
        total,
        paymentStatus: "Pending",
        paymentChannel,
        paymentMethodId: paymentMethod?.id || null,
        paymentMethodLabel,
        paymentMethodDetails,
        paymentReference: savedReference,
        fulfillmentStatus: "Unfulfilled",
      },
    });

    return NextResponse.json({ order }, { status: 201 });
  } catch (err) {
    console.error("create order error", err);
    return NextResponse.json({ error: "Order creation failed." }, { status: 500 });
  }
}
