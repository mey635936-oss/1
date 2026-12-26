export const PAYMENT_METHOD_TYPES = ["easypaisa", "jazzcash", "bank", "paypal", "other"] as const;
export type PaymentMethodType = (typeof PAYMENT_METHOD_TYPES)[number];

export const PAYMENT_TYPE_LABELS: Record<PaymentMethodType, string> = {
  easypaisa: "EasyPaisa",
  jazzcash: "JazzCash",
  bank: "Bank account",
  paypal: "PayPal",
  other: "Other online payment",
};

export type PaymentMethodInput = {
  type: PaymentMethodType;
  label: string;
  accountName: string;
  accountNumber: string;
  bankName: string | null;
  country: string | null;
  instructions: string;
  isActive: boolean;
};

function text(value: unknown, max: number): string {
  return String(value ?? "").trim().slice(0, max);
}

/**
 * Validate and normalise a seller payment method.
 * These details are shown to customers at checkout, so they are deliberately
 * account details only - never a PIN, password, OTP or card CVV.
 */
export function parsePaymentMethodInput(
  body: unknown
): { ok: true; data: PaymentMethodInput } | { ok: false; error: string } {
  const raw = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;

  const type = text(raw.type, 30).toLowerCase() as PaymentMethodType;
  if (!PAYMENT_METHOD_TYPES.includes(type)) {
    return { ok: false, error: "Choose a valid payment method type." };
  }

  const label = text(raw.label, 80);
  const accountName = text(raw.accountName, 120);
  const accountNumber = text(raw.accountNumber, 140);
  const bankName = text(raw.bankName, 120);
  const country = text(raw.country, 80);
  const instructions = text(raw.instructions, 500);

  if (!label) return { ok: false, error: "Enter a display name (for example: Meezan Bank)." };
  if (!accountName) return { ok: false, error: "Enter the account holder name." };
  if (!accountNumber) {
    return {
      ok: false,
      error: "Enter the account number, IBAN, wallet number or PayPal email.",
    };
  }

  return {
    ok: true,
    data: {
      type,
      label,
      accountName,
      accountNumber,
      bankName: bankName || null,
      country: country || null,
      instructions,
      isActive: raw.isActive === undefined ? true : Boolean(raw.isActive),
    },
  };
}
