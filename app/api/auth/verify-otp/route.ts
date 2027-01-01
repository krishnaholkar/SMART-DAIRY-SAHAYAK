import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { verifyOtpSchema } from "@/lib/validation/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { verifySameOrigin } from "@/lib/security/csrf";
import { checkRateLimit } from "@/lib/security/rate-limit";
import {
  COOKIE_OTP_CHALLENGE,
  COOKIE_VERIFIED_SESSION,
  clearedCookieOptions,
  getClientIp,
  secureCookieOptions
} from "@/lib/security/cookies";
import {
  generateOpaqueToken,
  hashIp,
  sha256Hex,
  unsealJson,
  verifyOtpHash
} from "@/lib/security/crypto";
import { writeAuditLog } from "@/lib/auth/audit";

const VERIFIED_SESSION_TTL_SECONDS = 60 * 60 * 12; // 12 hours

interface SealedSessionPayload {
  access_token: string;
  refresh_token: string;
}

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ error: "अनुरोध अमान्य है (Invalid origin)।" }, { status: 403 });
  }

  const cookieStore = await cookies();
  const rawChallengeToken = cookieStore.get(COOKIE_OTP_CHALLENGE)?.value;
  if (!rawChallengeToken || rawChallengeToken.length < 20) {
    return NextResponse.json(
      { error: "OTP सत्र समाप्त हो गया है। कृपया फिर से लॉगिन करें।" },
      { status: 401 }
    );
  }

  const ip = getClientIp(request.headers);
  const body = await request.json().catch(() => null);
  const parsed = verifyOtpSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "कृपया सही 6 अंकों का OTP कोड दर्ज करें।" },
      { status: 400 }
    );
  }

  const challengeHash = sha256Hex(rawChallengeToken);
  const allowed = await checkRateLimit({
    action: "verify_otp",
    key: `${ip || "unknown"}:${challengeHash}`,
    windowSeconds: 300,
    maxAttempts: 10
  });
  if (!allowed) {
    return NextResponse.json(
      { error: "बहुत अधिक प्रयास हुए हैं। कृपया नया लॉगिन शुरू करें।" },
      { status: 429 }
    );
  }

  const admin = createAdminClient();
  const supabase = await createClient();
  if (!admin || !supabase) {
    return NextResponse.json({ error: "Auth service unavailable." }, { status: 503 });
  }

  const { data: challenge } = await admin
    .from("otp_challenges")
    .select("*")
    .eq("challenge_token_hash", challengeHash)
    .maybeSingle();

  if (
    !challenge ||
    challenge.used_at !== null ||
    challenge.invalidated_at !== null ||
    new Date(challenge.expires_at).getTime() <= Date.now()
  ) {
    const res = NextResponse.json(
      { error: "यह OTP समाप्त हो चुका है या पहले ही उपयोग किया जा चुका है। कृपया पुनः लॉगिन करें।" },
      { status: 401 }
    );
    res.cookies.set(COOKIE_OTP_CHALLENGE, "", clearedCookieOptions());
    return res;
  }

  if (challenge.attempts >= challenge.max_attempts) {
    await admin
      .from("otp_challenges")
      .update({ invalidated_at: new Date().toISOString() })
      .eq("id", challenge.id);
    const res = NextResponse.json(
      { error: "अधिकतम गलत प्रयास पूरे हो गए। सुरक्षा के लिए कृपया फिर से लॉगिन करें।" },
      { status: 401 }
    );
    res.cookies.set(COOKIE_OTP_CHALLENGE, "", clearedCookieOptions());
    return res;
  }

  const isMatch = verifyOtpHash(parsed.data.otp, challenge.otp_salt, challenge.otp_hash);
  if (!isMatch) {
    const nextAttempts = challenge.attempts + 1;
    const exhausted = nextAttempts >= challenge.max_attempts;
    await admin
      .from("otp_challenges")
      .update({
        attempts: nextAttempts,
        ...(exhausted ? { invalidated_at: new Date().toISOString() } : {})
      })
      .eq("id", challenge.id);

    await writeAuditLog({
      actorUserId: challenge.user_id,
      actorRole: "farmer",
      action: "auth.login.otp_failed",
      resourceType: "auth",
      metadata: { attempts: nextAttempts, exhausted },
      ip
    });

    const res = NextResponse.json(
      {
        error: exhausted
          ? "गलत OTP। अधिकतम प्रयास पूरे हो गए — कृपया पुनः लॉगिन करें।"
          : `गलत OTP कोड। आपके पास ${challenge.max_attempts - nextAttempts} प्रयास बाकी हैं।`,
        exhausted
      },
      { status: 401 }
    );
    if (exhausted) res.cookies.set(COOKIE_OTP_CHALLENGE, "", clearedCookieOptions());
    return res;
  }

  // Atomically consume single-use challenge (prevents replay race conditions)
  const { data: consumed, error: consumeError } = await admin
    .from("otp_challenges")
    .update({ used_at: new Date().toISOString() })
    .eq("id", challenge.id)
    .is("used_at", null)
    .is("invalidated_at", null)
    .select("id")
    .maybeSingle();

  if (consumeError || !consumed) {
    return NextResponse.json(
      { error: "यह OTP पहले ही उपयोग किया जा चुका है। कृपया पुनः लॉगिन करें।" },
      { status: 409 }
    );
  }

  // Decrypt sealed Step-1 Supabase tokens and establish HttpOnly session cookies
  let sealed: SealedSessionPayload;
  try {
    sealed = unsealJson<SealedSessionPayload>(challenge.sealed_session);
  } catch {
    return NextResponse.json(
      { error: "सत्र डिक्रिप्ट नहीं हो सका। कृपया पुनः लॉगिन करें।" },
      { status: 500 }
    );
  }

  const { data: sessionData, error: setSessionError } = await supabase.auth.setSession({
    access_token: sealed.access_token,
    refresh_token: sealed.refresh_token
  });

  if (setSessionError || !sessionData.user) {
    return NextResponse.json(
      { error: "सत्र स्थापित नहीं हो सका। कृपया पुनः लॉगिन करें।" },
      { status: 401 }
    );
  }

  // Ensure onboarding record exists idempotently
  const userMeta = (sessionData.user.user_metadata as Record<string, unknown>) || {};
  const { error: onboardError } = await admin.rpc("onboard_farmer_account", {
    p_user_id: sessionData.user.id,
    p_full_name: String(userMeta.full_name || "Farmer"),
    p_email: sessionData.user.email || challenge.email,
    p_phone: String(userMeta.phone || ""),
    p_farm_name: String(userMeta.farm_name || "My Dairy Farm"),
    p_preferred_language: userMeta.preferred_language === "en" ? "en" : "hi"
  });
  if (onboardError) {
    console.error("[auth/verify-otp] onboard_farmer_account failed:", onboardError.message);
  }

  // Create server-verified 2FA session proof row
  const verifiedToken = generateOpaqueToken(32);
  const expiresAt = new Date(Date.now() + VERIFIED_SESSION_TTL_SECONDS * 1000).toISOString();
  const { error: sessionRowError } = await admin.from("verified_sessions").insert({
    session_token_hash: sha256Hex(verifiedToken),
    user_id: sessionData.user.id,
    session_type: "farmer_2fa",
    otp_challenge_id: challenge.id,
    assurance_level: "email_otp",
    ip_hash: hashIp(ip),
    user_agent: request.headers.get("user-agent")?.slice(0, 250) || null,
    expires_at: expiresAt
  });

  if (sessionRowError) {
    console.error("[auth/verify-otp] verified_sessions insert error:", sessionRowError.message);
    await supabase.auth.signOut();
    return NextResponse.json(
      { error: "सुरक्षित सत्र नहीं बन सका। कृपया पुनः प्रयास करें।" },
      { status: 500 }
    );
  }

  await writeAuditLog({
    actorUserId: sessionData.user.id,
    actorRole: "farmer",
    action: "auth.login.otp_verified",
    resourceType: "auth",
    metadata: { challenge_id: challenge.id },
    ip
  });

  const response = NextResponse.json({ ok: true, redirectTo: "/farmer/dashboard" });
  response.cookies.set(COOKIE_OTP_CHALLENGE, "", clearedCookieOptions());
  response.cookies.set(
    COOKIE_VERIFIED_SESSION,
    verifiedToken,
    secureCookieOptions(VERIFIED_SESSION_TTL_SECONDS)
  );
  return response;
}
