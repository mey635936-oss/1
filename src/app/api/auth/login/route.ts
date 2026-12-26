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
    const email = String(body.email || "").trim().toLowerCase();
    const password = String(body.password || "");

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
    }
    if (!password) {
      return NextResponse.json({ error: "Enter your password." }, { status: 400 });
    }

    const ip = clientIp(req);
    const ipLimit = rateLimit(`login-ip:${ip}`, 30, 10 * 60 * 1000);
    if (!ipLimit.ok) {
      return NextResponse.json(
        { error: `Too many sign-in attempts. Try again in ${ipLimit.retryAfter} seconds.` },
        { status: 429 }
      );
    }
    const emailLimit = rateLimit(`login:${ip}:${email}`, 10, 10 * 60 * 1000);
    if (!emailLimit.ok) {
      return NextResponse.json(
        { error: `Too many sign-in attempts. Try again in ${emailLimit.retryAfter} seconds.` },
        { status: 429 }
      );
    }

    const user = await prisma.user.findUnique({ where: { email } });

    if (!user) {
      return NextResponse.json(
        {
          error: "No account found with this email. Please create an account first.",
          code: "no_account",
        },
        { status: 404 }
      );
    }

    if (!user.passwordHash) {
      return NextResponse.json(
        {
          error: "This account has no password set. Please sign in with Google.",
          code: "use_google",
        },
        { status: 400 }
      );
    }

    const passwordOk = await bcrypt.compare(password, user.passwordHash);
    if (!passwordOk) {
      return NextResponse.json(
        { error: "Incorrect password. Please try again.", code: "wrong_password" },
        { status: 401 }
      );
    }

    const name = user.name || email.split("@")[0];
    const res = NextResponse.json({
      user: { id: user.id, email: user.email, name },
    });
    res.cookies.set(
      SESSION_COOKIE,
      signSession({ id: user.id, email: user.email, name, provider: user.provider }),
      sessionCookieOptions(appUrl)
    );
    return res;
  } catch {
    return NextResponse.json(
      { error: "Could not sign in right now. Please try again." },
      { status: 500 }
    );
  }
}
