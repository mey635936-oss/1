import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import {
  getAppUrl,
  SESSION_COOKIE,
  sessionCookieOptions,
  signSession,
} from "@/lib/auth";
import { clientIp } from "@/lib/api-auth";
import { rateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const appUrl = getAppUrl(req);

  try {
    const body = await req.json();
    const name = String(body.name || "").trim();
    const email = String(body.email || "").trim().toLowerCase();
    const password = String(body.password || "");

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
    }
    if (name.length < 2) {
      return NextResponse.json({ error: "Enter your full name to create an account." }, { status: 400 });
    }
    if (password.length < 6) {
      return NextResponse.json(
        { error: "Password must be at least 6 characters." },
        { status: 400 }
      );
    }

    const ip = clientIp(req);
    const limit = rateLimit(`register:${ip}`, 5, 60 * 60 * 1000);
    if (!limit.ok) {
      return NextResponse.json(
        { error: `Too many accounts created. Try again in ${limit.retryAfter} seconds.` },
        { status: 429 }
      );
    }

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      if (existing.passwordHash) {
        return NextResponse.json(
          {
            error: "An account with this email already exists. Please sign in instead.",
            code: "email_exists",
          },
          { status: 409 }
        );
      }
      return NextResponse.json(
        {
          error: "This email is linked to Google. Please continue with Google.",
          code: "use_google",
        },
        { status: 409 }
      );
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await prisma.user.create({
      data: { email, name, passwordHash, provider: "email" },
    });

    const res = NextResponse.json({
      user: { id: user.id, email: user.email, name: user.name || name },
    });
    res.cookies.set(
      SESSION_COOKIE,
      signSession({
        id: user.id,
        email: user.email,
        name: user.name || name,
        provider: "email",
      }),
      sessionCookieOptions(appUrl)
    );
    return res;
  } catch (err) {
    if ((err as { code?: string }).code === "P2002") {
      return NextResponse.json(
        {
          error: "An account with this email already exists. Please sign in instead.",
          code: "email_exists",
        },
        { status: 409 }
      );
    }
    return NextResponse.json(
      { error: "Could not create the account. Please try again." },
      { status: 500 }
    );
  }
}
