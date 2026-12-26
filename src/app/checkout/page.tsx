import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Lock } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { getOrCreateDefaultStore } from "@/lib/store";
import CheckoutForm, { type PaymentMethodView } from "@/components/CheckoutForm";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Secure Checkout | Zorith Commerce",
  description: "Enter your delivery details and choose Cash on Delivery or online payment.",
};

function parseMedia(value: string): string[] {
  try {
    const parsed = JSON.parse(value || "[]");
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is string => typeof item === "string");
  } catch {
    return [];
  }
}

export default async function CheckoutPage({
  searchParams,
}: {
  searchParams: Promise<{ product?: string }>;
}) {
  const { product: slug } = await searchParams;

  if (!slug) {
    return (
      <div className="min-h-screen bg-[var(--background)] text-[var(--foreground)] flex items-center justify-center p-6">
        <div className="max-w-md w-full text-center space-y-4 p-8 rounded-2xl bg-[var(--card)] border border-[var(--border)]">
          <div className="text-lg font-bold">Your cart is empty</div>
          <p className="text-xs text-[var(--muted-foreground)]">
            Open a product page and choose Buy now to start checkout.
          </p>
          <Link
            href="/"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[var(--primary)] text-[var(--primary-foreground)] text-xs font-semibold"
          >
            <ArrowLeft className="w-4 h-4" /> Go to store
          </Link>
        </div>
      </div>
    );
  }

  const product = await prisma.product.findFirst({
    where: { seoSlug: slug, status: { in: ["Active", "Unlisted"] } },
  });

  if (!product) notFound();

  const { store } = await getOrCreateDefaultStore();
  const methods = await prisma.paymentMethod.findMany({
    where: { storeId: store.id, isActive: true },
    orderBy: { createdAt: "asc" },
  });

  const paymentMethods: PaymentMethodView[] = methods.map((method: any) => ({
    id: method.id,
    type: method.type,
    label: method.label,
    accountName: method.accountName,
    accountNumber: method.accountNumber,
    bankName: method.bankName,
    country: method.country,
    instructions: method.instructions,
  }));

  const media = parseMedia(product.mediaJson);
  const image = media.find((item) => /^https?:\/\//i.test(item)) || null;
  const isOutOfStock = product.outOfStock || product.stock <= 0;
  const hasDiscount = product.comparePrice !== null && product.comparePrice > product.price;

  return (
    <div className="min-h-screen bg-[var(--background)] text-[var(--foreground)]">
      <header className="border-b border-[var(--border)] bg-[var(--card)]">
        <div className="max-w-2xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-2 font-bold tracking-tight text-sm">
            <span className="w-7 h-7 rounded-lg bg-[var(--primary)] text-[var(--primary-foreground)] flex items-center justify-center text-[11px]">
              Z
            </span>
            Zorith Commerce
          </Link>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[var(--success)]">
            <Lock className="w-3.5 h-3.5" /> Secure
          </span>
        </div>
      </header>

      <main className="max-w-2xl mx-auto px-4 sm:px-6 py-5 sm:py-8 space-y-4">
        <div>
          <Link
            href={`/products/${product.seoSlug}`}
            className="inline-flex items-center gap-1.5 text-xs text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to product
          </Link>
          <h1 className="mt-1.5 text-xl sm:text-2xl font-bold tracking-tight">Checkout</h1>
          <p className="text-xs text-[var(--muted-foreground)]">
            Order from {store.name}. Cash on Delivery is available.
          </p>
        </div>

        <div className="flex items-center gap-3 p-3 rounded-2xl bg-[var(--card)] border border-[var(--border)]">
          <div className="w-16 h-16 rounded-xl bg-[var(--content)] overflow-hidden shrink-0 flex items-center justify-center">
            {image ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={image} alt={product.title} className="w-full h-full object-cover" />
            ) : (
              <span className="text-[9px] text-[var(--muted-foreground)]">No image</span>
            )}
          </div>
          <div className="min-w-0 flex-1">
            <div className="font-semibold text-sm leading-snug line-clamp-2">{product.title}</div>
            <div className="text-[11px] text-[var(--muted-foreground)]">
              {product.category}
              {product.sku ? ` · ${product.sku}` : ""}
            </div>
            <div className="flex items-baseline gap-2 mt-0.5">
              <span className="font-bold">${product.price.toFixed(2)}</span>
              {hasDiscount && (
                <span className="text-[11px] line-through text-[var(--muted-foreground)]">
                  ${(product.comparePrice as number).toFixed(2)}
                </span>
              )}
            </div>
          </div>
        </div>

        <CheckoutForm
          product={{ id: product.id, title: product.title, sku: product.sku, price: product.price }}
          disabled={isOutOfStock}
          paymentMethods={paymentMethods}
          storeName={store.name}
        />

        <p className="text-center text-[10px] text-[var(--muted-foreground)] flex items-center justify-center gap-1.5 pb-4">
          <Lock className="w-3 h-3" /> Your details are only shared with {store.name}.
        </p>
      </main>
    </div>
  );
}
