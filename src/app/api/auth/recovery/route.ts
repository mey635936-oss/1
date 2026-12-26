import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { generateFourLetterCode, sendRecoveryCodeEmail } from "@/lib/mailer";
import { clientIp } from "@/lib/api-auth";
import { rateLimit } from "@/lib/rate-limit";
import {
  getAppUrl,
  SESSION_COOKIE,
  sessionCookieOptions,
  signSession,
} from "@/lib/auth";

export const dynamic = "force-dynamic";

const WINDOW_MS = 15 * 60 * 1000;
const GENERIC_SENT = "If that email has an account, a recovery code has been sent.";
const INVALID_CODE = "Invalid or expired code.";

export async function POST(req: NextRequest) {
  let body: { action?: string; email?: string; code?: string; newPassword?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const action = body.action;
  const email = String(body.email || "").trim().toLowerCase();
  const ip = clientIp(req);

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
  }

  try {
    if (action === "send") {
      const limit = rateLimit(`recovery-send:${ip}:${email}`, 3, WINDOW_MS);
      if (!limit.ok) {
        return NextResponse.json(
          { error: `Too many attempts. Try again in ${limit.retryAfter} seconds.` },
          { status: 429 }
        );
      }

      const user = await prisma.user.findUnique({ where: { email } });
      if (!user) {
        // Do not reveal whether an account exists.
        return NextResponse.json({ sent: true, message: GENERIC_SENT });
      }

      const code = generateFourLetterCode();
      const created = await prisma.recoveryCode.create({
        data: {
          userId: user.id,
          code,
          expiresAt: new Date(Date.now() + WINDOW_MS),
        },
      });

      const mail = await sendRecoveryCodeEmail(email, code);
      if (!mail.sent) {
        await prisma.recoveryCode.delete({ where: { id: created.id } }).catch(() => {});
        return NextResponse.json(
          {
            error:
              "Email sending is not configured correctly. Check SMTP_USER and SMTP_PASS in .env, then restart the server.",
          },
          { status: 503 }
        );
      }

      return NextResponse.json({ sent: true, message: GENERIC_SENT });
    }

    if (action === "verify") {
      const limit = rateLimit(`recovery-verify:${ip}:${email}`, 5, WINDOW_MS);
      if (!limit.ok) {
        return NextResponse.json(
          { error: `Too many attempts. Try again in ${limit.retryAfter} seconds.` },
          { status: 429 }
        );
      }

      const codeInput = String(body.code || "").trim().toUpperCase();
      if (!codeInput) {
        return NextResponse.json({ error: "Enter the 4-letter code." }, { status: 400 });
      }

      const newPassword = body.newPassword === undefined ? null : String(body.newPassword);
      if (newPassword !== null && newPassword.length < 8) {
        return NextResponse.json(
          { error: "New password must be at least 8 characters." },
          { status: 400 }
        );
      }

      const user = await prisma.user.findUnique({ where: { email } });
      if (!user) {
        return NextResponse.json({ error: INVALID_CODE }, { status: 400 });
      }

      const record = await prisma.recoveryCode.findFirst({
        where: {
          userId: user.id,
          code: codeInput,
          used: false,
          expiresAt: { gt: new Date() },
        },
        orderBy: { createdAt: "desc" },
      });

      if (!record) {
        return NextResponse.json({ error: INVALID_CODE }, { status: 400 });
      }

      const passwordHash = newPassword ? await bcrypt.hash(newPassword, 10) : null;

      await prisma.$transaction([
        prisma.recoveryCode.updateMany({
          where: { userId: user.id, used: false },
          data: { used: true },
        }),
        ...(passwordHash
          ? [prisma.user.update({ where: { id: user.id }, data: { passwordHash } })]
          : []),
      ]);

      const name = user.name || email.split("@")[0];
      const res = NextResponse.json({
        verified: true,
        user: { id: user.id, email: user.email, name },
      });
      res.cookies.set(
        SESSION_COOKIE,
        signSession({ id: user.id, email: user.email, name, provider: user.provider }),
        sessionCookieOptions(getAppUrl(req))
      );
      return res;
    }

    return NextResponse.json({ error: "Invalid action." }, { status: 400 });
  } catch (err) {
    console.error("recovery error", err);
    return NextResponse.json(
      { error: "Recovery could not be completed. Please try again." },
      { status: 500 }
    );
  }
}
