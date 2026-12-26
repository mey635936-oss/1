import { NextRequest, NextResponse } from "next/server";
import { generateProductSeoWithGemini } from "@/lib/gemini";
import { forbiddenOrigin, getSessionUser, isSameOrigin, unauthorized } from "@/lib/api-auth";

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return unauthorized();
  if (!isSameOrigin(req)) return forbiddenOrigin();

  try {
    const body = await req.json();
    const result = await generateProductSeoWithGemini({
      title: String(body.title || "Product").slice(0, 200),
      description: String(body.description || "").slice(0, 5000),
      price: Number(body.price || 0),
      category: String(body.category || "General").slice(0, 100),
    });
    return NextResponse.json(result);
  } catch (err) {
    console.error("seo error", err);
    return NextResponse.json({ error: "SEO generation failed." }, { status: 500 });
  }
}
