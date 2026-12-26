"use client";

import { useState } from "react";
import {
  AlertCircle,
  Banknote,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  Landmark,
  Loader2,
  Lock,
  ShieldCheck,
  Wallet,
} from "lucide-react";

export type PaymentMethodView = {
  id: string;
  type: string;
  label: string;
  accountName: string;
  accountNumber: string;
  bankName?: string | null;
  country?: string | null;
  instructions: string;
};

type PlacedOrder = {
  id: string;
  orderNumber: string;
  total: number;
  paymentStatus: string;
  paymentChannel?: string | null;
  paymentMethodLabel?: string | null;
  paymentMethodDetails?: string | null;
  paymentReference?: string | null;
};

const TYPE_LABELS: Record<string, string> = {
  easypaisa: "EasyPaisa",
  jazzcash: "JazzCash",
  bank: "Bank account",
  paypal: "PayPal",
  other: "Other",
};

function formatMoney(value: number) {
  return `$${Number(value || 0).toFixed(2)}`;
}

function readDetails(value: string | null | undefined): PaymentMethodView | null {
  if (!value) return null;
  try {
    const parsed = JSON.parse(value);
    if (parsed && typeof parsed === "object") return parsed as PaymentMethodView;
  } catch {
    // Ignore malformed snapshots.
  }
  return null;
}

function AccountDetails({ method }: { method: PaymentMethodView }) {
  return (
    <div className="rounded-xl bg-[var(--content)] border border-[var(--border)] p-3 space-y-1.5 text-[11px]">
      <div className="font-semibold">
        {method.label}
        <span className="ml-2 text-[10px] font-medium uppercase tracking-wide text-[var(--muted-foreground)]">
          {TYPE_LABELS[method.type] || "Online"}
        </span>
      </div>
      <div className="flex justify-between gap-3">
        <span className="text-[var(--muted-foreground)]">Account name</span>
        <span className="font-medium text-right">{method.accountName}</span>
      </div>
      <div className="flex justify-between gap-3">
        <span className="text-[var(--muted-foreground)]">Account / number</span>
        <span className="font-mono font-semibold text-right break-all">{method.accountNumber}</span>
      </div>
      {method.bankName && (
        <div className="flex justify-between gap-3">
          <span className="text-[var(--muted-foreground)]">Bank</span>
          <span className="text-right">{method.bankName}</span>
        </div>
      )}
      {method.country && (
        <div className="flex justify-between gap-3">
          <span className="text-[var(--muted-foreground)]">Country</span>
          <span className="text-right">{method.country}</span>
        </div>
      )}
      {method.instructions && (
        <div className="pt-1.5 border-t border-[var(--border)] text-[var(--muted-foreground)]">
          {method.instructions}
        </div>
      )}
    </div>
  );
}

export default function CheckoutForm({
  product,
  disabled,
  paymentMethods,
  storeName,
}: {
  product: { id: string; title: string; sku: string; price: number };
  disabled: boolean;
  paymentMethods: PaymentMethodView[];
  storeName: string;
}) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [email, setEmail] = useState("");
  const [qty, setQty] = useState(1);

  const [choice, setChoice] = useState("cod");
  const [payToMethodId, setPayToMethodId] = useState(paymentMethods[0]?.id || "");
  const [customerBank, setCustomerBank] = useState("");

  const [status, setStatus] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [placed, setPlaced] = useState<PlacedOrder | null>(null);
  const [copied, setCopied] = useState(false);
  const [referenceInput, setReferenceInput] = useState("");
  const [savingReference, setSavingReference] = useState(false);
  const [referenceError, setReferenceError] = useState<string | null>(null);
  const [referenceSaved, setReferenceSaved] = useState<string | null>(null);

  const total = product.price * qty;
  const isCod = choice === "cod";
  const isOther = choice === "other";

  const selectedMethod = isOther
    ? paymentMethods.find((method) => method.id === payToMethodId) || null
    : paymentMethods.find((method) => method.id === choice) || null;

  const placedMethod = placed ? readDetails(placed.paymentMethodDetails) : null;
  const placedIsCod = placed?.paymentChannel === "cod";

  async function copyAccount(value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard may be blocked; the account number is still visible.
    }
  }

  async function handleOrder(e: React.FormEvent) {
    e.preventDefault();
    if (disabled) return;

    if (isOther && !customerBank.trim()) {
      setStatus("Enter the name of your bank or payment app.");
      return;
    }
    if (isOther && !payToMethodId) {
      setStatus("Choose the account you are paying to.");
      return;
    }
    if (!isCod && !isOther && !selectedMethod) {
      setStatus("Please choose a payment method.");
      return;
    }

    setLoading(true);
    setStatus(null);

    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerName: name,
          customerPhone: phone,
          customerAddress: address,
          customerEmail: email || null,
          paymentChannel: isCod ? "cod" : isOther ? "other" : "online",
          paymentMethodId: isCod ? null : isOther ? payToMethodId : choice,
          customerBankName: isOther ? customerBank.trim() : null,
          items: [{ sku: product.sku, qty }],
        }),
      });
      const data = await res.json();

      if (!res.ok) {
        setStatus(data.error || "Order failed. Please try again.");
        return;
      }

      setPlaced(data.order);
      setStatus(null);
    } catch {
      setStatus("Network error placing order. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  async function saveReference(e: React.FormEvent) {
    e.preventDefault();
    if (!placed) return;

    const value = referenceInput.trim();
    if (!value) {
      setReferenceError("Enter the transaction ID.");
      return;
    }

    setSavingReference(true);
    setReferenceError(null);
    setReferenceSaved(null);

    try {
      const res = await fetch(`/api/orders/${placed.id}/reference`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ customerPhone: phone, paymentReference: value }),
      });
      const data = await res.json();

      if (!res.ok) {
        setReferenceError(data.error || "Could not save the transaction ID.");
        return;
      }

      setPlaced((prev) =>
        prev ? { ...prev, paymentReference: data.order?.paymentReference || value } : prev
      );
      setReferenceSaved(value);
      setReferenceInput("");
    } catch {
      setReferenceError("Network error. Please try again.");
    } finally {
      setSavingReference(false);
    }
  }

  if (disabled) {
    return (
      <div className="p-4 rounded-xl border border-[var(--warning)]/40 bg-[var(--warning)]/10 text-xs font-semibold text-[var(--warning)]">
        This item is out of stock and cannot be purchased right now.
      </div>
    );
  }

  if (placed) {
    return (
      <div className="space-y-4 text-xs">
        <div className="p-5 rounded-2xl border border-[var(--success)]/40 bg-[var(--success)]/10 space-y-2">
          <div className="flex items-center gap-2 text-sm font-bold text-[var(--success)]">
            <CheckCircle2 className="w-5 h-5" />
            Order placed
          </div>
          <p className="text-[var(--muted-foreground)]">
            Your order <span className="font-mono font-semibold">#{placed.orderNumber}</span> was sent to{" "}
            {storeName}. Total: <strong>{formatMoney(placed.total)}</strong>.
          </p>
        </div>

        <div className="p-5 rounded-2xl border border-[var(--border)] bg-[var(--card)] space-y-3">
          <div className="flex items-center gap-2 font-semibold">
            {placedIsCod ? <Banknote className="w-4 h-4 text-[var(--primary)]" /> : <Wallet className="w-4 h-4 text-[var(--primary)]" />}
            {placedIsCod ? "Cash on Delivery" : "Payment details"}
          </div>

          {placedIsCod ? (
            <div className="text-[var(--muted-foreground)]">
              Pay <strong className="text-[var(--foreground)]">{formatMoney(placed.total)}</strong> in cash when
              your order arrives. The seller will contact you on{" "}
              <strong className="text-[var(--foreground)]">{phone || "your phone number"}</strong> to confirm
              delivery.
            </div>
          ) : placedMethod ? (
            <>
              <div className="text-[var(--muted-foreground)]">
                Send <strong className="text-[var(--foreground)]">{formatMoney(placed.total)}</strong> to the
                seller account below.
              </div>
              <AccountDetails method={placedMethod} />
              <button
                type="button"
                onClick={() => copyAccount(placedMethod.accountNumber)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[var(--border)] font-semibold hover:bg-[var(--content)] transition"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-[var(--success)]" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? "Copied" : "Copy account number"}
              </button>
            </>
          ) : null}

          {!placedIsCod && placedMethod && (
            <form onSubmit={saveReference} className="space-y-2 border-t border-[var(--border)] pt-3">
              <label className="space-y-1 block">
                <span className="font-semibold">Transaction ID / sender number</span>
                <div className="flex gap-2">
                  <input
                    value={referenceInput}
                    onChange={(e) => setReferenceInput(e.target.value)}
                    placeholder="Add after sending payment"
                    maxLength={140}
                    className="flex-1 min-w-0 px-3 py-2 rounded-lg bg-[var(--content)] border border-[var(--border)]"
                  />
                  <button
                    type="submit"
                    disabled={savingReference}
                    className="px-3 py-2 rounded-lg bg-[var(--primary)] text-[var(--primary-foreground)] font-semibold disabled:opacity-60"
                  >
                    {savingReference ? "Saving..." : "Save"}
                  </button>
                </div>
              </label>
              {referenceError && <div className="text-[var(--error)]">{referenceError}</div>}
              {referenceSaved && (
                <div className="text-[var(--success)] font-semibold">Transaction ID saved.</div>
              )}
              <p className="text-[10px] text-[var(--muted-foreground)]">
                Send the payment first, then add the transaction ID so the seller can verify it.
              </p>
            </form>
          )}

          <div className="rounded-xl border border-[var(--border)] p-3 space-y-1">
            <div className="flex justify-between gap-3">
              <span className="text-[var(--muted-foreground)]">Payment type</span>
              <span className="font-semibold">
                {placedIsCod ? "Cash on Delivery (COD)" : "Online payment"}
              </span>
            </div>
            <div className="flex justify-between gap-3">
              <span className="text-[var(--muted-foreground)]">Payment status</span>
              <span className="font-semibold text-[var(--warning)]">{placed.paymentStatus}</span>
            </div>
            {placed.paymentReference && (
              <div className="flex justify-between gap-3">
                <span className="text-[var(--muted-foreground)]">Transaction ID</span>
                <span className="font-mono break-all text-right">{placed.paymentReference}</span>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2 text-[10px] text-[var(--muted-foreground)]">
            <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
            Never share your PIN, password or OTP with anyone.
          </div>
        </div>

        <a
          href="/"
          className="inline-flex items-center justify-center w-full py-2.5 rounded-lg border border-[var(--border)] font-semibold hover:bg-[var(--content)] transition"
        >
          Continue shopping
        </a>
      </div>
    );
  }

  const optionClass = (active: boolean) =>
    `block p-3.5 rounded-xl border cursor-pointer transition ${
      active
        ? "border-[var(--primary)] bg-[var(--content)]"
        : "border-[var(--border)] hover:bg-[var(--content)]/60"
    }`;

  return (
    <form onSubmit={handleOrder} className="space-y-4 text-xs">
      {/* 1. Delivery */}
      <section className="p-4 sm:p-5 rounded-2xl bg-[var(--card)] border border-[var(--border)] space-y-3">
        <div className="flex items-center gap-2 font-bold text-sm">
          <span className="w-5 h-5 rounded-full bg-[var(--primary)] text-[var(--primary-foreground)] flex items-center justify-center text-[10px]">
            1
          </span>
          Delivery details
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="space-y-1">
            <span className="font-medium">Full name *</span>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Your full name"
              autoComplete="name"
              className="w-full px-3 py-2 rounded-lg bg-[var(--content)] border border-[var(--border)]"
            />
          </label>
          <label className="space-y-1">
            <span className="font-medium">Phone number *</span>
            <input
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="03xx xxxxxxx"
              autoComplete="tel"
              className="w-full px-3 py-2 rounded-lg bg-[var(--content)] border border-[var(--border)]"
            />
          </label>
        </div>

        <label className="space-y-1 block">
          <span className="font-medium">Address *</span>
          <textarea
            required
            rows={2}
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="House / street, city"
            autoComplete="street-address"
            className="w-full px-3 py-2 rounded-lg bg-[var(--content)] border border-[var(--border)]"
          />
        </label>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="space-y-1">
            <span className="font-medium">Email (optional)</span>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              autoComplete="email"
              className="w-full px-3 py-2 rounded-lg bg-[var(--content)] border border-[var(--border)]"
            />
          </label>
          <label className="space-y-1">
            <span className="font-medium">Quantity</span>
            <input
              type="number"
              min={1}
              max={99}
              value={qty}
              onChange={(e) => setQty(Math.min(99, Math.max(1, Number(e.target.value) || 1)))}
              className="w-full px-3 py-2 rounded-lg bg-[var(--content)] border border-[var(--border)]"
            />
          </label>
        </div>
      </section>

      {/* 2. Payment */}
      <section className="p-4 sm:p-5 rounded-2xl bg-[var(--card)] border border-[var(--border)] space-y-3">
        <div className="flex items-center gap-2 font-bold text-sm">
          <span className="w-5 h-5 rounded-full bg-[var(--primary)] text-[var(--primary-foreground)] flex items-center justify-center text-[10px]">
            2
          </span>
          Payment
        </div>

        <label className={optionClass(isCod)}>
          <div className="flex items-start gap-2.5">
            <input
              type="radio"
              name="paymentChoice"
              checked={isCod}
              onChange={() => setChoice("cod")}
              className="mt-0.5 accent-[var(--primary)]"
            />
            <div className="flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <Banknote className="w-4 h-4 text-[var(--primary)]" />
                <span className="font-semibold">Cash on Delivery</span>
                <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wide bg-[var(--card)] border border-[var(--border)] text-[var(--muted-foreground)]">
                  COD
                </span>
              </div>
              <div className="mt-0.5 text-[var(--muted-foreground)]">
                Pay in cash when your order arrives. No online payment needed.
              </div>
            </div>
          </div>
        </label>

        {paymentMethods.map((method) => {
          const active = choice === method.id;
          return (
            <div key={method.id} className="space-y-2">
              <label className={optionClass(active)}>
                <div className="flex items-start gap-2.5">
                  <input
                    type="radio"
                    name="paymentChoice"
                    checked={active}
                    onChange={() => setChoice(method.id)}
                    className="mt-0.5 accent-[var(--primary)]"
                  />
                  <div className="flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      {method.type === "bank" || method.type === "paypal" ? (
                        <Landmark className="w-4 h-4 text-[var(--primary)]" />
                      ) : (
                        <Wallet className="w-4 h-4 text-[var(--primary)]" />
                      )}
                      <span className="font-semibold">{method.label}</span>
                      <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wide bg-[var(--card)] border border-[var(--border)] text-[var(--muted-foreground)]">
                        {TYPE_LABELS[method.type] || "Online"}
                      </span>
                    </div>
                    <div className="mt-0.5 text-[var(--muted-foreground)]">
                      {method.type === "bank" && method.bankName
                        ? `${method.bankName} · payment details shown after you place the order.`
                        : "Payment details shown after you place the order."}
                    </div>
                  </div>
                </div>
              </label>
            </div>
          );
        })}

        {paymentMethods.length > 0 && (
          <div className="space-y-2">
            <label className={optionClass(isOther)}>
              <div className="flex items-start gap-2.5">
                <input
                  type="radio"
                  name="paymentChoice"
                  checked={isOther}
                  onChange={() => setChoice("other")}
                  className="mt-0.5 accent-[var(--primary)]"
                />
                <div className="flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <CreditCard className="w-4 h-4 text-[var(--primary)]" />
                    <span className="font-semibold">Other bank / wallet</span>
                  </div>
                  <div className="mt-0.5 text-[var(--muted-foreground)]">
                    Pay from your own banking app. Tell us which bank you used and add the transaction ID.
                  </div>
                </div>
              </div>
            </label>

            {isOther && (
              <div className="ml-6 space-y-2.5">
                <label className="space-y-1 block">
                  <span className="font-medium">Your bank or wallet name *</span>
                  <input
                    required
                    value={customerBank}
                    onChange={(e) => setCustomerBank(e.target.value)}
                    placeholder="e.g. HBL, UBL, Wise, Revolut"
                    maxLength={80}
                    className="w-full px-3 py-2 rounded-lg bg-[var(--content)] border border-[var(--border)]"
                  />
                </label>

                <label className="space-y-1 block">
                  <span className="font-medium">Pay to *</span>
                  <select
                    value={payToMethodId}
                    onChange={(e) => setPayToMethodId(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-[var(--content)] border border-[var(--border)]"
                  >
                    {paymentMethods.map((method) => (
                      <option key={method.id} value={method.id}>
                        {method.label}
                      </option>
                    ))}
                  </select>
                </label>

                {selectedMethod && (
                  <div className="p-3 rounded-xl bg-[var(--content)] border border-[var(--border)] text-[var(--muted-foreground)]">
                    Seller account: <strong className="text-[var(--foreground)]">{selectedMethod.label}</strong>.
                    Full account details will appear after you place the order.
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {paymentMethods.length === 0 && (
          <div className="p-3 rounded-xl border border-[var(--border)] bg-[var(--content)] text-[var(--muted-foreground)]">
            Online payment is not set up yet by this store. You can still use Cash on Delivery.
          </div>
        )}

        <div className="flex items-start gap-2 p-3 rounded-xl bg-[var(--content)] border border-[var(--border)] text-[10px] text-[var(--muted-foreground)]">
          <ShieldCheck className="w-4 h-4 shrink-0 text-[var(--success)]" />
          <span>
            This page only asks for delivery details and a transaction ID. Never enter your card number, PIN,
            password or OTP. Full seller account details are shown after you place the order.
          </span>
        </div>
      </section>

      {/* 3. Place order */}
      <div className="flex items-center justify-between gap-3 p-4 rounded-2xl bg-[var(--card)] border border-[var(--border)]">
        <div>
          <div className="text-[10px] uppercase tracking-wide text-[var(--muted-foreground)]">Total</div>
          <div className="text-lg font-bold">{formatMoney(total)}</div>
        </div>
        <button
          type="submit"
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[var(--primary)] text-[var(--primary-foreground)] font-bold shadow-sm hover:opacity-90 transition disabled:opacity-60"
        >
          {loading ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" /> Placing...
            </>
          ) : (
            <>
              <Lock className="w-4 h-4" /> Place order
            </>
          )}
        </button>
      </div>

      {status && (
        <div className="flex items-start gap-2 p-3 rounded-xl border border-[var(--error)]/40 bg-[var(--error)]/10 text-[var(--error)]">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{status}</span>
        </div>
      )}
    </form>
  );
}
