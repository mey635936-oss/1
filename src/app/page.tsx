"use client";

import { useEffect, useState, type FormEvent } from "react";
import {
  Home,
  Package,
  ShoppingBag,
  Users,
  LayoutTemplate,
  UploadCloud,
  Download,
  Zap,
  ChevronLeft,
  Menu,
  Search,
  LogOut,
  ChevronDown,
  Mail,
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
  ShieldCheck,
  TrendingUp,
  Store,
  Check,
  Loader2,
  AlertCircle,
  Sparkles,
  UserRound,
  Wallet,
  Plus,
  Pencil,
  Trash2,
  Banknote,
  X,
  Landmark,
  CreditCard,
  Globe,
  Smartphone,
} from "lucide-react";

type TabId = "home" | "orders" | "products" | "customers" | "payments" | "themes" | "deploy";
type CsvFormat = "shopify" | "daraz" | "zorith";

interface Product {
  id: string;
  title: string;
  description: string;
  price: number;
  currency: string;
  sku: string;
  stock: number;
  outOfStock: boolean;
  status: "Active" | "Draft" | "Unlisted";
  category: string;
  mediaJson: string;
  seoTitle: string;
  seoSlug: string;
  seoDesc: string;
  seoKeywords: string;
}

interface Order {
  id: string;
  orderNumber: string;
  customerName: string;
  customerPhone: string;
  customerAddress: string;
  customerEmail?: string | null;
  itemsJson: string;
  total: number;
  paymentStatus: string;
  paymentChannel?: string | null;
  paymentMethodLabel?: string | null;
  paymentMethodDetails?: string | null;
  paymentReference?: string | null;
  fulfillmentStatus: string;
}

interface PaymentMethod {
  id: string;
  type: string;
  label: string;
  accountName: string;
  accountNumber: string;
  bankName?: string | null;
  country?: string | null;
  instructions: string;
  isActive: boolean;
}

const PAYMENT_TYPE_OPTIONS = [
  { value: "easypaisa", label: "EasyPaisa", hint: "Mobile wallet", defaultLabel: "EasyPaisa", icon: Wallet },
  { value: "jazzcash", label: "JazzCash", hint: "Mobile wallet", defaultLabel: "JazzCash", icon: Smartphone },
  { value: "bank", label: "Bank account", hint: "IBAN or account no.", defaultLabel: "Bank transfer", icon: Landmark },
  { value: "paypal", label: "PayPal", hint: "PayPal email", defaultLabel: "PayPal", icon: CreditCard },
  { value: "other", label: "Other", hint: "Any online method", defaultLabel: "Online payment", icon: Globe },
];

function paymentTypeLabel(type: string) {
  return PAYMENT_TYPE_OPTIONS.find((option) => option.value === type)?.label || "Online payment";
}

function readPaymentDetails(value?: string | null): { customerBankName?: string } | null {
  if (!value) return null;
  try {
    const parsed = JSON.parse(value);
    if (parsed && typeof parsed === "object") return parsed as { customerBankName?: string };
  } catch {
    // Ignore malformed snapshots.
  }
  return null;
}

function paymentChannelLabel(channel?: string | null) {
  if (channel === "cod") return "COD";
  if (channel === "other") return "Other bank";
  return "Online";
}

interface ThemeConfig {
  themeName: string;
  deploymentType: string;
  githubRepo?: string | null;
  vercelUrl?: string | null;
  externalUrl?: string | null;
}

interface AuthUser {
  name: string;
  email: string;
}

const initialsOf = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || "")
    .join("");

export default function ZorithAdminPage() {
  const [activeTab, setActiveTab] = useState<TabId>("home");
  const [mobileMenu, setMobileMenu] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  // Session / authentication state (persisted locally)
  const [user, setUser] = useState<AuthUser | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authView, setAuthView] = useState<"signin" | "signup">("signin");
  const [authName, setAuthName] = useState("");
  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authBusy, setAuthBusy] = useState(false);
  const [googleReady, setGoogleReady] = useState<boolean | null>(null);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);

  // Data state (starts at 0 until user lists products or receives orders)
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [themeConfig, setThemeConfig] = useState<ThemeConfig | null>(null);
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethod[]>([]);

  // Product Editor state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showProductForm, setShowProductForm] = useState(false);
  const [productFilter, setProductFilter] = useState<"all" | "Active" | "Draft" | "Unlisted">("all");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [price, setPrice] = useState("");
  const [sku, setSku] = useState("");
  const [stock, setStock] = useState(48);
  const [outOfStock, setOutOfStock] = useState(false);
  const [currency, setCurrency] = useState("PKR");

  const formatPrice = (price: number, currency: string): string => {
    const symbol = currency === "USD" ? "$" : "Rs.";
    return `${symbol}${price.toFixed(2)}`;
  };
  const [status, setStatus] = useState<"Active" | "Draft" | "Unlisted">("Active");
  const [category, setCategory] = useState("Electronics");
  const [media, setMedia] = useState<string[]>([]);
  const [videoUrlInput, setVideoUrlInput] = useState("");
  const [seoTitle, setSeoTitle] = useState("");
  const [seoSlug, setSeoSlug] = useState("");
  const [seoDesc, setSeoDesc] = useState("");
  const [seoKeywords, setSeoKeywords] = useState<Array<{ kw: string; intent: string }>>([]);
  const [seoModelUsed, setSeoModelUsed] = useState<string | null>(null);
  const [showManualSeo, setShowManualSeo] = useState(false);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);

  // CSV import / export state
  const [importExportOpen, setImportExportOpen] = useState(false);
  const [importExportMode, setImportExportMode] = useState<"import" | "export">("import");
  const [csvFormat, setCsvFormat] = useState<CsvFormat>("shopify");
  const [importing, setImporting] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const [importResult, setImportResult] = useState<{
    created: number;
    updated: number;
    skipped: number;
    total: number;
    errors?: string[];
  } | null>(null);

  // Theme & Deploy state
  const [themeZipFile, setThemeZipFile] = useState<File | null>(null);
  const [githubConnected, setGithubConnected] = useState(false);
  const [externalUrlInput, setExternalUrlInput] = useState("");
  const [deployLog, setDeployLog] = useState<string[]>([]);

  // Payment methods (seller payout accounts)
  const [showPaymentForm, setShowPaymentForm] = useState(false);
  const [editingPaymentId, setEditingPaymentId] = useState<string | null>(null);
  const [pmType, setPmType] = useState("easypaisa");
  const [pmLabel, setPmLabel] = useState("");
  const [pmAccountName, setPmAccountName] = useState("");
  const [pmAccountNumber, setPmAccountNumber] = useState("");
  const [pmBankName, setPmBankName] = useState("");
  const [pmCountry, setPmCountry] = useState("");
  const [pmInstructions, setPmInstructions] = useState("");
  const [pmActive, setPmActive] = useState(true);
  const [pmSaving, setPmSaving] = useState(false);

  // Auth & 4-Letter Recovery Modal state
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authMode, setAuthMode] = useState<"login" | "forgot">("login");
  const [recoveryEmail, setRecoveryEmail] = useState("");
  const [recoverySent, setRecoverySent] = useState(false);
  const [recoveryCodeInput, setRecoveryCodeInput] = useState("");
  const [newPasswordInput, setNewPasswordInput] = useState("");

  function notify(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 3200);
  }

  async function refreshAll() {
    try {
      const [pRes, oRes, tRes, payRes] = await Promise.all([
        fetch("/api/products"),
        fetch("/api/orders"),
        fetch("/api/themes/deploy"),
        fetch("/api/payments"),
      ]);
      if (pRes.ok) {
        const d = await pRes.json();
        setProducts(d.products || []);
      }
      if (oRes.ok) {
        const d = await oRes.json();
        setOrders(d.orders || []);
        if (d.orders?.length && !selectedOrder) setSelectedOrder(d.orders[0]);
      }
      if (tRes.ok) {
        const d = await tRes.json();
        if (d.theme) setThemeConfig(d.theme);
      }
      if (payRes.ok) {
        const d = await payRes.json();
        setPaymentMethods(d.paymentMethods || []);
      }
    } catch {
      // Ignore initial fetch errors during cold start
    }
  }

  async function refreshPayments() {
    try {
      const res = await fetch("/api/payments");
      if (res.ok) {
        const data = await res.json();
        setPaymentMethods(data.paymentMethods || []);
      }
    } catch {
      // Keep the last known list if refresh fails.
    }
  }

  useEffect(() => {
    if (user) refreshAll();
  }, [user]);

  // Keep the payment dialog focused: Escape closes it and the page behind
  // it does not scroll while it is open.
  useEffect(() => {
    if (!showPaymentForm) return;

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setShowPaymentForm(false);
        setEditingPaymentId(null);
      }
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", onKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [showPaymentForm]);

  // Restore the real server session (Google OAuth) or a saved demo session.
  useEffect(() => {
    let cancelled = false;

    (async () => {
      // Show errors returned by the Google OAuth callback.
      try {
        const params = new URLSearchParams(window.location.search);
        const errorKey = params.get("auth_error");
        if (errorKey) {
          const messages: Record<string, string> = {
            google_not_configured:
              "Google sign-in isn't configured yet. Add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET to .env, then restart the server.",
            google_denied: "Google sign-in was cancelled.",
            google_state: "Your sign-in session expired. Please try again.",
            google_token: "Google sign-in failed while exchanging the code. Check your OAuth client settings.",
            google_email: "Google did not return a verified email address, so we can't sign you in.",
            google_failed: "Google sign-in failed. Please try again.",
          };
          setAuthError(messages[errorKey] || "Sign-in failed. Please try again.");
          params.delete("auth_error");
          const qs = params.toString();
          window.history.replaceState({}, "", `${window.location.pathname}${qs ? `?${qs}` : ""}`);
        }
      } catch {
        // Ignore URL parsing issues
      }

      try {
        const [providersRes, sessionRes] = await Promise.all([
          fetch("/api/auth/providers", { cache: "no-store" }),
          fetch("/api/auth/session", { cache: "no-store" }),
        ]);

        if (!cancelled && providersRes.ok) {
          const providerData = await providersRes.json();
          setGoogleReady(Boolean(providerData.google));
        }

        if (sessionRes.ok) {
          const sessionData = await sessionRes.json();
          if (!cancelled && sessionData.user?.email) {
            setUser({
              name: sessionData.user.name || sessionData.user.email.split("@")[0],
              email: sessionData.user.email,
            });
            setAuthReady(true);
            return;
          }
        }
      } catch {
        // Server session check failed; show the sign-in page.
      }

      if (!cancelled) setAuthReady(true);
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  function goHome() {
    setActiveTab("home");
    setShowProductForm(false);
    setMobileMenu(false);
  }

  async function handleAuthSubmit(e: FormEvent) {
    e.preventDefault();
    setAuthError(null);
    const email = authEmail.trim().toLowerCase();

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setAuthError("Enter a valid email address.");
      return;
    }
    if (authPassword.length < 6) {
      setAuthError("Password must be at least 6 characters.");
      return;
    }
    if (authView === "signup" && authName.trim().length < 2) {
      setAuthError("Enter your full name to create an account.");
      return;
    }

    setAuthBusy(true);
    try {
      const res = await fetch(authView === "signup" ? "/api/auth/register" : "/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: authName.trim(),
          email,
          password: authPassword,
        }),
      });

      const data = (await res.json()) as {
        user?: { name?: string; email?: string };
        error?: string;
      };

      if (!res.ok || !data.user?.email) {
        setAuthError(data.error || "Something went wrong. Please try again.");
        setAuthBusy(false);
        return;
      }

      const nextUser: AuthUser = {
        name: data.user.name || email.split("@")[0],
        email: data.user.email,
      };
      setUser(nextUser);
      setAuthBusy(false);
      setAuthPassword("");
      notify(`Welcome, ${nextUser.name.split(" ")[0]}!`);
    } catch {
      setAuthError("Could not reach the server. Please try again.");
      setAuthBusy(false);
    }
  }

  function startGoogleAuth() {
    if (googleReady === false) {
      setAuthError(
        "Google sign-in isn't configured on this server yet. Add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET to .env and restart the server, then try again."
      );
      return;
    }
    setAuthError(null);
    window.location.href = "/api/auth/google";
  }

  function handleGitHubAuth() {
    setAuthError("GitHub sign-in isn't available yet. Use Google or the email form.");
  }

  function signOut() {
    fetch("/api/auth/logout", { method: "POST" }).catch(() => {
      // Ignore network failures; local state is cleared below
    });
    try {
      localStorage.removeItem("zorith_auth");
    } catch {
      // Ignore storage failures
    }
    setUser(null);
    setAccountMenuOpen(false);
    setActiveTab("home");
    setAuthEmail("");
    setAuthPassword("");
    setAuthName("");
    setAuthView("signin");
  }

  function openAddProduct() {
    setEditingId(null);
    setTitle("");
    setDescription("");
    setPrice("");
    setSku("");
    setStock(48);
    setOutOfStock(false);
    setStatus("Active");
    setCategory("Electronics");
    setMedia([]);
    setSeoTitle("");
    setSeoSlug("");
    setSeoDesc("");
    setSeoKeywords([]);
    setSeoModelUsed(null);
    setShowManualSeo(false);
    setShowProductForm(true);
  }

  function openEditProduct(p: Product) {
    setEditingId(p.id);
    setTitle(p.title);
    setDescription(p.description);
    setPrice(String(p.price));
    setSku(p.sku);
    setStock(p.stock);
    setOutOfStock(p.outOfStock);
    setStatus(p.status);
    setCategory(p.category);
    setMedia(JSON.parse(p.mediaJson || "[]"));
    setSeoTitle(p.seoTitle);
    setSeoSlug(p.seoSlug);
    setSeoDesc(p.seoDesc);
    setSeoKeywords(JSON.parse(p.seoKeywords || "[]"));
    setShowProductForm(true);
  }

  async function saveProduct() {
    if (!title.trim()) return notify("Product title is required.");
    const payload = {
      title,
      description,
      price: Number(price || 0),
      currency,
      sku,
      stock,
      outOfStock,
      status,
      category,
      media,
      seoTitle,
      seoSlug,
      seoDesc,
      seoKeywords,
    };

    const url = editingId ? `/api/products/${editingId}` : "/api/products";
    const method = editingId ? "PATCH" : "POST";
    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    if (res.ok) {
      await refreshAll();
      setShowProductForm(false);
      notify(editingId ? "Product updated." : "Product published.");
    } else {
      notify("Failed to save product.");
    }
  }

  async function confirmDeleteProduct() {
    if (!editingId) return;
    const res = await fetch(`/api/products/${editingId}`, { method: "DELETE" });
    if (res.ok) {
      setDeleteModalOpen(false);
      setShowProductForm(false);
      await refreshAll();
      notify("Product deleted.");
    }
  }

  function openImportExport(mode: "import" | "export") {
    setImportExportMode(mode);
    setImportExportOpen(true);
    setImportError(null);
    setImportResult(null);
  }

  async function importProductsCsv(file: File) {
    if (file.size > 5 * 1024 * 1024) {
      setImportError("CSV file is too large. Maximum size is 5 MB.");
      return;
    }
    setImporting(true);
    setImportError(null);
    setImportResult(null);

    try {
      const csv = await file.text();
      const res = await fetch("/api/products/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ csv }),
      });
      const data = await res.json();

      if (!res.ok) {
        setImportError(data.error || "Import failed. Please check the CSV and try again.");
        return;
      }

      setImportResult(data);
      await refreshAll();
      notify(`${data.created} created, ${data.updated} updated, ${data.skipped} skipped.`);
    } catch {
      setImportError("Could not reach the server. Please try again.");
    } finally {
      setImporting(false);
    }
  }

  async function downloadProductsCsv(format: CsvFormat) {
    setExporting(true);
    try {
      const res = await fetch(`/api/products/export?format=${format}`);
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        notify(data.error || "Export failed. Please try again.");
        return;
      }

      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `zorith-products-${format}-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      notify(`Exported products as ${format} CSV.`);
    } catch {
      notify("Export failed. Please try again.");
    } finally {
      setExporting(false);
    }
  }

  function resetPaymentForm() {
    setPmType("easypaisa");
    setPmLabel("");
    setPmAccountName("");
    setPmAccountNumber("");
    setPmBankName("");
    setPmCountry("");
    setPmInstructions("");
    setPmActive(true);
  }

  function openAddPayment() {
    resetPaymentForm();
    setEditingPaymentId(null);
    setShowPaymentForm(true);
  }

  function openEditPayment(method: PaymentMethod) {
    setEditingPaymentId(method.id);
    setPmType(method.type);
    setPmLabel(method.label);
    setPmAccountName(method.accountName);
    setPmAccountNumber(method.accountNumber);
    setPmBankName(method.bankName || "");
    setPmCountry(method.country || "");
    setPmInstructions(method.instructions || "");
    setPmActive(method.isActive);
    setShowPaymentForm(true);
  }

  function closePaymentForm() {
    setShowPaymentForm(false);
    setEditingPaymentId(null);
  }

  function choosePaymentType(value: string) {
    const next = PAYMENT_TYPE_OPTIONS.find((option) => option.value === value);
    const current = PAYMENT_TYPE_OPTIONS.find((option) => option.value === pmType);
    setPmType(value);
    if (!editingPaymentId) {
      setPmLabel((prev) =>
        !prev.trim() || prev === current?.defaultLabel ? next?.defaultLabel || "" : prev
      );
    }
  }

  async function savePaymentMethod() {
    if (!pmLabel.trim() || !pmAccountName.trim() || !pmAccountNumber.trim()) {
      notify("Please fill the display name, account holder name and account number.");
      return;
    }

    setPmSaving(true);
    try {
      const res = await fetch(editingPaymentId ? `/api/payments/${editingPaymentId}` : "/api/payments", {
        method: editingPaymentId ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: pmType,
          label: pmLabel,
          accountName: pmAccountName,
          accountNumber: pmAccountNumber,
          bankName: pmBankName,
          country: pmCountry,
          instructions: pmInstructions,
          isActive: pmActive,
        }),
      });
      const data = await res.json();

      if (!res.ok) {
        notify(data.error || "Could not save the payment method.");
        return;
      }

      notify(editingPaymentId ? "Payment method updated." : "Payment method added.");
      setShowPaymentForm(false);
      setEditingPaymentId(null);
      resetPaymentForm();
      await refreshPayments();
    } catch {
      notify("Could not save the payment method. Please try again.");
    } finally {
      setPmSaving(false);
    }
  }

  async function togglePaymentMethod(method: PaymentMethod) {
    try {
      const res = await fetch(`/api/payments/${method.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: method.type,
          label: method.label,
          accountName: method.accountName,
          accountNumber: method.accountNumber,
          bankName: method.bankName || "",
          country: method.country || "",
          instructions: method.instructions,
          isActive: !method.isActive,
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        notify(data.error || "Could not update the payment method.");
        return;
      }
      await refreshPayments();
      notify(method.isActive ? "Payment method hidden from checkout." : "Payment method is now active.");
    } catch {
      notify("Could not update the payment method.");
    }
  }

  async function deletePaymentMethod(method: PaymentMethod) {
    if (
      !window.confirm(
        `Delete “${method.label}”? Customers will no longer see it on the checkout page.`
      )
    ) {
      return;
    }

    try {
      const res = await fetch(`/api/payments/${method.id}`, { method: "DELETE" });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        notify(data.error || "Could not delete the payment method.");
        return;
      }
      await refreshPayments();
      notify("Payment method deleted.");
    } catch {
      notify("Could not delete the payment method.");
    }
  }

  async function updateOrderStatus(orderId: string, patch: Record<string, string>) {
    try {
      const res = await fetch(`/api/orders/${orderId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      const data = await res.json();
      if (!res.ok) {
        notify(data.error || "Could not update the order.");
        return;
      }
      setOrders((current) => current.map((order) => (order.id === orderId ? data.order : order)));
      setSelectedOrder(data.order);
      notify("Order updated.");
    } catch {
      notify("Could not update the order.");
    }
  }

  async function runSeoWithGemini() {
    if (!title.trim()) return notify("Enter a product title first.");
    notify("Analyzing product & finding Google keywords with Gemini...");
    const res = await fetch("/api/seo", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title, description, price: Number(price || 0), category }),
    });
    if (res.ok) {
      const data = await res.json();
      setSeoTitle(data.seoTitle);
      setSeoSlug(data.seoSlug);
      setSeoDesc(data.seoDesc);
      setSeoKeywords(data.keywords || []);
      setSeoModelUsed(data.modelUsed);
      notify(`SEO generated via ${data.modelUsed}`);
    }
  }

  async function deployCustomTheme() {
    setDeployLog(["[1/3] Uploading theme & analyzing with Gemini AI..."]);
    const formData = new FormData();
    if (themeZipFile) formData.append("themeZip", themeZipFile);
    formData.append("githubRepo", "github.com/merchant/zorith-theme");

    const res = await fetch("/api/themes/deploy", { method: "POST", body: formData });
    if (res.ok) {
      const data = await res.json();
      setThemeConfig(data.theme);
      setDeployLog((prev) => [
        ...prev,
        `[2/3] Gemini (${data.geminiResult?.modelUsed}) wired blocks & pushed to GitHub`,
        `[3/3] Live on Vercel: ${data.theme.vercelUrl}`,
      ]);
      notify("Theme completed by Gemini and deployed to Vercel.");
    }
  }

  async function connectExternalThemeUrl() {
    if (!externalUrlInput.trim()) return notify("Enter an external URL.");
    const res = await fetch("/api/themes/deploy", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ externalUrl: externalUrlInput }),
    });
    if (res.ok) {
      const data = await res.json();
      setThemeConfig(data.theme);
      notify("External theme URL connected to your listings.");
    }
  }

  async function sendRecoveryCode() {
    if (!recoveryEmail.trim()) return notify("Enter your email.");
    const res = await fetch("/api/auth/recovery", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "send", email: recoveryEmail }),
    });
    const data = await res.json();
    if (res.ok) {
      setRecoverySent(true);
      setRecoveryCodeInput("");
      notify(data.message || "If that email has an account, a recovery code was sent.");
    } else {
      notify(data.error || "Failed to send code.");
    }
  }

  async function verifyRecoveryCode(withPasswordReset: boolean) {
    const res = await fetch("/api/auth/recovery", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "verify",
        email: recoveryEmail,
        code: recoveryCodeInput,
        newPassword: withPasswordReset ? newPasswordInput : undefined,
      }),
    });
    const data = await res.json();
    if (res.ok) {
      const nextUser: AuthUser = {
        name: data.user?.name || recoveryEmail.split("@")[0],
        email: data.user?.email || recoveryEmail,
      };
      setUser(nextUser);
      setAuthModalOpen(false);
      setRecoverySent(false);
      setRecoveryCodeInput("");
      setNewPasswordInput("");
      setAuthView("signin");
      notify(withPasswordReset ? "Password updated & signed in." : "Verified — signed in.");
    } else {
      notify(data.error || "Invalid 4-letter code.");
    }
  }

  // Computed metrics (start at 0)
  const totalSales = orders.reduce((sum, o) => sum + o.total, 0);
  const activeProductCount = products.filter((p) => p.status === "Active").length;
  const avgSeoScore =
    products.length === 0
      ? 0
      : Math.round(products.reduce((s, p) => s + (p.seoTitle ? 96 : 75), 0) / products.length);

  // Revenue chart points (flat $0 baseline when orders=0)
  const chartPoints = (() => {
    if (orders.length === 0) return "0,140 600,140";
    const rev = [...orders].reverse().reduce<number[]>((acc, o) => {
      acc.push((acc[acc.length - 1] || 0) + o.total);
      return acc;
    }, [0]);
    const max = Math.max(...rev, 1);
    return rev
      .map((val, idx) => `${Math.round((idx / (rev.length - 1)) * 600)},${Math.round(140 - (val / max) * 116)}`)
      .join(" ");
  })();

  const filteredProducts =
    productFilter === "all" ? products : products.filter((p) => p.status === productFilter);

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#0a0b0d]">
        <Loader2 className="w-6 h-6 animate-spin text-white/70" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-[#0a0b0d] text-white relative overflow-hidden">
        <div className="pointer-events-none absolute -top-48 -left-40 w-[560px] h-[560px] rounded-full bg-emerald-500/15 blur-[140px]" />
        <div className="pointer-events-none absolute -bottom-56 -right-40 w-[640px] h-[640px] rounded-full bg-indigo-500/10 blur-[160px]" />

        <div className="relative z-10 min-h-screen grid lg:grid-cols-2">
          {/* Brand story panel */}
          <div className="hidden lg:flex flex-col justify-between p-12 xl:p-16 border-r border-white/5">
            <button onClick={goHome} className="flex items-center gap-3 w-fit">
              <span className="w-10 h-10 rounded-xl bg-white text-black flex items-center justify-center font-black text-lg shadow-lg shadow-black/40">
                Z
              </span>
              <span className="text-lg font-semibold tracking-tight">Zorith Commerce</span>
            </button>

            <div className="max-w-md space-y-8">
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/5 border border-white/10 text-[11px] font-medium text-white/70">
                <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
                AI-powered commerce platform
              </div>
              <h1 className="text-4xl xl:text-[2.85rem] font-bold leading-[1.08] tracking-tight">
                Run your store like the best in the world.
              </h1>
              <p className="text-sm text-white/60 leading-relaxed">
                Products, orders, customers and AI-generated SEO — all in one secure workspace that
                stays in sync with your account.
              </p>
              <ul className="space-y-3 text-sm text-white/70">
                {[
                  "Unlimited product media, videos and external video URLs",
                  "Inline “SEO with Gemini” for rankable titles and handles",
                  "Upload a custom theme and deploy to Vercel in minutes",
                  "Live storefront checkout with full customer details",
                ].map((item) => (
                  <li key={item} className="flex items-start gap-3">
                    <span className="mt-0.5 w-5 h-5 rounded-full bg-emerald-500/15 border border-emerald-400/30 flex items-center justify-center shrink-0">
                      <Check className="w-3 h-3 text-emerald-400" />
                    </span>
                    {item}
                  </li>
                ))}
              </ul>
            </div>

            <div className="flex items-center gap-3 text-xs text-white/40">
              <ShieldCheck className="w-4 h-4" />
              <span>Secured with 4-letter account recovery · listingon4@gmail.com</span>
            </div>
          </div>

          {/* Auth form panel */}
          <div className="flex items-center justify-center p-6 sm:p-10">
            <div className="w-full max-w-[430px]">
              <div className="lg:hidden flex items-center gap-3 mb-8 justify-center">
                <span className="w-10 h-10 rounded-xl bg-white text-black flex items-center justify-center font-black">
                  Z
                </span>
                <span className="text-lg font-semibold">Zorith Commerce</span>
              </div>

              <div className="rounded-3xl bg-white text-[#111] shadow-2xl shadow-black/50 overflow-hidden">
                <div className="p-7 sm:p-8 space-y-6">
                  <div className="space-y-1.5">
                    <h2 className="text-2xl font-bold tracking-tight">
                      {authView === "signin" ? "Welcome back" : "Create your account"}
                    </h2>
                    <p className="text-sm text-[#6b7280]">
                      {authView === "signin"
                        ? "Sign in to manage your store, products and orders."
                        : "Start selling in minutes. Your store data is saved to your account."}
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#f3f4f6]">
                    <button
                      type="button"
                      onClick={() => {
                        setAuthView("signin");
                        setAuthError(null);
                      }}
                      className={`py-2.5 rounded-lg text-xs font-semibold transition-all ${
                        authView === "signin"
                          ? "bg-white text-black shadow-sm"
                          : "text-[#6b7280] hover:text-black"
                      }`}
                    >
                      Sign in
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAuthView("signup");
                        setAuthError(null);
                      }}
                      className={`py-2.5 rounded-lg text-xs font-semibold transition-all ${
                        authView === "signup"
                          ? "bg-white text-black shadow-sm"
                          : "text-[#6b7280] hover:text-black"
                      }`}
                    >
                      Create account
                    </button>
                  </div>

                  <form onSubmit={handleAuthSubmit} className="space-y-4">
                    {authView === "signup" && (
                      <div className="space-y-1.5">
                        <label htmlFor="auth-name" className="text-[11px] font-bold uppercase tracking-wider text-[#6b7280]">
                          Full name
                        </label>
                        <div className="relative">
                          <UserRound className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#9ca3af]" />
                          <input
                            id="auth-name"
                            value={authName}
                            onChange={(e) => setAuthName(e.target.value)}
                            placeholder="Ayesha Khan"
                            autoComplete="name"
                            className="w-full pl-10 pr-3.5 py-3 rounded-xl bg-[#f9fafb] border border-[#e5e7eb] text-sm focus:bg-white focus:border-black focus:ring-4 focus:ring-black/5 outline-none transition-all"
                          />
                        </div>
                      </div>
                    )}

                    <div className="space-y-1.5">
                      <label htmlFor="auth-email" className="text-[11px] font-bold uppercase tracking-wider text-[#6b7280]">
                        Email address
                      </label>
                      <div className="relative">
                        <Mail className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#9ca3af]" />
                        <input
                          id="auth-email"
                          type="email"
                          value={authEmail}
                          onChange={(e) => setAuthEmail(e.target.value)}
                          placeholder="merchant@store.com"
                          autoComplete="email"
                          className="w-full pl-10 pr-3.5 py-3 rounded-xl bg-[#f9fafb] border border-[#e5e7eb] text-sm focus:bg-white focus:border-black focus:ring-4 focus:ring-black/5 outline-none transition-all"
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <label htmlFor="auth-password" className="text-[11px] font-bold uppercase tracking-wider text-[#6b7280]">
                          Password
                        </label>
                        <button
                          type="button"
                          onClick={() =>
                            setAuthError(
                              "Tip: after signing in, open Account → “Forgot password?” to receive a 4-letter recovery code by email."
                            )
                          }
                          className="text-[11px] font-medium text-[#6b7280] hover:text-black transition-colors"
                        >
                          Forgot password?
                        </button>
                      </div>
                      <div className="relative">
                        <Lock className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#9ca3af]" />
                        <input
                          id="auth-password"
                          type={showPassword ? "text" : "password"}
                          value={authPassword}
                          onChange={(e) => setAuthPassword(e.target.value)}
                          placeholder="At least 6 characters"
                          autoComplete={authView === "signin" ? "current-password" : "new-password"}
                          className="w-full pl-10 pr-11 py-3 rounded-xl bg-[#f9fafb] border border-[#e5e7eb] text-sm focus:bg-white focus:border-black focus:ring-4 focus:ring-black/5 outline-none transition-all"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((v) => !v)}
                          aria-label={showPassword ? "Hide password" : "Show password"}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-[#9ca3af] hover:text-black transition-colors"
                        >
                          {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>

                    {authError && (
                      <div className="flex items-start gap-2 p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs">
                        <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                        <span>{authError}</span>
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={authBusy}
                      className="w-full inline-flex items-center justify-center gap-2 py-3.5 rounded-xl bg-black text-white text-sm font-semibold hover:bg-[#1f1f1f] active:scale-[0.99] transition-all disabled:opacity-60 disabled:cursor-not-allowed"
                    >
                      {authBusy ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          {authView === "signin" ? "Signing in..." : "Creating account..."}
                        </>
                      ) : (
                        <>
                          {authView === "signin" ? "Sign in to store" : "Create account"}
                          <ArrowRight className="w-4 h-4" />
                        </>
                      )}
                    </button>
                  </form>

                  <div className="relative">
                    <div className="absolute inset-0 flex items-center">
                      <div className="w-full border-t border-[#e5e7eb]" />
                    </div>
                    <div className="relative flex justify-center">
                      <span className="bg-white px-3 text-[10px] font-semibold uppercase tracking-widest text-[#9ca3af]">
                        or continue with
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={startGoogleAuth}
                      className="inline-flex items-center justify-center gap-2 py-2.5 rounded-xl border border-[#e5e7eb] text-xs font-semibold text-[#374151] hover:bg-[#f9fafb] transition-colors"
                    >
                      <svg viewBox="0 0 24 24" className="w-4 h-4" aria-hidden="true">
                        <path fill="#EA4335" d="M12 10.2v3.9h5.5c-.24 1.4-1.7 4.1-5.5 4.1-3.3 0-6-2.7-6-6.1s2.7-6.1 6-6.1c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.4 14.6 2.6 12 2.6 6.8 2.6 2.6 6.8 2.6 12s4.2 9.4 9.4 9.4c5.4 0 9-3.8 9-9.2 0-.6-.06-1.1-.15-1.6H12z" />
                      </svg>
                      Google
                    </button>
                    <button
                      type="button"
                      onClick={handleGitHubAuth}
                      className="inline-flex items-center justify-center gap-2 py-2.5 rounded-xl border border-[#e5e7eb] text-xs font-semibold text-[#374151] hover:bg-[#f9fafb] transition-colors"
                    >
                      <svg viewBox="0 0 16 16" className="w-4 h-4" aria-hidden="true" fill="#111">
                        <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8z" />
                      </svg>
                      GitHub
                    </button>
                  </div>

                  <p className="text-center text-[11px] leading-relaxed text-[#9ca3af]">
                    By continuing you agree to the Zorith Commerce terms and privacy policy. Your
                    account keeps all store data in sync.
                  </p>
                </div>
              </div>

              <p className="mt-6 text-center text-xs text-white/40">
                {authView === "signin" ? (
                  <>
                    New to Zorith?{" "}
                    <button
                      onClick={() => {
                        setAuthView("signup");
                        setAuthError(null);
                      }}
                      className="text-white/80 font-semibold hover:text-white underline underline-offset-4 transition-colors"
                    >
                      Create an account
                    </button>
                  </>
                ) : (
                  <>
                    Already have an account?{" "}
                    <button
                      onClick={() => {
                        setAuthView("signin");
                        setAuthError(null);
                      }}
                      className="text-white/80 font-semibold hover:text-white underline underline-offset-4 transition-colors"
                    >
                      Sign in
                    </button>
                  </>
                )}
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[var(--background)] text-[var(--foreground)]">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 h-14 border-b border-[var(--border)] bg-[var(--card)]/95 backdrop-blur flex items-center justify-between px-4 gap-3">
        <div className="flex items-center gap-3">
          <button
            onClick={() => setMobileMenu(!mobileMenu)}
            aria-label="Toggle menu"
            className="lg:hidden p-1.5 rounded-lg border border-[var(--border)]"
          >
            <Menu className="w-4 h-4" />
          </button>
          <button onClick={goHome} className="flex items-center gap-2 group">
            <div className="w-7 h-7 rounded-lg bg-[var(--primary)] text-[var(--primary-foreground)] flex items-center justify-center font-bold text-xs shadow-sm group-hover:scale-105 transition-transform">
              Z
            </div>
            <span className="font-semibold text-sm tracking-tight">Zorith Commerce</span>
          </button>
        </div>

        <div className="hidden md:flex items-center flex-1 max-w-md mx-4 relative">
          <Search className="w-3.5 h-3.5 absolute left-3 text-[var(--muted-foreground)]" />
          <input
            type="text"
            placeholder="Search products, orders, themes..."
            className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-[var(--content)] border border-[var(--border)] text-xs outline-none focus:ring-2 focus:ring-[var(--primary)]/20 focus:border-[var(--primary)]/40 transition"
          />
        </div>

        <div className="flex items-center gap-2 text-xs">
          <button
            onClick={() => setActiveTab("themes")}
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--primary)] text-[var(--primary-foreground)] font-medium hover:opacity-90 transition"
          >
            <UploadCloud className="w-3.5 h-3.5" />
            Deploy Store
          </button>

          <div className="relative">
            <button
              onClick={() => setAccountMenuOpen((v) => !v)}
              className="flex items-center gap-2 pl-1.5 pr-2 py-1.5 rounded-lg border border-[var(--border)] hover:bg-[var(--content)] transition"
            >
              <span className="w-6 h-6 rounded-full bg-[var(--primary)] text-[var(--primary-foreground)] flex items-center justify-center text-[10px] font-bold">
                {initialsOf(user.name) || "Z"}
              </span>
              <span className="hidden sm:block max-w-[110px] truncate font-medium">{user.name}</span>
              <ChevronDown className="w-3 h-3 text-[var(--muted-foreground)]" />
            </button>

            {accountMenuOpen && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setAccountMenuOpen(false)} />
                <div className="absolute right-0 top-full mt-2 z-50 w-60 rounded-xl bg-[var(--card)] border border-[var(--border)] shadow-xl overflow-hidden page-enter">
                  <div className="p-3 border-b border-[var(--border)]">
                    <div className="text-xs font-semibold truncate">{user.name}</div>
                    <div className="text-[11px] text-[var(--muted-foreground)] truncate">{user.email}</div>
                  </div>
                  <button
                    onClick={() => {
                      setAccountMenuOpen(false);
                      setAuthMode("forgot");
                      setAuthModalOpen(true);
                    }}
                    className="w-full flex items-center gap-2 px-3 py-2.5 text-left hover:bg-[var(--content)] transition-colors"
                  >
                    <ShieldCheck className="w-3.5 h-3.5 text-[var(--muted-foreground)]" />
                    4-letter recovery
                  </button>
                  <button
                    onClick={signOut}
                    className="w-full flex items-center gap-2 px-3 py-2.5 text-left text-[var(--error)] hover:bg-[var(--content)] transition-colors"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    Sign out
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </header>

      <div className="flex flex-1 min-h-0 relative">
        {/* Sidebar */}
        <aside
          className={`${
            mobileMenu ? "translate-x-0" : "-translate-x-full"
          } lg:translate-x-0 fixed lg:static inset-y-14 left-0 z-20 w-60 bg-[var(--sidebar)] border-r border-[var(--border)] p-3 flex flex-col justify-between transition-transform duration-200`}
        >
          <div className="space-y-4">
            <div className="px-2 text-[10px] font-bold uppercase tracking-widest text-[var(--muted-foreground)]">
              Workspace
            </div>
            <nav className="space-y-1 text-xs">
              {[
                { id: "home", label: "Home", icon: Home },
                { id: "orders", label: `Orders (${orders.length})`, icon: ShoppingBag },
                { id: "products", label: "Products", icon: Package },
                { id: "customers", label: "Customers", icon: Users },
                { id: "payments", label: "Payments", icon: Wallet },
                { id: "themes", label: "Themes", icon: LayoutTemplate },
                { id: "deploy", label: "Deploy & Domains", icon: UploadCloud },
              ].map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => {
                      setActiveTab(item.id as TabId);
                      setMobileMenu(false);
                    }}
                    className={`relative w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-left transition ${
                      active
                        ? "bg-[var(--card)] font-semibold text-[var(--foreground)] border border-[var(--border)] shadow-sm"
                        : "text-[var(--muted-foreground)] hover:text-[var(--foreground)] hover:bg-[var(--content)]"
                    }`}
                  >
                    {active && (
                      <span className="absolute left-0 top-1/2 -translate-y-1/2 h-4 w-0.5 rounded-full bg-[var(--primary)]" />
                    )}
                    <Icon className={`w-4 h-4 shrink-0 ${active ? "text-[var(--primary)]" : ""}`} />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="p-3 rounded-xl bg-[var(--card)] border border-[var(--border)] text-xs space-y-3 shadow-sm">
            <div className="flex items-center gap-2 min-w-0">
              <span className="w-7 h-7 rounded-full bg-[var(--primary)] text-[var(--primary-foreground)] flex items-center justify-center text-[10px] font-bold shrink-0">
                {initialsOf(user.name) || "Z"}
              </span>
              <div className="min-w-0">
                <div className="font-semibold truncate">{user.name}</div>
                <div className="text-[10px] text-[var(--muted-foreground)] truncate">{user.email}</div>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                onClick={() => {
                  setAuthMode("forgot");
                  setAuthModalOpen(true);
                }}
                className="px-2 py-1.5 rounded-lg border border-[var(--border)] text-[11px] font-medium hover:bg-[var(--content)] transition-colors"
              >
                Recovery
              </button>
              <button
                onClick={signOut}
                className="px-2 py-1.5 rounded-lg border border-[var(--border)] text-[11px] font-medium hover:bg-[var(--content)] transition-colors"
              >
                Sign out
              </button>
            </div>
            <p className="text-[10px] leading-relaxed text-[var(--muted-foreground)]">
              Gemini router auto-rotates Flash-Lite, 2.5-Flash &amp; 2.0-Flash.
            </p>
          </div>
        </aside>

        {/* Main Workspace */}
        <main className="flex-1 min-w-0 p-4 sm:p-6 max-w-6xl mx-auto w-full">
          {/* HOME TAB */}
          {activeTab === "home" && (
            <div className="page-enter space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h1 className="text-xl font-bold tracking-tight">Store Overview</h1>
                  <p className="text-xs text-[var(--muted-foreground)]">
                    Welcome back, {user.name.split(" ")[0]} — your store grows as you list products and receive orders.
                  </p>
                </div>
                <button
                  onClick={() => {
                    setActiveTab("products");
                    openAddProduct();
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[var(--primary)] text-[var(--primary-foreground)] text-xs font-semibold shadow-sm hover:opacity-90 transition"
                >
                  <Package className="w-3.5 h-3.5" />
                  Add product
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="p-4 rounded-xl bg-[var(--card)] border border-[var(--border)] shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all">
                  <div className="flex items-center justify-between">
                    <div className="text-xs text-[var(--muted-foreground)]">Total sales</div>
                    <span className="w-7 h-7 rounded-lg bg-emerald-500/10 text-[var(--success)] flex items-center justify-center">
                      <TrendingUp className="w-3.5 h-3.5" />
                    </span>
                  </div>
                  <div className="text-2xl font-bold mt-2 tabular-nums">${totalSales.toFixed(2)}</div>
                  <div className="text-xs text-[var(--muted-foreground)] mt-1">{orders.length} orders</div>
                </div>

                <div className="p-4 rounded-xl bg-[var(--card)] border border-[var(--border)] shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all">
                  <div className="flex items-center justify-between">
                    <div className="text-xs text-[var(--muted-foreground)]">Active products</div>
                    <span className="w-7 h-7 rounded-lg bg-blue-500/10 text-[var(--link)] flex items-center justify-center">
                      <Package className="w-3.5 h-3.5" />
                    </span>
                  </div>
                  <div className="text-2xl font-bold mt-2 tabular-nums">{activeProductCount}</div>
                  <div className="text-xs text-[var(--muted-foreground)] mt-1">Unlimited media &amp; video URLs</div>
                </div>

                <div className="p-4 rounded-xl bg-[var(--card)] border border-[var(--border)] shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all">
                  <div className="flex items-center justify-between">
                    <div className="text-xs text-[var(--muted-foreground)]">Average SEO score</div>
                    <span className="w-7 h-7 rounded-lg bg-violet-500/10 text-violet-500 flex items-center justify-center">
                      <Sparkles className="w-3.5 h-3.5" />
                    </span>
                  </div>
                  <div className="text-2xl font-bold mt-2 tabular-nums">{avgSeoScore} / 100</div>
                  <div className="text-xs text-[var(--muted-foreground)] mt-1">Gemini AI + Manual</div>
                </div>

                <div className="p-4 rounded-xl bg-[var(--card)] border border-[var(--border)] shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all">
                  <div className="flex items-center justify-between">
                    <div className="text-xs text-[var(--muted-foreground)]">Storefront status</div>
                    <span className="w-7 h-7 rounded-lg bg-amber-500/10 text-[var(--warning)] flex items-center justify-center">
                      <Store className="w-3.5 h-3.5" />
                    </span>
                  </div>
                  <div className="text-sm font-semibold mt-2 truncate">
                    {themeConfig?.vercelUrl || themeConfig?.externalUrl || "Not deployed"}
                  </div>
                  <div className="text-xs text-[var(--muted-foreground)] mt-1">
                    {themeConfig ? themeConfig.themeName || "Custom theme" : "Connect a theme to go live"}
                  </div>
                </div>
              </div>

              <div className="p-5 rounded-xl bg-[var(--card)] border border-[var(--border)] shadow-sm space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="font-semibold text-sm">Revenue trend</h2>
                  <span className="text-xs text-[var(--muted-foreground)]">USD</span>
                </div>
                <div className="w-full h-44">
                  <svg viewBox="0 0 600 160" className="w-full h-full overflow-visible">
                    <line x1="0" y1="140" x2="600" y2="140" stroke="var(--border)" strokeWidth="1" />
                    <line x1="0" y1="95" x2="600" y2="95" stroke="var(--border)" strokeDasharray="4 4" strokeWidth="1" />
                    <line x1="0" y1="50" x2="600" y2="50" stroke="var(--border)" strokeDasharray="4 4" strokeWidth="1" />
                    <polyline
                      fill="none"
                      stroke="var(--primary)"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      points={chartPoints}
                    />
                  </svg>
                </div>
              </div>
            </div>
          )}

          {/* PRODUCTS TAB */}
          {activeTab === "products" && (
            <div className="page-enter space-y-5">
              {!showProductForm ? (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h1 className="text-xl font-bold tracking-tight">Products</h1>
                      <p className="text-xs text-[var(--muted-foreground)]">
                        {products.length} {products.length === 1 ? "product" : "products"} in your catalog
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        onClick={() => openImportExport("import")}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[var(--border)] bg-[var(--card)] text-xs font-semibold hover:bg-[var(--content)] transition"
                      >
                        <UploadCloud className="w-3.5 h-3.5" />
                        Import
                      </button>
                      <button
                        onClick={() => openImportExport("export")}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[var(--border)] bg-[var(--card)] text-xs font-semibold hover:bg-[var(--content)] transition"
                      >
                        <Download className="w-3.5 h-3.5" />
                        Export
                      </button>
                      <button
                        onClick={openAddProduct}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[var(--primary)] text-[var(--primary-foreground)] text-xs font-semibold shadow-sm hover:opacity-90 transition"
                      >
                        <Package className="w-3.5 h-3.5" />
                        Add product
                      </button>
                    </div>
                  </div>

                  {/* Delete Confirmation Modal */}
                  {deleteModalOpen && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-6">
                      <div className="w-full max-w-sm p-5 rounded-2xl bg-[var(--card)] border border-[var(--border)] shadow-2xl space-y-4">
                        <h3 className="font-bold text-sm">Delete product</h3>
                        <p className="text-xs text-[var(--muted-foreground)]">
                          Are you sure you want to delete this product? This action cannot be undone.
                        </p>
                        <div className="flex justify-end gap-2">
                          <button
                            onClick={() => setDeleteModalOpen(false)}
                            className="px-3 py-1.5 rounded-lg border border-[var(--border)] text-xs font-medium hover:bg-[var(--content)]"
                          >
                            Cancel
                          </button>
                          <button
                            onClick={() => void confirmDeleteProduct()}
                            className="px-3 py-1.5 rounded-lg bg-[var(--danger)] text-white text-xs font-semibold hover:opacity-90"
                          >
                            Delete
                          </button>
                        </div>
                      </div>
                    </div>
                  )}


                  <div className="rounded-xl bg-[var(--card)] border border-[var(--border)] overflow-hidden">
                    <div className="px-4 py-2.5 border-b border-[var(--border)] flex gap-1 text-xs">
                      {(["all", "Active", "Draft", "Unlisted"] as const).map((tab) => (
                        <button
                          key={tab}
                          onClick={() => setProductFilter(tab)}
                          className={`px-2.5 py-1 rounded-md ${
                            productFilter === tab ? "bg-[var(--content)] font-semibold" : "text-[var(--muted-foreground)]"
                          }`}
                        >
                          {tab === "all" ? "All" : tab}
                        </button>
                      ))}
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="border-b border-[var(--border)] bg-[var(--content)] text-[var(--muted-foreground)]">
                          <tr>
                            <th className="p-3">Product</th>
                            <th className="p-3">Status</th>
                            <th className="p-3">Inventory</th>
                            <th className="p-3">Direct Link</th>
                            <th className="p-3 text-right">Price</th>
                            <th className="p-3 text-right">Action</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[var(--border)]">
                          {filteredProducts.length === 0 ? (
                            <tr>
                              <td colSpan={6} className="p-8 text-center text-[var(--muted-foreground)]">
                                No products listed yet. Click <strong>Add product</strong> to create your first listing.
                              </td>
                            </tr>
                          ) : (
                            filteredProducts.map((p) => (
                              <tr
                                key={p.id}
                                onClick={() => openEditProduct(p)}
                                className="cursor-pointer hover:bg-[var(--content)]/60 transition"
                              >
                                <td className="p-3 font-semibold text-[var(--foreground)]">
                                  <div>{p.title}</div>
                                  <div className="text-[10px] font-normal text-[var(--muted-foreground)]">{p.category || "Uncategorized"}</div>
                                </td>
                                <td className="p-3">
                                  <span
                                    className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                                      p.status === "Active"
                                        ? "bg-emerald-500/10 text-[var(--success)]"
                                        : p.status === "Draft"
                                          ? "bg-amber-500/10 text-[var(--warning)]"
                                          : "bg-[var(--content)] text-[var(--muted-foreground)]"
                                    }`}
                                  >
                                    {p.status}
                                  </span>
                                </td>
                                <td className="p-3">
                                  {p.outOfStock ? (
                                    <span className="text-[var(--warning)] font-medium">Out of stock</span>
                                  ) : (
                                    `${p.stock} in stock`
                                  )}
                                </td>
                                <td className="p-3 font-mono text-[11px] text-[var(--link)]" onClick={(e) => e.stopPropagation()}>
                                  <a href={`/products/${p.seoSlug}`} target="_blank" rel="noreferrer">
                                    /products/{p.seoSlug}
                                  </a>
                                </td>
                                <td className="p-3 text-right font-semibold">{formatPrice(p.price, p.currency)}</td>
                                <td className="p-3 text-right">
                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setEditingId(p.id);
                                      setDeleteModalOpen(true);
                                    }}
                                    className="p-1.5 rounded-lg border border-[var(--border)] text-[var(--danger)] hover:bg-[var(--danger)]/10 transition"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </>
              ) : (
                <div className="page-enter space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <button
                        onClick={() => setShowProductForm(false)}
                        className="p-2 rounded-lg bg-[var(--card)] border border-[var(--border)] hover:bg-[var(--content)] transition-colors"
                        aria-label="Back to products"
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>
                      <div>
                        <div className="text-[11px] text-[var(--muted-foreground)]">Products / {editingId ? "Edit" : "Add"}</div>
                        <h1 className="text-lg font-bold tracking-tight">{editingId ? "Edit product" : "Add product"}</h1>
                      </div>
                    </div>
                    <div className="flex gap-2 text-xs">
                      <button
                        onClick={() => setShowProductForm(false)}
                        className="px-3.5 py-2 rounded-lg border border-[var(--border)] bg-[var(--card)] hover:bg-[var(--content)] transition-colors font-medium"
                      >
                        Discard
                      </button>
                      <button
                        onClick={saveProduct}
                        className="px-4 py-2 rounded-lg bg-[var(--primary)] text-[var(--primary-foreground)] font-semibold shadow-sm hover:opacity-90 transition"
                      >
                        {editingId ? "Save changes" : "Save product"}
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 text-xs">
                    <div className="lg:col-span-2 space-y-4">
                      <div className="rounded-2xl bg-[var(--card)] border border-[var(--border)] shadow-sm overflow-hidden">
                        <div className="p-5 space-y-4">
                          <div>
                            <label className="block font-semibold text-sm mb-1.5">Title</label>
                            <input
                              value={title}
                              onChange={(e) => setTitle(e.target.value)}
                              placeholder="e.g. Premium Cotton Hoodie"
                              className="w-full px-3.5 py-2.5 rounded-lg bg-[var(--content)] border border-[var(--border)] text-sm outline-none focus:ring-2 focus:ring-[var(--primary)]/15 focus:border-[var(--primary)]/40 transition"
                            />
                          </div>
                          <div>
                            <label className="block font-semibold text-sm mb-1.5">Description</label>
                            <textarea
                              rows={6}
                              value={description}
                              onChange={(e) => setDescription(e.target.value)}
                              placeholder="Describe what makes this product worth buying..."
                              className="w-full px-3.5 py-2.5 rounded-lg bg-[var(--content)] border border-[var(--border)] text-sm leading-relaxed outline-none focus:ring-2 focus:ring-[var(--primary)]/15 focus:border-[var(--primary)]/40 transition resize-y"
                            />
                            <p className="mt-1.5 text-[11px] text-[var(--muted-foreground)]">
                              Plain text is supported. Add photos and videos in the Media section below.
                            </p>
                          </div>
                        </div>
                      </div>

                      {/* Unlimited Media */}
                      <div className="rounded-2xl bg-[var(--card)] border border-[var(--border)] shadow-sm overflow-hidden">
                        <div className="px-5 py-4 border-b border-[var(--border)]">
                          <h2 className="font-semibold text-sm">Media</h2>
                          <p className="text-[11px] text-[var(--muted-foreground)] mt-0.5">
                            Unlimited photos, videos and external video URLs.
                          </p>
                        </div>
                        <div className="p-5 space-y-4">
                          <label className="flex flex-col items-center justify-center gap-1.5 py-8 rounded-xl border-2 border-dashed border-[var(--border)] bg-[var(--content)]/40 cursor-pointer hover:border-[var(--primary)]/40 hover:bg-[var(--content)]/70 transition-colors">
                            <UploadCloud className="w-6 h-6 text-[var(--muted-foreground)]" />
                            <span className="font-semibold text-[var(--foreground)]">Click to upload media</span>
                            <span className="text-[11px] text-[var(--muted-foreground)]">PNG, JPG, WEBP, GIF, MP4</span>
                            <input
                              type="file"
                              multiple
                              accept="image/*,video/*"
                              onChange={(e) => {
                                const files = Array.from(e.target.files || []).map((f) => f.name);
                                setMedia((prev) => [...prev, ...files]);
                              }}
                              className="hidden"
                            />
                          </label>
                          <div className="flex flex-col sm:flex-row gap-2">
                            <input
                              value={videoUrlInput}
                              onChange={(e) => setVideoUrlInput(e.target.value)}
                              placeholder="Paste video URL (YouTube, Vimeo, .mp4)"
                              className="flex-1 px-3.5 py-2.5 rounded-lg bg-[var(--content)] border border-[var(--border)] outline-none focus:ring-2 focus:ring-[var(--primary)]/15 focus:border-[var(--primary)]/40 transition"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                if (!videoUrlInput.trim()) return;
                                setMedia((prev) => [...prev, videoUrlInput.trim()]);
                                setVideoUrlInput("");
                              }}
                              className="px-4 py-2.5 rounded-lg border border-[var(--border)] bg-[var(--card)] font-medium hover:bg-[var(--content)] transition-colors"
                            >
                              Add URL
                            </button>
                          </div>
                          {media.length > 0 && (
                            <div className="flex flex-wrap gap-1.5">
                              {media.map((m, i) => (
                                <span
                                  key={`${m}-${i}`}
                                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[var(--content)] border border-[var(--border)]"
                                >
                                  <span className="max-w-[220px] truncate">{m}</span>
                                  <button
                                    type="button"
                                    onClick={() => setMedia((prev) => prev.filter((_, idx) => idx !== i))}
                                    className="text-[var(--muted-foreground)] hover:text-[var(--error)] transition-colors leading-none"
                                    aria-label={`Remove ${m}`}
                                  >
                                    ×
                                  </button>
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Pricing & Inventory */}
                      <div className="rounded-2xl bg-[var(--card)] border border-[var(--border)] shadow-sm overflow-hidden">
                        <div className="px-5 py-4 border-b border-[var(--border)] flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <h2 className="font-semibold text-sm">Pricing &amp; inventory</h2>
                            <p className="text-[11px] text-[var(--muted-foreground)] mt-0.5">
                              Set the price, stock quantity and SKU for this product.
                            </p>
                          </div>
                          <label className="flex items-center gap-2 cursor-pointer select-none">
                            <input
                              type="checkbox"
                              checked={outOfStock}
                              onChange={(e) => setOutOfStock(e.target.checked)}
                              className="w-3.5 h-3.5 accent-[var(--primary)]"
                            />
                            <span className="text-[11px] font-medium">Out of stock</span>
                          </label>
                        </div>
                        <div className="p-5 grid grid-cols-1 sm:grid-cols-3 gap-4">
                          <div>
                            <label className="block font-semibold mb-1.5">Price</label>
                            <div className="relative">
                              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted-foreground)]">
                                {currency === "USD" ? "$" : "Rs."}
                              </span>
                              <input
                                type="number"
                                value={price}
                                onChange={(e) => setPrice(e.target.value)}
                                placeholder="0.00"
                                className="w-full pl-8 pr-20 py-2.5 rounded-lg bg-[var(--content)] border border-[var(--border)] outline-none focus:ring-2 focus:ring-[var(--primary)]/15 focus:border-[var(--primary)]/40 transition"
                              />
                              <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => setCurrency("PKR")}
                                  className={`px-2 py-1 rounded text-[9px] font-bold transition ${
                                    currency === "PKR"
                                      ? "bg-[var(--primary)] text-[var(--primary-foreground)]"
                                      : "bg-[var(--content)] border border-[var(--border)] text-[var(--muted-foreground)]"
                                  }`}
                                >
                                  PKR
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setCurrency("USD")}
                                  className={`px-2 py-1 rounded text-[9px] font-bold transition ${
                                    currency === "USD"
                                      ? "bg-[var(--primary)] text-[var(--primary-foreground)]"
                                      : "bg-[var(--content)] border border-[var(--border)] text-[var(--muted-foreground)]"
                                  }`}
                                >
                                  USD
                                </button>
                              </div>
                            </div>
                          </div>
                          <div>
                            <label className="block font-semibold mb-1.5">Quantity</label>
                            <input
                              type="number"
                              value={stock}
                              onChange={(e) => setStock(Number(e.target.value))}
                              placeholder="0"
                              className="w-full px-3.5 py-2.5 rounded-lg bg-[var(--content)] border border-[var(--border)] outline-none focus:ring-2 focus:ring-[var(--primary)]/15 focus:border-[var(--primary)]/40 transition"
                            />
                          </div>
                          <div>
                            <label className="block font-semibold mb-1.5">SKU</label>
                            <input
                              value={sku}
                              onChange={(e) => setSku(e.target.value)}
                              placeholder="e.g. ZR-HOOD-001"
                              className="w-full px-3.5 py-2.5 rounded-lg bg-[var(--content)] border border-[var(--border)] outline-none focus:ring-2 focus:ring-[var(--primary)]/15 focus:border-[var(--primary)]/40 transition"
                            />
                          </div>
                        </div>
                      </div>

                      {/* Shopify-style Inline Search Engine Listing + "SEO with Gemini" */}
                      <div className="rounded-2xl bg-[var(--card)] border border-[var(--border)] shadow-sm overflow-hidden">
                        <div className="px-5 py-4 border-b border-[var(--border)] flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <h2 className="font-semibold text-sm">Search engine listing</h2>
                            <p className="text-[11px] text-[var(--muted-foreground)] mt-0.5">
                              Preview how this product appears on Google.
                            </p>
                          </div>
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() => setShowManualSeo(!showManualSeo)}
                              className="px-3 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--card)] font-medium hover:bg-[var(--content)] transition-colors"
                            >
                              {showManualSeo ? "Done" : "Edit"}
                            </button>
                            <button
                              type="button"
                              onClick={runSeoWithGemini}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--primary)] text-[var(--primary-foreground)] font-semibold hover:opacity-90 transition"
                            >
                              <Zap className="w-3.5 h-3.5" />
                              <span>SEO with Gemini</span>
                            </button>
                          </div>
                        </div>

                        <div className="p-5 space-y-4">
                          <div className="rounded-xl border border-[var(--border)] bg-[var(--content)]/60 p-4 space-y-1">
                            <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--muted-foreground)]">
                              Google preview
                            </div>
                            <div className="text-base font-medium text-[#1a0dab] dark:text-[var(--link)] truncate">
                              {seoTitle || title || "Product title"}
                            </div>
                            <div className="text-[11px] text-[var(--success)] truncate">
                              zorthistore.com/products/
                              {seoSlug ||
                                title
                                  .toLowerCase()
                                  .replace(/[^a-z0-9]+/g, "-")
                                  .replace(/^-|-$/g, "") ||
                                "product-handle"}
                            </div>
                            <div className="text-[11px] leading-relaxed text-[var(--muted-foreground)] line-clamp-2">
                              {seoDesc ||
                                description ||
                                "Add a meta description so customers know what this product is about before they click."}
                            </div>
                          </div>

                          {seoKeywords.length > 0 && (
                            <div className="flex flex-wrap gap-1.5">
                              {seoKeywords.map((k, idx) => (
                                <span
                                  key={idx}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[var(--content)] border border-[var(--border)]"
                                >
                                  <strong>{k.kw}</strong>
                                  <span className="text-[var(--muted-foreground)]">&bull; {k.intent}</span>
                                </span>
                              ))}
                            </div>
                          )}

                          {seoModelUsed && (
                            <p className="text-[11px] text-[var(--muted-foreground)]">
                              Generated by <span className="font-mono text-[var(--primary)]">{seoModelUsed}</span>
                            </p>
                          )}

                          {showManualSeo && (
                            <div className="space-y-3 pt-4 border-t border-[var(--border)]">
                              <div>
                                <label className="block font-semibold mb-1.5">Page title</label>
                                <input
                                  value={seoTitle}
                                  onChange={(e) => setSeoTitle(e.target.value)}
                                  placeholder="Page title"
                                  className="w-full px-3.5 py-2.5 rounded-lg bg-[var(--content)] border border-[var(--border)] outline-none focus:ring-2 focus:ring-[var(--primary)]/15 focus:border-[var(--primary)]/40 transition"
                                />
                              </div>
                              <div>
                                <label className="block font-semibold mb-1.5">Meta description</label>
                                <textarea
                                  rows={3}
                                  value={seoDesc}
                                  onChange={(e) => setSeoDesc(e.target.value)}
                                  placeholder="Meta description"
                                  className="w-full px-3.5 py-2.5 rounded-lg bg-[var(--content)] border border-[var(--border)] outline-none focus:ring-2 focus:ring-[var(--primary)]/15 focus:border-[var(--primary)]/40 transition resize-y"
                                />
                              </div>
                              <div>
                                <label className="block font-semibold mb-1.5">URL handle</label>
                                <div className="flex items-center rounded-lg bg-[var(--content)] border border-[var(--border)] overflow-hidden focus-within:ring-2 focus-within:ring-[var(--primary)]/15">
                                  <span className="pl-3.5 pr-1 text-[var(--muted-foreground)] font-mono text-[11px]">/products/</span>
                                  <input
                                    value={seoSlug}
                                    onChange={(e) => setSeoSlug(e.target.value)}
                                    placeholder="url-handle"
                                    className="flex-1 py-2.5 pr-3.5 bg-transparent font-mono text-[11px] outline-none"
                                  />
                                </div>
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="space-y-4">
                      <div className="rounded-2xl bg-[var(--card)] border border-[var(--border)] shadow-sm overflow-hidden">
                        <div className="px-5 py-4 border-b border-[var(--border)]">
                          <h2 className="font-semibold text-sm">Product status</h2>
                          <p className="text-[11px] text-[var(--muted-foreground)] mt-0.5">
                            Control who can see this product.
                          </p>
                        </div>
                        <div className="p-5 space-y-2">
                          <select
                            value={status}
                            onChange={(e) => setStatus(e.target.value as "Active" | "Draft" | "Unlisted")}
                            className="w-full px-3.5 py-2.5 rounded-lg bg-[var(--content)] border border-[var(--border)] font-medium outline-none focus:ring-2 focus:ring-[var(--primary)]/15 focus:border-[var(--primary)]/40 transition"
                          >
                            <option value="Active">Active</option>
                            <option value="Draft">Draft</option>
                            <option value="Unlisted">Unlisted</option>
                          </select>
                          <p className="text-[11px] leading-relaxed text-[var(--muted-foreground)]">
                            {status === "Active"
                              ? "Visible on the storefront and indexable by search engines."
                              : status === "Draft"
                                ? "Hidden from the storefront until you publish it."
                                : "Live and indexable via direct link, but hidden from the catalog."}
                          </p>
                        </div>
                      </div>

                      <div className="rounded-2xl bg-[var(--card)] border border-[var(--border)] shadow-sm overflow-hidden">
                        <div className="px-5 py-4 border-b border-[var(--border)]">
                          <h2 className="font-semibold text-sm">Product organization</h2>
                          <p className="text-[11px] text-[var(--muted-foreground)] mt-0.5">
                            Help customers find this product.
                          </p>
                        </div>
                        <div className="p-5">
                          <label className="block font-semibold mb-1.5">Category</label>
                          <input
                            value={category}
                            onChange={(e) => setCategory(e.target.value)}
                            placeholder="e.g. Apparel"
                            className="w-full px-3.5 py-2.5 rounded-lg bg-[var(--content)] border border-[var(--border)] outline-none focus:ring-2 focus:ring-[var(--primary)]/15 focus:border-[var(--primary)]/40 transition"
                          />
                        </div>
                      </div>

                      <div className="rounded-2xl bg-[var(--card)] border border-[var(--border)] shadow-sm p-5 space-y-3">
                        <div className="flex items-center gap-2 font-semibold text-sm">
                          <span className="w-6 h-6 rounded-lg bg-emerald-500/10 text-[var(--success)] flex items-center justify-center">
                            <Sparkles className="w-3.5 h-3.5" />
                          </span>
                          AI SEO ready
                        </div>
                        <p className="text-[11px] leading-relaxed text-[var(--muted-foreground)]">
                          Generate a rankable title, meta description and keyword set with Gemini in one click.
                        </p>
                        <button
                          type="button"
                          onClick={runSeoWithGemini}
                          className="w-full inline-flex items-center justify-center gap-1.5 py-2 rounded-lg border border-[var(--border)] bg-[var(--content)] font-semibold hover:bg-[var(--card)] transition-colors"
                        >
                          <Zap className="w-3.5 h-3.5" />
                          Generate with Gemini
                        </button>
                      </div>

                      {editingId && (
                        <button
                          type="button"
                          onClick={() => setDeleteModalOpen(true)}
                          className="w-full py-2.5 rounded-lg border border-[var(--error)] text-[var(--error)] font-semibold hover:bg-[var(--error)] hover:text-white transition"
                        >
                          Delete product
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ORDERS TAB */}
          {activeTab === "orders" && (
            <div className="page-enter space-y-5">
              <h1 className="text-xl font-bold">Orders</h1>
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                <div className="lg:col-span-7 rounded-xl bg-[var(--card)] border border-[var(--border)] overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-[var(--border)] bg-[var(--content)] text-[var(--muted-foreground)]">
                      <tr>
                        <th className="p-3">Order</th>
                        <th className="p-3">Customer</th>
                        <th className="p-3">Status</th>
                        <th className="p-3 text-right">Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border)]">
                      {orders.length === 0 ? (
                        <tr>
                          <td colSpan={4} className="p-8 text-center text-[var(--muted-foreground)]">
                            No orders yet. Orders from your live product pages will appear here.
                          </td>
                        </tr>
                      ) : (
                        orders.map((o) => (
                          <tr
                            key={o.id}
                            onClick={() => setSelectedOrder(o)}
                            className="cursor-pointer hover:bg-[var(--content)]/60"
                          >
                            <td className="p-3 font-mono font-semibold text-[var(--primary)]">#{o.orderNumber}</td>
                            <td className="p-3">{o.customerName}</td>
                            <td className="p-3">
                              <div>{o.fulfillmentStatus}</div>
                              <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[10px]">
                                <span
                                  className={`px-1.5 py-0.5 rounded border font-semibold uppercase tracking-wide ${
                                    o.paymentChannel === "cod"
                                      ? "border-[var(--warning)]/40 bg-[var(--warning)]/10 text-[var(--warning)]"
                                      : "border-[var(--success)]/40 bg-[var(--success)]/10 text-[var(--success)]"
                                  }`}
                                >
                                  {paymentChannelLabel(o.paymentChannel)}
                                </span>
                                <span className="text-[var(--muted-foreground)]">
                                  Payment: {o.paymentStatus}
                                </span>
                              </div>
                            </td>
                            <td className="p-3 text-right font-semibold">${o.total.toFixed(2)}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>

                <div className="lg:col-span-5 p-5 rounded-xl bg-[var(--card)] border border-[var(--border)] text-xs space-y-3">
                  {!selectedOrder ? (
                    <div className="text-center text-[var(--muted-foreground)] py-8">
                      Select an order to view customer name, phone, address, optional email, and items.
                    </div>
                  ) : (
                    <>
                      <div className="font-bold text-sm border-b border-[var(--border)] pb-2">
                        Order #{selectedOrder.orderNumber}
                      </div>
                      <div className="space-y-1">
                        <div><strong>Name:</strong> {selectedOrder.customerName}</div>
                        <div><strong>Phone:</strong> {selectedOrder.customerPhone}</div>
                        <div><strong>Address:</strong> {selectedOrder.customerAddress}</div>
                        <div><strong>Email:</strong> {selectedOrder.customerEmail || "Not provided (optional)"}</div>
                        <div>
                          <strong>Payment type:</strong>{" "}
                          <span className="font-semibold">
                            {selectedOrder.paymentChannel === "cod"
                              ? "Cash on Delivery (COD)"
                              : "Online payment"}
                          </span>
                        </div>
                        <div>
                          <strong>Payment status:</strong>{" "}
                          <span
                            className={
                              selectedOrder.paymentStatus === "Paid"
                                ? "font-semibold text-[var(--success)]"
                                : "font-semibold text-[var(--warning)]"
                            }
                          >
                            {selectedOrder.paymentStatus}
                          </span>
                        </div>
                        {selectedOrder.paymentMethodLabel && (
                          <div><strong>Method:</strong> {selectedOrder.paymentMethodLabel}</div>
                        )}
                        {selectedOrder.paymentChannel === "other" &&
                          readPaymentDetails(selectedOrder.paymentMethodDetails)?.customerBankName && (
                            <div>
                              <strong>Customer bank / wallet:</strong>{" "}
                              {readPaymentDetails(selectedOrder.paymentMethodDetails)?.customerBankName}
                            </div>
                          )}
                        {selectedOrder.paymentReference && (
                          <div>
                            <strong>Transaction ID:</strong>{" "}
                            <span className="font-mono break-all">{selectedOrder.paymentReference}</span>
                          </div>
                        )}
                      </div>
                      <div className="pt-2 border-t border-[var(--border)] space-y-1">
                        <div className="font-semibold">Ordered Items</div>
                        {(JSON.parse(selectedOrder.itemsJson || "[]") as Array<{ title: string; qty: number; price: number }>).map(
                          (it, idx) => (
                            <div key={idx} className="flex justify-between">
                              <span>{it.title} &times; {it.qty}</span>
                              <span className="font-semibold">${(it.qty * it.price).toFixed(2)}</span>
                            </div>
                          )
                        )}
                      </div>
                      <div className="pt-2 border-t border-[var(--border)] flex flex-wrap gap-2">
                        {selectedOrder.paymentStatus !== "Paid" && (
                          <button
                            onClick={() => void updateOrderStatus(selectedOrder.id, { paymentStatus: "Paid" })}
                            className="px-3 py-1.5 rounded-lg bg-[var(--success)] text-white text-[11px] font-semibold hover:opacity-90 transition"
                          >
                            Mark as paid
                          </button>
                        )}
                        {selectedOrder.fulfillmentStatus !== "Fulfilled" && (
                          <button
                            onClick={() =>
                              void updateOrderStatus(selectedOrder.id, { fulfillmentStatus: "Fulfilled" })
                            }
                            className="px-3 py-1.5 rounded-lg border border-[var(--border)] text-[11px] font-semibold hover:bg-[var(--content)] transition"
                          >
                            Mark as fulfilled
                          </button>
                        )}
                      </div>
                    </>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* CUSTOMERS TAB */}
          {activeTab === "customers" && (
            <div className="page-enter space-y-4">
              <h1 className="text-xl font-bold">Customers</h1>
              <div className="rounded-xl bg-[var(--card)] border border-[var(--border)] overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[var(--border)] bg-[var(--content)] text-[var(--muted-foreground)]">
                    <tr>
                      <th className="p-3">Customer</th>
                      <th className="p-3">Phone</th>
                      <th className="p-3">Email</th>
                      <th className="p-3 text-right">Order Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border)]">
                    {orders.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="p-8 text-center text-[var(--muted-foreground)]">
                          No customers yet.
                        </td>
                      </tr>
                    ) : (
                      orders.map((o) => (
                        <tr key={o.id}>
                          <td className="p-3 font-medium">{o.customerName}</td>
                          <td className="p-3 font-mono">{o.customerPhone}</td>
                          <td className="p-3">{o.customerEmail || "Not provided"}</td>
                          <td className="p-3 text-right font-semibold">${o.total.toFixed(2)}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* PAYMENTS TAB */}
          {activeTab === "payments" && (
            <div className="page-enter space-y-5">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <h1 className="text-xl font-bold">Payments</h1>
                  <p className="text-xs text-[var(--muted-foreground)]">
                    Add the accounts customers should pay into: EasyPaisa, JazzCash, any bank, or PayPal.
                    Cash on Delivery is always available at checkout.
                  </p>
                </div>
                <button
                  onClick={openAddPayment}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[var(--primary)] text-[var(--primary-foreground)] text-xs font-semibold shadow-sm hover:opacity-90 transition"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add payment method
                </button>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                <div className="lg:col-span-7 space-y-3">
                  {paymentMethods.length === 0 ? (
                    <div className="p-8 rounded-xl bg-[var(--card)] border border-[var(--border)] text-center space-y-2">
                      <Wallet className="w-8 h-8 mx-auto text-[var(--muted-foreground)]" />
                      <div className="text-sm font-semibold">No payment methods yet</div>
                      <p className="text-xs text-[var(--muted-foreground)] max-w-sm mx-auto">
                        Add your EasyPaisa, JazzCash, bank account, or PayPal details. They will appear on the
                        checkout page so customers know where to send money.
                      </p>
                      <button
                        onClick={openAddPayment}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[var(--border)] text-xs font-semibold hover:bg-[var(--content)] transition"
                      >
                        <Plus className="w-3.5 h-3.5" /> Add your first account
                      </button>
                    </div>
                  ) : (
                    paymentMethods.map((method) => (
                      <div
                        key={method.id}
                        className="p-4 rounded-xl bg-[var(--card)] border border-[var(--border)] space-y-3 text-xs"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="px-2 py-0.5 rounded-md border border-[var(--border)] bg-[var(--content)] text-[10px] font-semibold uppercase tracking-wide">
                              {paymentTypeLabel(method.type)}
                            </span>
                            <span className="font-semibold text-sm">{method.label}</span>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                                method.isActive
                                  ? "border-[var(--success)]/40 bg-[var(--success)]/10 text-[var(--success)]"
                                  : "border-[var(--border)] bg-[var(--content)] text-[var(--muted-foreground)]"
                              }`}
                            >
                              {method.isActive ? "Active" : "Hidden"}
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <button
                              onClick={() => void togglePaymentMethod(method)}
                              className="px-2.5 py-1.5 rounded-lg border border-[var(--border)] text-[11px] font-medium hover:bg-[var(--content)] transition"
                            >
                              {method.isActive ? "Hide" : "Show"}
                            </button>
                            <button
                              onClick={() => openEditPayment(method)}
                              className="p-1.5 rounded-lg border border-[var(--border)] hover:bg-[var(--content)] transition"
                              title="Edit payment method"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => void deletePaymentMethod(method)}
                              className="p-1.5 rounded-lg border border-[var(--border)] text-[var(--error)] hover:bg-[var(--error)]/10 transition"
                              title="Delete payment method"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <div>
                            <div className="text-[10px] text-[var(--muted-foreground)]">Account holder</div>
                            <div className="font-medium">{method.accountName}</div>
                          </div>
                          <div>
                            <div className="text-[10px] text-[var(--muted-foreground)]">
                              Account / IBAN / number
                            </div>
                            <div className="font-mono font-semibold break-all">{method.accountNumber}</div>
                          </div>
                          {method.bankName && (
                            <div>
                              <div className="text-[10px] text-[var(--muted-foreground)]">Bank</div>
                              <div className="font-medium">{method.bankName}</div>
                            </div>
                          )}
                          {method.country && (
                            <div>
                              <div className="text-[10px] text-[var(--muted-foreground)]">Country</div>
                              <div className="font-medium">{method.country}</div>
                            </div>
                          )}
                        </div>

                        {method.instructions && (
                          <div className="p-2.5 rounded-lg bg-[var(--content)] border border-[var(--border)] text-[11px] text-[var(--muted-foreground)]">
                            {method.instructions}
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </div>

                <div className="lg:col-span-5">
                  <div className="p-5 rounded-xl bg-[var(--card)] border border-[var(--border)] space-y-4 text-xs">
                    <div className="flex items-center gap-2 font-bold text-sm">
                      <Wallet className="w-4 h-4 text-[var(--primary)]" />
                      How payouts work
                    </div>
                    <ol className="space-y-3 text-[var(--muted-foreground)]">
                      <li className="flex gap-2.5">
                        <span className="w-5 h-5 rounded-full bg-[var(--content)] border border-[var(--border)] flex items-center justify-center text-[10px] font-semibold text-[var(--foreground)] shrink-0">
                          1
                        </span>
                        <span>
                          Add any account you want customers to pay into — EasyPaisa, JazzCash, bank, PayPal,
                          or another method.
                        </span>
                      </li>
                      <li className="flex gap-2.5">
                        <span className="w-5 h-5 rounded-full bg-[var(--content)] border border-[var(--border)] flex items-center justify-center text-[10px] font-semibold text-[var(--foreground)] shrink-0">
                          2
                        </span>
                        <span>
                          Customers see the method and bank name at checkout. Full account details appear after
                          they place the order.
                        </span>
                      </li>
                      <li className="flex gap-2.5">
                        <span className="w-5 h-5 rounded-full bg-[var(--content)] border border-[var(--border)] flex items-center justify-center text-[10px] font-semibold text-[var(--foreground)] shrink-0">
                          3
                        </span>
                        <span>
                          When the money arrives, confirm the transaction ID in Orders and mark the order as paid.
                        </span>
                      </li>
                    </ol>
                    <div className="p-3 rounded-lg border border-[var(--warning)]/40 bg-[var(--warning)]/10 text-[11px] text-[var(--warning)]">
                      Enter only your own account details. Never ask customers for their PIN, password, OTP, or
                      card CVV.
                    </div>
                    <div className="flex items-start gap-2 p-3 rounded-lg bg-[var(--content)] border border-[var(--border)] text-[10px] text-[var(--muted-foreground)]">
                      <ShieldCheck className="w-4 h-4 shrink-0 text-[var(--success)]" />
                      <span>
                        Cash on Delivery is always available at checkout, even if you add no online account.
                      </span>
                    </div>
                  </div>
                </div>
              </div>
              {showPaymentForm && (
                <div
                  className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-sm sm:p-6"
                  onMouseDown={closePaymentForm}
                >
                  <form
                    onSubmit={(event) => {
                      event.preventDefault();
                      void savePaymentMethod();
                    }}
                    onMouseDown={(event) => event.stopPropagation()}
                    className="w-full sm:max-w-2xl max-h-[92vh] flex flex-col bg-[var(--card)] border border-[var(--border)] rounded-t-2xl sm:rounded-2xl shadow-2xl overflow-hidden text-xs"
                  >
                    <div className="flex items-start justify-between gap-4 px-5 py-4 border-b border-[var(--border)] shrink-0">
                      <div className="flex items-start gap-3">
                        <div className="w-9 h-9 rounded-xl bg-[var(--primary)]/10 text-[var(--primary)] flex items-center justify-center shrink-0">
                          <Wallet className="w-4 h-4" />
                        </div>
                        <div>
                          <div className="text-sm font-bold">
                            {editingPaymentId ? "Edit payment method" : "Add payment method"}
                          </div>
                          <div className="text-[11px] text-[var(--muted-foreground)]">
                            Customers pay into this account at checkout.
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={closePaymentForm}
                        className="p-1.5 rounded-lg border border-[var(--border)] hover:bg-[var(--content)] transition"
                        aria-label="Close"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="overflow-y-auto p-5 space-y-5">
                      <section className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <div className="text-[10px] font-semibold uppercase tracking-wide text-[var(--muted-foreground)]">
                            1 · Choose type
                          </div>
                          <div className="text-[10px] text-[var(--muted-foreground)]">
                            You can change this later
                          </div>
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                          {PAYMENT_TYPE_OPTIONS.map((option) => {
                            const Icon = option.icon;
                            const selected = pmType === option.value;
                            return (
                              <button
                                key={option.value}
                                type="button"
                                onClick={() => choosePaymentType(option.value)}
                                className={`relative flex flex-col items-start gap-1.5 p-3 rounded-xl border text-left transition ${
                                  selected
                                    ? "border-[var(--primary)] bg-[var(--primary)]/5 ring-1 ring-[var(--primary)]"
                                    : "border-[var(--border)] hover:border-[var(--primary)]/40 hover:bg-[var(--content)]"
                                }`}
                              >
                                <Icon
                                  className={`w-4 h-4 ${
                                    selected ? "text-[var(--primary)]" : "text-[var(--muted-foreground)]"
                                  }`}
                                />
                                <span className="text-[11px] font-semibold leading-tight">{option.label}</span>
                                <span className="text-[10px] text-[var(--muted-foreground)] leading-tight">
                                  {option.hint}
                                </span>
                                {selected && (
                                  <span className="absolute top-2 right-2 w-4 h-4 rounded-full bg-[var(--primary)] text-[var(--primary-foreground)] flex items-center justify-center">
                                    <Check className="w-2.5 h-2.5" />
                                  </span>
                                )}
                              </button>
                            );
                          })}
                        </div>
                      </section>

                      <section className="space-y-3">
                        <div>
                          <div className="text-[10px] font-semibold uppercase tracking-wide text-[var(--muted-foreground)]">
                            2 · Account details
                          </div>
                          <p className="text-[11px] text-[var(--muted-foreground)] mt-0.5">
                            Only the display name and bank name appear on checkout. Full account details are
                            shown after an order is placed.
                          </p>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <label className="space-y-1 block sm:col-span-2">
                            <span className="font-medium">Display name *</span>
                            <input
                              required
                              value={pmLabel}
                              onChange={(e) => setPmLabel(e.target.value)}
                              placeholder={
                                pmType === "bank"
                                  ? "e.g. Meezan Bank — Main account"
                                  : pmType === "paypal"
                                    ? "e.g. PayPal — Store"
                                    : "e.g. EasyPaisa — Store"
                              }
                              maxLength={80}
                              className="w-full px-3 py-2 rounded-lg bg-[var(--content)] border border-[var(--border)]"
                            />
                            <span className="text-[10px] text-[var(--muted-foreground)]">
                              Shown to customers at checkout.
                            </span>
                          </label>

                          <label className="space-y-1 block">
                            <span className="font-medium">Account holder name *</span>
                            <input
                              required
                              value={pmAccountName}
                              onChange={(e) => setPmAccountName(e.target.value)}
                              placeholder="Name on the account"
                              maxLength={120}
                              className="w-full px-3 py-2 rounded-lg bg-[var(--content)] border border-[var(--border)]"
                            />
                          </label>

                          <label className="space-y-1 block">
                            <span className="font-medium">
                              {pmType === "paypal"
                                ? "PayPal email *"
                                : pmType === "bank"
                                  ? "Account number / IBAN *"
                                  : "Wallet / account number *"}
                            </span>
                            <input
                              required
                              value={pmAccountNumber}
                              onChange={(e) => setPmAccountNumber(e.target.value)}
                              placeholder={
                                pmType === "paypal"
                                  ? "store@example.com"
                                  : pmType === "bank"
                                    ? "PK00 XXXX 0000 0000 0000 0000"
                                    : "03xx xxxxxxx"
                              }
                              maxLength={140}
                              className="w-full px-3 py-2 rounded-lg bg-[var(--content)] border border-[var(--border)]"
                            />
                          </label>

                          <label className="space-y-1 block">
                            <span className="font-medium">
                              {pmType === "bank" ? "Bank name" : "Provider / bank name (optional)"}
                            </span>
                            <input
                              value={pmBankName}
                              onChange={(e) => setPmBankName(e.target.value)}
                              placeholder={pmType === "bank" ? "Any bank, any country" : "e.g. HBL, UBL, Wise"}
                              maxLength={120}
                              className="w-full px-3 py-2 rounded-lg bg-[var(--content)] border border-[var(--border)]"
                            />
                          </label>

                          <label className="space-y-1 block">
                            <span className="font-medium">Country (optional)</span>
                            <input
                              value={pmCountry}
                              onChange={(e) => setPmCountry(e.target.value)}
                              placeholder="e.g. Pakistan"
                              maxLength={80}
                              className="w-full px-3 py-2 rounded-lg bg-[var(--content)] border border-[var(--border)]"
                            />
                          </label>

                          <label className="space-y-1 block sm:col-span-2">
                            <span className="font-medium">Instructions for customers (optional)</span>
                            <textarea
                              rows={2}
                              value={pmInstructions}
                              onChange={(e) => setPmInstructions(e.target.value)}
                              placeholder="e.g. Send payment, then enter your transaction ID at checkout."
                              maxLength={500}
                              className="w-full px-3 py-2 rounded-lg bg-[var(--content)] border border-[var(--border)]"
                            />
                          </label>
                        </div>
                      </section>

                      <label className="flex items-start gap-3 p-3 rounded-xl border border-[var(--border)] bg-[var(--content)] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={pmActive}
                          onChange={(e) => setPmActive(e.target.checked)}
                          className="mt-0.5 accent-[var(--primary)]"
                        />
                        <span>
                          <span className="block font-semibold">Show at checkout</span>
                          <span className="block text-[11px] text-[var(--muted-foreground)]">
                            Customers can choose this account when paying online.
                          </span>
                        </span>
                      </label>

                      <div className="flex items-start gap-2 p-3 rounded-xl bg-[var(--content)] border border-[var(--border)] text-[10px] text-[var(--muted-foreground)]">
                        <ShieldCheck className="w-4 h-4 shrink-0 text-[var(--success)]" />
                        <span>
                          Use only your own account details. Never enter a customer&apos;s PIN, password, OTP
                          or card CVV.
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center justify-end gap-2 px-5 py-3 border-t border-[var(--border)] bg-[var(--card)] shrink-0">
                      <button
                        type="button"
                        onClick={closePaymentForm}
                        className="px-3.5 py-2 rounded-lg border border-[var(--border)] font-semibold hover:bg-[var(--content)] transition"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={pmSaving}
                        className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-[var(--primary)] text-[var(--primary-foreground)] font-semibold hover:opacity-90 transition disabled:opacity-60"
                      >
                        {pmSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                        {pmSaving ? "Saving..." : editingPaymentId ? "Save changes" : "Add payment method"}
                      </button>
                    </div>
                  </form>
                </div>
              )}
            </div>
          )}

          {/* THEMES & DEPLOY TAB (NO INBUILT THEMES) */}
          {(activeTab === "themes" || activeTab === "deploy") && (
            <div className="page-enter space-y-5 text-xs">
              <div>
                <h1 className="text-xl font-bold">Themes &amp; Deployment</h1>
                <p className="text-[var(--muted-foreground)]">
                  No inbuilt themes. Upload your custom theme to deploy via GitHub &amp; Gemini to Vercel, or connect an external URL (Netlify, etc.).
                </p>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                <div className="p-5 rounded-xl bg-[var(--card)] border border-[var(--border)] space-y-3">
                  <div className="font-semibold text-sm">Upload Custom Theme &rarr; GitHub &rarr; Gemini &rarr; Vercel</div>
                  <input
                    type="file"
                    accept=".zip"
                    onChange={(e) => setThemeZipFile(e.target.files?.[0] || null)}
                    className="block"
                  />
                  <button
                    onClick={() => {
                      setGithubConnected(true);
                      notify("GitHub connected.");
                    }}
                    className="w-full py-2 rounded-lg border border-[var(--border)] font-medium"
                  >
                    {githubConnected ? "GitHub Connected (@merchant)" : "Connect GitHub Account"}
                  </button>
                  <button
                    onClick={deployCustomTheme}
                    className="w-full py-2.5 rounded-lg bg-[var(--primary)] text-[var(--primary-foreground)] font-semibold"
                  >
                    Complete with Gemini &amp; Deploy to Vercel
                  </button>
                  {deployLog.length > 0 && (
                    <div className="p-3 rounded-lg bg-[var(--content)] font-mono space-y-1">
                      {deployLog.map((l, i) => (
                        <div key={i}>{l}</div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="p-5 rounded-xl bg-[var(--card)] border border-[var(--border)] space-y-3">
                  <div className="font-semibold text-sm">Connect External Hosted Theme URL</div>
                  <p className="text-[var(--muted-foreground)]">
                    Hosted on Netlify or another provider? Paste your theme URL to connect it to <code>/api/storefront/listings</code>.
                  </p>
                  <input
                    type="url"
                    value={externalUrlInput}
                    onChange={(e) => setExternalUrlInput(e.target.value)}
                    placeholder="https://my-theme.netlify.app"
                    className="w-full px-3 py-2 rounded-lg bg-[var(--content)] border border-[var(--border)]"
                  />
                  <button
                    onClick={connectExternalThemeUrl}
                    className="w-full py-2.5 rounded-lg bg-[var(--primary)] text-[var(--primary-foreground)] font-semibold"
                  >
                    Connect External URL
                  </button>
                  {themeConfig?.externalUrl && (
                    <div className="text-[var(--success)] font-medium">
                      Connected: {themeConfig.externalUrl}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Delete Product Modal */}
      {deleteModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-[var(--card)] border border-[var(--border)] p-5 space-y-4 text-xs">
            <div className="font-bold text-sm">Delete {title}?</div>
            <p className="text-[var(--muted-foreground)]">
              This will permanently remove the product from Zorith Commerce. This cannot be undone.
            </p>
            <div className="flex justify-end gap-2">
              <button onClick={() => setDeleteModalOpen(false)} className="px-3 py-2 rounded-lg border border-[var(--border)]">
                Cancel
              </button>
              <button
                onClick={confirmDeleteProduct}
                className="px-3 py-2 rounded-lg bg-[var(--error)] text-white font-semibold"
              >
                Delete product
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Import / Export Products Modal */}
      {importExportOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-2xl bg-[var(--card)] border border-[var(--border)] p-5 space-y-4 text-xs">
            <div className="flex items-center justify-between">
              <div>
                <div className="font-bold text-sm">
                  {importExportMode === "import" ? "Import products" : "Export products"}
                </div>
                <div className="text-[11px] text-[var(--muted-foreground)]">
                  {importExportMode === "import"
                    ? "Upload a Shopify, Daraz or Zorith product CSV."
                    : "Download your catalog to move it to another platform."}
                </div>
              </div>
              <button
                onClick={() => setImportExportOpen(false)}
                className="px-2 py-1 rounded border border-[var(--border)]"
              >
                Close
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {(["shopify", "daraz", "zorith"] as const).map((format) => (
                <button
                  key={format}
                  onClick={() => setCsvFormat(format)}
                  className={`py-2 rounded-lg border text-[11px] font-semibold capitalize transition ${
                    csvFormat === format
                      ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-foreground)]"
                      : "border-[var(--border)] hover:bg-[var(--content)]"
                  }`}
                >
                  {format}
                </button>
              ))}
            </div>

            {importExportMode === "import" ? (
              <div className="space-y-3">
                <p className="text-[11px] text-[var(--muted-foreground)] leading-relaxed">
                  The columns are detected automatically, so the selected format is only a hint.
                  Products with an existing SKU are updated; new products are created.
                </p>

                <label
                  className={`flex flex-col items-center justify-center gap-1.5 p-6 rounded-xl border-2 border-dashed cursor-pointer transition ${
                    importing
                      ? "border-[var(--primary)] bg-[var(--content)]"
                      : "border-[var(--border)] hover:border-[var(--primary)] hover:bg-[var(--content)]"
                  }`}
                >
                  <input
                    type="file"
                    accept=".csv,text/csv"
                    className="hidden"
                    disabled={importing}
                    onChange={(event) => {
                      const file = event.target.files?.[0];
                      event.target.value = "";
                      if (file) void importProductsCsv(file);
                    }}
                  />
                  {importing ? (
                    <Loader2 className="w-5 h-5 animate-spin text-[var(--primary)]" />
                  ) : (
                    <UploadCloud className="w-5 h-5 text-[var(--muted-foreground)]" />
                  )}
                  <span className="font-semibold">
                    {importing ? "Importing products..." : "Click to choose a CSV file"}
                  </span>
                  <span className="text-[10px] text-[var(--muted-foreground)]">
                    Shopify / Daraz export CSV · maximum 5 MB
                  </span>
                </label>

                {importError && (
                  <div className="p-3 rounded-lg border border-[var(--error)]/40 bg-[var(--error)]/10 text-[var(--error)]">
                    {importError}
                  </div>
                )}

                {importResult && (
                  <div className="p-3 rounded-lg bg-[var(--content)] border border-[var(--border)] space-y-2">
                    <div className="font-semibold">
                      {importResult.created} created · {importResult.updated} updated ·{" "}
                      {importResult.skipped} skipped
                    </div>
                    {importResult.errors && importResult.errors.length > 0 && (
                      <ul className="list-disc pl-4 space-y-0.5 text-[var(--warning)]">
                        {importResult.errors.slice(0, 6).map((message, index) => (
                          <li key={index}>{message}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-3">
                <p className="text-[11px] text-[var(--muted-foreground)] leading-relaxed">
                  Export all products as a <span className="font-semibold capitalize">{csvFormat}</span> CSV.
                  You can open it in Excel or upload it back to Shopify / Daraz.
                </p>
                <button
                  onClick={() => void downloadProductsCsv(csvFormat)}
                  disabled={exporting}
                  className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-lg bg-[var(--primary)] text-[var(--primary-foreground)] font-semibold hover:opacity-90 transition disabled:opacity-60"
                >
                  {exporting ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Download className="w-4 h-4" />
                  )}
                  {exporting ? "Preparing CSV..." : `Download ${csvFormat} CSV`}
                </button>
                <p className="text-[10px] text-[var(--muted-foreground)]">
                  Images are included only when they are public URLs (http/https). Local uploaded
                  files stay on this server.
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Auth & 4-Letter Recovery Modal */}
      {authModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-[var(--card)] border border-[var(--border)] p-5 space-y-4 text-xs">
            <div className="flex items-center justify-between">
              <div className="font-bold text-sm">
                {authMode === "login" ? "Sign in to Zorith Commerce" : "Account Recovery (listingon4@gmail.com)"}
              </div>
              <button onClick={() => setAuthModalOpen(false)} className="px-2 py-1 rounded border border-[var(--border)]">
                Close
              </button>
            </div>

            {authMode === "login" ? (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-2">
                  <button onClick={() => { setAuthModalOpen(false); notify("Signed in with Google."); }} className="py-2 rounded-lg border border-[var(--border)]">Google</button>
                  <button onClick={() => { setAuthModalOpen(false); notify("Signed in with GitHub."); }} className="py-2 rounded-lg border border-[var(--border)]">GitHub</button>
                </div>
                <button onClick={() => setAuthMode("forgot")} className="text-[var(--link)] underline">
                  Forgot password? (Get 4-letter code)
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex gap-2">
                  <input
                    type="email"
                    value={recoveryEmail}
                    onChange={(e) => setRecoveryEmail(e.target.value)}
                    placeholder="merchant@store.com"
                    className="flex-1 px-3 py-2 rounded-lg bg-[var(--content)] border border-[var(--border)]"
                  />
                  <button onClick={sendRecoveryCode} className="px-3 py-2 rounded-lg bg-[var(--primary)] text-[var(--primary-foreground)] font-semibold">
                    Send Code
                  </button>
                </div>

                {recoverySent && (
                  <div className="p-3 rounded-lg bg-[var(--content)] border border-[var(--border)] space-y-2">
                    <div className="text-[var(--success)]">Check your email for the 4-letter code</div>
                    <input
                      maxLength={4}
                      value={recoveryCodeInput}
                      onChange={(e) => setRecoveryCodeInput(e.target.value.toUpperCase())}
                      placeholder="4-letter code"
                      className="w-full px-3 py-2 rounded-lg bg-[var(--card)] border border-[var(--border)] uppercase font-mono tracking-widest"
                    />
                    <input
                      type="password"
                      value={newPasswordInput}
                      onChange={(e) => setNewPasswordInput(e.target.value)}
                      placeholder="New password (optional)"
                      className="w-full px-3 py-2 rounded-lg bg-[var(--card)] border border-[var(--border)]"
                    />
                    <div className="flex gap-2">
                      <button onClick={() => verifyRecoveryCode(false)} className="flex-1 py-2 rounded-lg border border-[var(--primary)] text-[var(--primary)] font-semibold">
                        Enter Store
                      </button>
                      <button onClick={() => verifyRecoveryCode(true)} className="flex-1 py-2 rounded-lg bg-[var(--primary)] text-[var(--primary-foreground)] font-semibold">
                        Reset &amp; Enter
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {toast && (
        <div className="fixed bottom-4 right-4 z-50 px-4 py-2.5 rounded-xl bg-[var(--card)] border border-[var(--primary)] text-xs font-medium shadow-lg">
          {toast}
        </div>
      )}
    </div>
  );
}
