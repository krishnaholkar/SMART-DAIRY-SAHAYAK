import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createAdminClient } from "@/lib/supabase/admin";
import { verifySameOrigin } from "@/lib/security/csrf";
import { checkRateLimit } from "@/lib/security/rate-limit";
import {
  COOKIE_OTP_CHALLENGE,
  getClientIp,
  secureCookieOptions
} from "@/lib/security/cookies";
import { generateOpaqueToken, generateOtpCode, hashOtp, sha256Hex } from "@/lib/security/crypto";
import { sendLoginOtpEmail } from "@/lib/email/mailer";

const OTP_EXPIRY_MINUTES = 5;
const RESEND_COOLDOWN_SECONDS = 60;

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  }

  const cookieStore = await cookies();
  const rawToken = cookieStore.get(COOKIE_OTP_CHALLENGE)?.value;
  if (!rawToken) {
    return NextResponse.json(
      { error: "OTP सत्र समाप्त हो गया है। कृपया पुनः लॉगिन करें।" },
      { status: 401 }
    );
  }

  const ip = getClientIp(request.headers);
  const allowed = await checkRateLimit({
    action: "resend_otp",
    key: `${ip || "unknown"}:${sha256Hex(rawToken)}`,
    windowSeconds: 300,
    maxAttempts: 4
  });
  if (!allowed) {
    return NextResponse.json(
      { error: "कृपया कुछ मिनट प्रतीक्षा करके दोबारा OTP भेजें।" },
      { status: 429 }
    );
  }

  const admin = createAdminClient();
  if (!admin) return NextResponse.json({ error: "Service unavailable" }, { status: 503 });

  const { data: challenge } = await admin
    .from("otp_challenges")
    .select("*")
    .eq("challenge_token_hash", sha256Hex(rawToken))
    .maybeSingle();

  if (!challenge || challenge.used_at || challenge.invalidated_at) {
    return NextResponse.json(
      { error: "OTP सत्र अमान्य है। कृपया पुनः लॉगिन करें।" },
      { status: 401 }
    );
  }

  if (challenge.resend_count >= challenge.max_resends) {
    return NextResponse.json(
      { error: "अधिकतम OTP पुनः भेजने की सीमा पूरी हो गई। कृपया फिर से लॉगिन करें।" },
      { status: 429 }
    );
  }

  const waitMs = new Date(challenge.resend_available_at).getTime() - Date.now();
  if (waitMs > 0) {
    const secs = Math.ceil(waitMs / 1000);
    return NextResponse.json(
      { error: `कृपया नया OTP भेजने से पहले ${secs} सेकंड प्रतीक्षा करें।`, retryAfterSeconds: secs },
      { status: 429 }
    );
  }

  const newOtp = generateOtpCode();
  const newSalt = generateOpaqueToken(16);
  const newHash = hashOtp(newOtp, newSalt);
  const expiresAt = new Date(Date.now() + OTP_EXPIRY_MINUTES * 60 * 1000).toISOString();
  const resendAvailableAt = new Date(Date.now() + RESEND_COOLDOWN_SECONDS * 1000).toISOString();

  await admin
    .from("otp_challenges")
    .update({
      otp_hash: newHash,
      otp_salt: newSalt,
      attempts: 0,
      resend_count: challenge.resend_count + 1,
      expires_at: expiresAt,
      resend_available_at: resendAvailableAt
    })
    .eq("id", challenge.id);

  const { data: profile } = await admin
    .from("profiles")
    .select("preferred_language")
    .eq("id", challenge.user_id)
    .maybeSingle();

  const mailResult = await sendLoginOtpEmail({
    to: challenge.email,
    otpCode: newOtp,
    language: profile?.preferred_language === "en" ? "en" : "hi",
    expiresMinutes: OTP_EXPIRY_MINUTES
  });

  if (!mailResult.ok) {
    return NextResponse.json(
      { error: "OTP ईमेल पुनः भेजने में समस्या आई।" },
      { status: 503 }
    );
  }

  const res = NextResponse.json({
    ok: true,
    message: "नया OTP कोड आपके ईमेल पर भेज दिया गया है।",
    resendAfterSeconds: RESEND_COOLDOWN_SECONDS
  });
  res.cookies.set(COOKIE_OTP_CHALLENGE, rawToken, secureCookieOptions(OTP_EXPIRY_MINUTES * 60));
  return res;
}
