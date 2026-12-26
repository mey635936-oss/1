import { NextRequest, NextResponse } from "next/server";
import JSZip from "jszip";
import { prisma } from "@/lib/prisma";
import { getOrCreateDefaultStore } from "@/lib/store";
import { completeThemeWithGemini } from "@/lib/gemini";
import { forbiddenOrigin, getSessionUser, isSameOrigin, unauthorized } from "@/lib/api-auth";

export async function GET() {
  const user = await getSessionUser();
  if (!user) return unauthorized();

  const { store } = await getOrCreateDefaultStore();
  const theme = await prisma.themeConfig.findFirst({ where: { storeId: store.id } });
  return NextResponse.json({ theme });
}

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return unauthorized();
  if (!isSameOrigin(req)) return forbiddenOrigin();

  try {
    const { store } = await getOrCreateDefaultStore();
    const contentType = req.headers.get("content-type") || "";

    if (contentType.includes("multipart/form-data")) {
      const formData = await req.formData();
      const file = formData.get("themeZip") as File | null;
      const githubRepo = String(formData.get("githubRepo") || "github.com/merchant/zorith-theme");

      let fileNames: string[] = ["index.html", "product-card.tsx", "checkout.tsx"];
      if (file) {
        const buffer = await file.arrayBuffer();
        const zip = await JSZip.loadAsync(buffer);
        fileNames = Object.keys(zip.files);
      }

      const geminiResult = await completeThemeWithGemini(fileNames);
      const vercelUrl = `https://${store.slug}.vercel.app`;

      const existing = await prisma.themeConfig.findFirst({ where: { storeId: store.id } });
      const theme = existing
        ? await prisma.themeConfig.update({
            where: { id: existing.id },
            data: {
              themeName: file?.name || "Custom Theme",
              deploymentType: "vercel",
              githubRepo,
              vercelUrl,
              completedBlocks: JSON.stringify(geminiResult.wiredBlocks),
            },
          })
        : await prisma.themeConfig.create({
            data: {
              storeId: store.id,
              themeName: file?.name || "Custom Theme",
              deploymentType: "vercel",
              githubRepo,
              vercelUrl,
              completedBlocks: JSON.stringify(geminiResult.wiredBlocks),
            },
          });

      return NextResponse.json({ theme, geminiResult });
    }

    const body = await req.json();
    const externalUrl = String(body.externalUrl || "").trim();
    if (!externalUrl) {
      return NextResponse.json({ error: "External theme URL is required." }, { status: 400 });
    }

    let parsedUrl: URL;
    try {
      parsedUrl = new URL(externalUrl);
    } catch {
      return NextResponse.json({ error: "Enter a valid theme URL." }, { status: 400 });
    }
    if (parsedUrl.protocol !== "http:" && parsedUrl.protocol !== "https:") {
      return NextResponse.json({ error: "Theme URL must start with http:// or https://." }, { status: 400 });
    }

    const existing = await prisma.themeConfig.findFirst({ where: { storeId: store.id } });
    const theme = existing
      ? await prisma.themeConfig.update({
          where: { id: existing.id },
          data: {
            themeName: "External Hosted Theme",
            deploymentType: "external",
            externalUrl,
          },
        })
      : await prisma.themeConfig.create({
          data: {
            storeId: store.id,
            themeName: "External Hosted Theme",
            deploymentType: "external",
            externalUrl,
          },
        });

    return NextResponse.json({ theme });
  } catch (err) {
    console.error("theme deploy error", err);
    return NextResponse.json({ error: "Theme deployment failed." }, { status: 500 });
  }
}
