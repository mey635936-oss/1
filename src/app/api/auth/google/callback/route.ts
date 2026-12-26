import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  getAppUrl,
  googleRedirectUri,
  isGoogleConfigured,
  OAUTH_STATE_COOKIE,
  SESSION_COOKIE,
  sessionCookieOptions,
  signSession,
} from "@/lib/auth";

export const dynamic = "force-dynamic";

function fail(appUrl: string, reason: string) {
  return NextResponse.redirect(new URL(`/?auth_error=${reason}`, appUrl));
}

export async function GET(req: NextRequest) {
  const appUrl = getAppUrl(req);
  const params = req.nextUrl.searchParams;

  if (!isGoogleConfigured()) return fail(appUrl, "google_not_configured");

  const googleError = params.get("error");
  const code = params.get("code");
  const state = params.get("state");
  const cookieState = req.cookies.get(OAUTH_STATE_COOKIE)?.value;

  if (googleError) return fail(appUrl, "google_denied");
  if (!code || !state || !cookieState || state !== cookieState) {
    return fail(appUrl, "google_state");
  }

  try {
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: process.env.GOOGLE_CLIENT_ID as string,
        client_secret: process.env.GOOGLE_CLIENT_SECRET as string,
        redirect_uri: googleRedirectUri(appUrl),
        grant_type: "authorization_code",
      }),
      cache: "no-store",
    });

    const tokens = (await tokenRes.json()) as { access_token?: string; error?: string };
    if (!tokenRes.ok || !tokens.access_token) return fail(appUrl, "google_token");

    const profileRes = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
      headers: { Authorization: `Bearer ${tokens.access_token}` },
      cache: "no-store",
    });
    if (!profileRes.ok) return fail(appUrl, "google_failed");

    const profile = (await profileRes.json()) as {
      sub?: string;
      email?: string;
      email_verified?: boolean;
      name?: string;
    };

    const email = (profile.email || "").trim().toLowerCase();
    if (!email || profile.email_verified === false) return fail(appUrl, "google_email");

    const name = (profile.name || "").trim() || email.split("@")[0];

    const user = await prisma.user.upsert({
      where: { email },
      update: { name, provider: "google" },
      create: { email, name, provider: "google" },
    });

    const res = NextResponse.redirect(new URL("/", appUrl));
    res.cookies.set(
      SESSION_COOKIE,
      signSession({ id: user.id, email: user.email, name, provider: "google" }),
      sessionCookieOptions(appUrl)
    );
    res.cookies.delete(OAUTH_STATE_COOKIE);
    return res;
  } catch {
    return fail(appUrl, "google_failed");
  }
}
