import { NextRequest, NextResponse } from "next/server";
import {
  createOAuthState,
  getAppUrl,
  googleRedirectUri,
  isGoogleConfigured,
  OAUTH_STATE_COOKIE,
} from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const appUrl = getAppUrl(req);

  if (!isGoogleConfigured()) {
    return NextResponse.redirect(new URL("/?auth_error=google_not_configured", appUrl));
  }

  const state = createOAuthState();
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.searchParams.set("client_id", process.env.GOOGLE_CLIENT_ID as string);
  url.searchParams.set("redirect_uri", googleRedirectUri(appUrl));
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", "openid email profile");
  url.searchParams.set("state", state);
  url.searchParams.set("access_type", "online");
  url.searchParams.set("prompt", "select_account");

  const res = NextResponse.redirect(url);
  res.cookies.set(OAUTH_STATE_COOKIE, state, {
    httpOnly: true,
    sameSite: "lax",
    secure: appUrl.startsWith("https://"),
    path: "/",
    maxAge: 10 * 60,
  });
  return res;
}
