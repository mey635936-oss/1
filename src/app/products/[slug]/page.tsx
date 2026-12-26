import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Check, Lock, ShieldCheck, Truck } from "lucide-react";
import { prisma } from "@/lib/prisma";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const product = await prisma.product.findFirst({
    where: { seoSlug: slug, status: { in: ["Active", "Unlisted"] } },
  });
  if (!product) return { title: "Product Not Found" };
  return {
    title: product.seoTitle || `${product.title} | Zorith Commerce`,
    description: product.seoDesc || product.description,
  };
}

function parseMedia(value: string): string[] {
  try {
    const parsed = JSON.parse(value || "[]");
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is string => typeof item === "string");
  } catch {
    return [];
  }
}

export default async function ProductPublicPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const product = await prisma.product.findFirst({
    where: { seoSlug: slug, status: { in: ["Active", "Unlisted"] } },
  });

  if (!product) {
    notFound();
  }

  const media = parseMedia(product.mediaJson);
  const images = media.filter((item) => /^https?:\/\//i.test(item));
  const isOutOfStock = product.outOfStock || product.stock <= 0;
  const hasDiscount = product.comparePrice !== null && product.comparePrice > product.price;

  return (
    <div className="min-h-screen bg-[var(--background)] text-[var(--foreground)]">
      <header className="border-b border-[var(--border)] bg-[var(--card)]">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-2 font-bold tracking-tight text-sm">
            <span className="w-7 h-7 rounded-lg bg-[var(--primary)] text-[var(--primary-foreground)] flex items-center justify-center text-[11px]">
              Z
            </span>
            Zorith Commerce
          </Link>
          <Link
            href={`/checkout?product=${encodeURIComponent(product.seoSlug)}`}
            className="text-xs font-semibold px-3 py-2 rounded-lg bg-[var(--primary)] text-[var(--primary-foreground)]"
          >
            Buy now
          </Link>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-10">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Back to store
        </Link>

        <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-8 items-start">
          <div className="space-y-3">
            <div className="aspect-square rounded-2xl bg-[var(--card)] border border-[var(--border)] overflow-hidden flex items-center justify-center">
              {images[0] ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={images[0]} alt={product.title} className="w-full h-full object-cover" />
              ) : (
                <span className="text-xs text-[var(--muted-foreground)]">Product image</span>
              )}
            </div>
            {images.length > 1 && (
              <div className="grid grid-cols-4 gap-2">
                {images.slice(0, 8).map((image, index) => (
                  <div
                    key={index}
                    className="aspect-square rounded-xl bg-[var(--card)] border border-[var(--border)] overflow-hidden"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={image} alt={`${product.title} ${index + 1}`} className="w-full h-full object-cover" />
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="px-2 py-0.5 rounded-full bg-[var(--content)] border border-[var(--border)] font-medium">
                {product.category}
              </span>
              {product.sku && (
                <span className="text-[var(--muted-foreground)] font-mono">{product.sku}</span>
              )}
              {isOutOfStock && (
                <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[var(--content)] border border-[var(--warning)] text-[var(--warning)]">
                  Out of stock
                </span>
              )}
            </div>

            <h1 className="text-2xl font-bold leading-tight">{product.title}</h1>

            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-bold">${product.price.toFixed(2)}</span>
              {hasDiscount && (
                <span className="text-sm line-through text-[var(--muted-foreground)]">
                  ${(product.comparePrice as number).toFixed(2)}
                </span>
              )}
            </div>

            <p className="text-sm text-[var(--muted-foreground)] leading-relaxed">
              {product.description || "No description provided."}
            </p>

            {isOutOfStock ? (
              <div className="p-4 rounded-xl border border-[var(--warning)]/40 bg-[var(--warning)]/10 text-xs font-semibold text-[var(--warning)]">
                This item is currently unavailable. Please check back later.
              </div>
            ) : (
              <Link
                href={`/checkout?product=${encodeURIComponent(product.seoSlug)}`}
                className="flex items-center justify-center gap-2 w-full py-3 rounded-xl bg-[var(--primary)] text-[var(--primary-foreground)] text-sm font-bold shadow-sm hover:opacity-90 transition"
              >
                <Lock className="w-4 h-4" /> Buy now
              </Link>
            )}

            <div className="grid grid-cols-1 gap-3 pt-2 text-[11px]">
              <div className="flex items-start gap-2 p-3 rounded-xl bg-[var(--card)] border border-[var(--border)]">
                <ShieldCheck className="w-4 h-4 text-[var(--success)] shrink-0 mt-0.5" />
                <div>
                  <div className="font-semibold">Pay directly to the seller</div>
                  <div className="text-[var(--muted-foreground)]">
                    EasyPaisa, JazzCash, bank transfer and PayPal details are shown on the checkout page.
                  </div>
                </div>
              </div>
              <div className="flex items-start gap-2 p-3 rounded-xl bg-[var(--card)] border border-[var(--border)]">
                <Truck className="w-4 h-4 text-[var(--primary)] shrink-0 mt-0.5" />
                <div>
                  <div className="font-semibold">Delivery details confirmed by phone</div>
                  <div className="text-[var(--muted-foreground)]">
                    The seller contacts you after checkout to confirm payment and delivery.
                  </div>
                </div>
              </div>
              <div className="flex items-start gap-2 p-3 rounded-xl bg-[var(--card)] border border-[var(--border)]">
                <Check className="w-4 h-4 text-[var(--success)] shrink-0 mt-0.5" />
                <div>
                  <div className="font-semibold">Your order is saved securely</div>
                  <div className="text-[var(--muted-foreground)]">
                    Only your delivery details and transaction ID are stored. Never share your PIN or password.
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
