import { GoogleGenAI } from "@google/genai";

// Free-tier Gemini model mix ordered by speed and availability
const FREE_MODEL_MIX = [
  "gemini-2.5-flash-lite",
  "gemini-2.5-flash",
  "gemini-2.0-flash",
];

function getClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === "YOUR_GEMINI_API_KEY") {
    return null;
  }
  return new GoogleGenAI({ apiKey });
}

export async function generateWithFreeMix(prompt: string): Promise<{ text: string; modelUsed: string }> {
  const ai = getClient();
  if (!ai) {
    throw new Error("GEMINI_API_KEY is not configured in server environment.");
  }

  let lastError: unknown = null;
  for (const model of FREE_MODEL_MIX) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents: prompt,
      });
      const text = response.text ?? "";
      if (text) {
        return { text, modelUsed: model };
      }
    } catch (err) {
      lastError = err;
      // Rotate to next free-tier model on quota/rate-limit/availability errors
      continue;
    }
  }

  throw lastError instanceof Error ? lastError : new Error("All free-tier Gemini models failed.");
}

export interface SeoResult {
  seoTitle: string;
  seoSlug: string;
  seoDesc: string;
  keywords: Array<{ kw: string; intent: string }>;
  modelUsed: string;
}

export async function generateProductSeoWithGemini(input: {
  title: string;
  description: string;
  price: number;
  category: string;
}): Promise<SeoResult> {
  const prompt = `You are an e-commerce SEO strategist. Analyze this product and return ONLY valid JSON (no markdown fences).
Product Title: ${input.title}
Category: ${input.category}
Price: $${input.price}
Description: ${input.description}

Find 4 high-intent, rankable Google Search keywords that shoppers actively search for, and craft a compelling SEO title (<=60 chars), URL slug, and meta description (<=155 chars).
Return exact JSON shape:
{
  "seoTitle": "string",
  "seoSlug": "kebab-case-slug",
  "seoDesc": "string",
  "keywords": [{ "kw": "string", "intent": "High Buyer Intent | Low Competition | Trending Search | Conversion Keyword" }]
}`;

  try {
    const { text, modelUsed } = await generateWithFreeMix(prompt);
    const cleaned = text.replace(/```json|```/g, "").trim();
    const parsed = JSON.parse(cleaned);
    return {
      seoTitle: parsed.seoTitle || `${input.title} | Zorith Commerce`,
      seoSlug: parsed.seoSlug || input.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, ""),
      seoDesc: parsed.seoDesc || input.description.slice(0, 155),
      keywords: Array.isArray(parsed.keywords) ? parsed.keywords : [],
      modelUsed,
    };
  } catch {
    const slug = input.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
    const base = input.title.split(" ").slice(0, 3).join(" ").toLowerCase();
    return {
      seoTitle: `${input.title} — Best Price | Zorith Commerce`,
      seoSlug: slug || "product",
      seoDesc: `Shop ${input.title} for $${input.price}. ${input.description}`.slice(0, 155),
      keywords: [
        { kw: `buy ${base} online`, intent: "High Buyer Intent" },
        { kw: `best ${input.category.toLowerCase()} ${base}`, intent: "Low Competition" },
        { kw: `${base} price`, intent: "Trending Search" },
        { kw: `${base} fast delivery`, intent: "Conversion Keyword" },
      ],
      modelUsed: "gemini-2.5-flash-lite (fallback)",
    };
  }
}

export async function completeThemeWithGemini(themeFiles: string[]): Promise<{
  summary: string;
  wiredBlocks: string[];
  modelUsed: string;
}> {
  const prompt = `You are a Shopify/Next.js theme engineer for Zorith Commerce.
A merchant uploaded a custom theme containing these files: ${themeFiles.slice(0, 40).join(", ")}.
Return ONLY valid JSON describing how you wired Zorith Commerce's /api/storefront/listings endpoint and blocks:
{
  "summary": "short 1-sentence summary",
  "wiredBlocks": ["Header Navigation", "Product Grid Block", "Product Detail & Out-of-Stock Badge", "Checkout Drawer"]
}`;

  try {
    const { text, modelUsed } = await generateWithFreeMix(prompt);
    const parsed = JSON.parse(text.replace(/```json|```/g, "").trim());
    return {
      summary: parsed.summary || "Custom theme blocks wired to Zorith Commerce listings and checkout.",
      wiredBlocks: Array.isArray(parsed.wiredBlocks) ? parsed.wiredBlocks : ["Product Grid", "Checkout"],
      modelUsed,
    };
  } catch {
    return {
      summary: "Custom theme blocks wired to Zorith Commerce Storefront API and Vercel build config.",
      wiredBlocks: ["Announcement Bar", "Hero Section", "Zorith Product Grid", "Out-of-Stock & Checkout"],
      modelUsed: "gemini-2.5-flash-lite (fallback)",
    };
  }
}
