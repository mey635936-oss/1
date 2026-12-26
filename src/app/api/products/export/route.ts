import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getOrCreateDefaultStore } from "@/lib/store";
import { getSessionUser, unauthorized } from "@/lib/api-auth";
import { buildExport } from "@/lib/product-csv";

export const dynamic = "force-dynamic";

const FORMATS = ["shopify", "daraz", "zorith"] as const;
type ExportFormat = (typeof FORMATS)[number];

export async function GET(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return unauthorized();

  const requested = (req.nextUrl.searchParams.get("format") || "shopify").toLowerCase();
  if (!FORMATS.includes(requested as ExportFormat)) {
    return NextResponse.json(
      { error: "Unknown export format. Use shopify, daraz or zorith." },
      { status: 400 }
    );
  }
  const format = requested as ExportFormat;

  try {
    const { store } = await getOrCreateDefaultStore();
    const products = await prisma.product.findMany({
      where: { storeId: store.id },
      orderBy: { createdAt: "desc" },
    });

    const csv = buildExport(format, products);
    const date = new Date().toISOString().slice(0, 10);

    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="zorith-products-${format}-${date}.csv"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    console.error("product export error", err);
    return NextResponse.json({ error: "Export failed. Please try again." }, { status: 500 });
  }
}
