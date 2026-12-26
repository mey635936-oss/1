import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { SESSION_COOKIE, verifySession } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  const store = await cookies();
  const user = verifySession(store.get(SESSION_COOKIE)?.value);
  if (!user) return NextResponse.json({ user: null });
  return NextResponse.json({ user });
}
