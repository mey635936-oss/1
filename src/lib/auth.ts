import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import type { NextRequest } from "next/server";

export const SESSION_COOKIE = "zorith_session";
export const OAUTH_STATE_COOKIE = "zorith_oauth_state";
export const SESSION_MAX_AGE = 60 * 60 * 24 * 7; // 7 days

export interface SessionUser {
  id: string;
  email: string;
  name: string;
  provider: string;
}

function sessionSecret(): string {
  const secret = (process.env.AUTH_SECRET || "").trim();
  if (secret.length >= 32) return secret;

  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "AUTH_SECRET is missing or too short. Set a random 64+ character AUTH_SECRET in .env before starting the server."
    );
  }
  return "zorith-development-secret-change-me";
}

export function signSession(user: SessionUser): string {
  const payload = Buffer.from(
    JSON.stringify({ ...user, exp: Date.now() + SESSION_MAX_AGE * 1000 })
  ).toString("base64url");
  const signature = createHmac("sha256", sessionSecret()).update(payload).digest("base64url");
  return `${payload}.${signature}`;
}

export function verifySession(token: string | undefined | null): SessionUser | null {
  if (!token) return null;
  const [payload, signature] = token.split(".");
  if (!payload || !signature) return null;

  const expected = createHmac("sha256", sessionSecret()).update(payload).digest("base64url");
  const given = Buffer.from(signature);
  const wanted = Buffer.from(expected);
  if (given.length !== wanted.length || !timingSafeEqual(given, wanted)) return null;

  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as SessionUser & {
      exp?: number;
    };
    if (typeof data.exp !== "number" || data.exp < Date.now()) return null;
    if (!data.id || !data.email) return null;
    return { id: data.id, email: data.email, name: data.name || "", provider: data.provider || "email" };
  } catch {
    return null;
  }
}

export function isGoogleConfigured(): boolean {
  return Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
}

/**
 * Public origin of the app.
 * - Set NEXT_PUBLIC_APP_URL to your real/public origin (recommended).
 * - Falls back to the request origin; maps 0.0.0.0 to localhost for local use.
 */
export function getAppUrl(req: NextRequest): string {
  const configured = (process.env.NEXT_PUBLIC_APP_URL || "").trim().replace(/\/+$/, "");
  if (configured) return configured;
  const origin = req.nextUrl.origin.replace(/\/+$/, "");
  return origin.replace(/^https?:\/\/0\.0\.0\.0(?=[:/]|$)/, "http://localhost");
}

export function googleRedirectUri(appUrl: string): string {
  return `${appUrl}/api/auth/google/callback`;
}

export function createOAuthState(): string {
  return randomBytes(24).toString("hex");
}

export function sessionCookieOptions(appUrl: string) {
  const secure = appUrl.startsWith("https://");
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure,
    path: "/",
    maxAge: SESSION_MAX_AGE,
  };
}

export const AUTH_ERROR_MESSAGES: Record<string, string> = {
  google_not_configured:
    "Google sign-in isn't configured yet. Add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET to .env, then restart the server.",
  google_denied: "Google sign-in was cancelled.",
  google_state: "Your sign-in session expired. Please try again.",
  google_token: "Google sign-in failed while exchanging the code. Check your OAuth client settings.",
  google_email: "Google did not return a verified email address, so we can't sign you in.",
  google_failed: "Google sign-in failed. Please try again.",
};
