import { NextResponse } from "next/server";
import { loginSchema } from "@/lib/validation/auth";
import { isSupabaseConfigured, isServiceRoleConfigured } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { verifySameOrigin } from "@/lib/security/csrf";
import { checkRateLimit } from "@/lib/security/rate-limit";
import {
  COOKIE_OTP_CHALLENGE,
  COOKIE_VERIFIED_SESSION,
  clearedCookieOptions,
  getClientIp,
  secureCookieOptions
} from "@/lib/security/cookies";
import { generateOpaqueToken, hashIp, sha256Hex } from "@/lib/security/crypto";
import { writeAuditLog } from "@/lib/auth/audit";

const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ error: "अनुरोध अमान्य है (Invalid origin)।" }, { status: 403 });
  }

  if (!isSupabaseConfigured() || !isServiceRoleConfigured()) {
    return NextResponse.json(
      { error: "सर्वर अभी पूरी तरह कॉन्फ़िगर नहीं है।" },
      { status: 503 }
    );
  }

  const body = await request.json().catch(() => null);
  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "कृपया सही ईमेल और पासवर्ड दर्ज करें।" },
      { status: 400 }
    );
  }

  const { email, password } = parsed.data;
  const ip = getClientIp(request.headers);

  const ipAllowed = await checkRateLimit({
    action: "login_ip",
    key: ip || "unknown",
    windowSeconds: 900,
    maxAttempts: 20
  });
  const emailAllowed = await checkRateLimit({
    action: "login_email",
    key: email,
    windowSeconds: 900,
    maxAttempts: 10
  });

  if (!ipAllowed || !emailAllowed) {
    return NextResponse.json(
      { error: "बहुत अधिक गलत प्रयास हुए हैं। कृपया 15 मिनट बाद प्रयास करें।" },
      { status: 429 }
    );
  }

  const supabase = await createClient();
  const admin = createAdminClient();
  if (!supabase || !admin) {
    return NextResponse.json({ error: "Auth service unavailable." }, { status: 503 });
  }

  const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
    email,
    password
  });

  if (authError || !authData.user || !authData.session) {
    await writeAuditLog({
      actorRole: "anonymous",
      action: "auth.login.failed",
      resourceType: "auth",
      metadata: { email_hash: sha256Hex(email) },
      ip
    });
    return NextResponse.json(
      { error: "ईमेल या पासवर्ड गलत है। कृपया दोबारा जांचें।" },
      { status: 401 }
    );
  }

  // Check account status
  const { data: profile } = await admin
    .from("profiles")
    .select("account_status")
    .eq("id", authData.user.id)
    .maybeSingle();

  if (profile && profile.account_status !== "active") {
    await supabase.auth.signOut();
    return NextResponse.json(
      { error: "आपका खाता अभी निलंबित या सीमित है। कृपया सहायता से संपर्क करें।" },
      { status: 403 }
    );
  }

  // Ensure profile + farm + owner membership exist idempotently
  const userMeta = (authData.user.user_metadata as Record<string, unknown>) || {};
  const { error: onboardError } = await admin.rpc("onboard_farmer_account", {
    p_user_id: authData.user.id,
    p_full_name: String(userMeta.full_name || "Farmer"),
    p_email: authData.user.email || email,
    p_phone: String(userMeta.phone || ""),
    p_farm_name: String(userMeta.farm_name || "My Dairy Farm"),
    p_preferred_language: userMeta.preferred_language === "en" ? "en" : "hi"
  });
  if (onboardError) {
    console.error("[auth/login] onboard_farmer_account error:", onboardError.message);
  }

  // Create server-side session proof row (HttpOnly cookie)
  const sessionToken = generateOpaqueToken(32);
  const expiresAt = new Date(Date.now() + SESSION_TTL_SECONDS * 1000).toISOString();
  const { error: sessionRowError } = await admin.from("verified_sessions").insert({
    session_token_hash: sha256Hex(sessionToken),
    user_id: authData.user.id,
    session_type: "farmer_2fa",
    assurance_level: "password",
    ip_hash: hashIp(ip),
    user_agent: request.headers.get("user-agent")?.slice(0, 250) || null,
    expires_at: expiresAt
  });

  if (sessionRowError) {
    console.error("[auth/login] verified_sessions insert error:", sessionRowError.message);
    await supabase.auth.signOut();
    return NextResponse.json(
      { error: "सुरक्षित सत्र नहीं बन सका। कृपया पुनः प्रयास करें।" },
      { status: 500 }
    );
  }

  await writeAuditLog({
    actorUserId: authData.user.id,
    actorRole: "farmer",
    action: "auth.login.password_success",
    resourceType: "auth",
    ip
  });

  const response = NextResponse.json({
    ok: true,
    step: "complete",
    redirectTo: "/farmer/dashboard"
  });
  response.cookies.set(COOKIE_OTP_CHALLENGE, "", clearedCookieOptions());
  response.cookies.set(
    COOKIE_VERIFIED_SESSION,
    sessionToken,
    secureCookieOptions(SESSION_TTL_SECONDS)
  );
  return response;
}
