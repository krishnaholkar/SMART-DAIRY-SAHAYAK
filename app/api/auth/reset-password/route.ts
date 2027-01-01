import { NextResponse } from "next/server";
import { resetPasswordSchema } from "@/lib/validation/auth";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { verifySameOrigin } from "@/lib/security/csrf";
import {
  COOKIE_OTP_CHALLENGE,
  COOKIE_VERIFIED_SESSION,
  clearedCookieOptions,
  getClientIp
} from "@/lib/security/cookies";
import { writeAuditLog } from "@/lib/auth/audit";

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  }

  const body = await request.json().catch(() => null);
  const parsed = resetPasswordSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "नया पासवर्ड सही से दर्ज करें।" },
      { status: 400 }
    );
  }

  const supabase = await createClient();
  if (!supabase) {
    return NextResponse.json({ error: "Auth service unavailable." }, { status: 503 });
  }

  const {
    data: { user }
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json(
      { error: "रीसेट लिंक समाप्त हो चुका है। कृपया नया रीसेट लिंक मंगवाएं।" },
      { status: 401 }
    );
  }

  const { error } = await supabase.auth.updateUser({
    password: parsed.data.password
  });

  if (error) {
    return NextResponse.json(
      { error: "पासवर्ड अपडेट नहीं हो सका। कृपया पुनः प्रयास करें।" },
      { status: 400 }
    );
  }

  // Revoke all existing verified sessions so user must re-authenticate with new password + OTP
  const admin = createAdminClient();
  if (admin) {
    await admin
      .from("verified_sessions")
      .update({ revoked_at: new Date().toISOString(), revoked_reason: "password_reset" })
      .eq("user_id", user.id)
      .is("revoked_at", null);
  }

  await writeAuditLog({
    actorUserId: user.id,
    actorRole: "farmer",
    action: "auth.password_reset.completed",
    resourceType: "auth",
    ip: getClientIp(request.headers)
  });

  await supabase.auth.signOut();

  const res = NextResponse.json({
    ok: true,
    message: "पासवर्ड सफलतापूर्वक बदल गया! अब नए पासवर्ड और OTP से लॉगिन करें।",
    redirectTo: "/farmer/login"
  });
  res.cookies.set(COOKIE_VERIFIED_SESSION, "", clearedCookieOptions());
  res.cookies.set(COOKIE_OTP_CHALLENGE, "", clearedCookieOptions());
  return res;
}
