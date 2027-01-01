import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  COOKIE_OTP_CHALLENGE,
  COOKIE_VERIFIED_SESSION,
  clearedCookieOptions,
  getClientIp
} from "@/lib/security/cookies";
import { sha256Hex } from "@/lib/security/crypto";
import { verifySameOrigin } from "@/lib/security/csrf";
import { writeAuditLog } from "@/lib/auth/audit";

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  }

  const cookieStore = await cookies();
  const rawVerified = cookieStore.get(COOKIE_VERIFIED_SESSION)?.value;
  const admin = createAdminClient();
  const supabase = await createClient();

  let userId: string | null = null;
  if (supabase) {
    const { data } = await supabase.auth.getUser();
    userId = data.user?.id ?? null;
    await supabase.auth.signOut();
  }

  if (rawVerified && admin) {
    await admin
      .from("verified_sessions")
      .update({ revoked_at: new Date().toISOString(), revoked_reason: "user_logout" })
      .eq("session_token_hash", sha256Hex(rawVerified));
  }

  await writeAuditLog({
    actorUserId: userId,
    actorRole: "farmer",
    action: "auth.logout",
    resourceType: "auth",
    ip: getClientIp(request.headers)
  });

  const response = NextResponse.json({ ok: true, redirectTo: "/farmer/login" });
  response.cookies.set(COOKIE_VERIFIED_SESSION, "", clearedCookieOptions());
  response.cookies.set(COOKIE_OTP_CHALLENGE, "", clearedCookieOptions());
  return response;
}
