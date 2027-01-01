import { NextResponse } from "next/server";
import { registerSchema } from "@/lib/validation/auth";
import { getAppUrl, isSupabaseConfigured } from "@/lib/env";
import { createEphemeralClient } from "@/lib/supabase/ephemeral";
import { createAdminClient } from "@/lib/supabase/admin";
import { verifySameOrigin } from "@/lib/security/csrf";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { getClientIp } from "@/lib/security/cookies";
import { writeAuditLog } from "@/lib/auth/audit";

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json(
      { error: "अनुरोध अमान्य है (Invalid origin)।" },
      { status: 403 }
    );
  }

  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Supabase अभी कॉन्फ़िगर नहीं है। कृपया .env.local सेट करें।" },
      { status: 503 }
    );
  }

  const ip = getClientIp(request.headers);
  const body = await request.json().catch(() => null);
  const parsed = registerSchema.safeParse(body);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0]?.message || "कृपया सभी जानकारी सही से भरें।";
    return NextResponse.json({ error: firstIssue, issues: parsed.error.flatten() }, { status: 400 });
  }

  const { full_name, phone, email, farm_name, password, preferred_language } = parsed.data;

  // Rate-limit registrations (per IP + per email)
  const ipOk = await checkRateLimit({
    action: "register_ip",
    key: ip || "unknown",
    windowSeconds: 3600,
    maxAttempts: 10
  });
  const emailOk = await checkRateLimit({
    action: "register_email",
    key: email,
    windowSeconds: 3600,
    maxAttempts: 5
  });
  if (!ipOk || !emailOk) {
    return NextResponse.json(
      { error: "बहुत अधिक प्रयास हुए हैं। कृपया कुछ समय बाद दोबारा कोशिश करें।" },
      { status: 429 }
    );
  }

  const admin = createAdminClient();
  if (admin) {
    const { data: settings } = await admin
      .from("platform_settings")
      .select("registration_open")
      .eq("id", 1)
      .maybeSingle();
    if (settings && settings.registration_open === false) {
      return NextResponse.json(
        { error: "नया रजिस्ट्रेशन अभी अस्थायी रूप से बंद है।" },
        { status: 403 }
      );
    }
  }

  const supabase = createEphemeralClient();
  if (!supabase) {
    return NextResponse.json({ error: "Auth service unavailable." }, { status: 503 });
  }

  const emailRedirectTo = `${getAppUrl()}/api/auth/callback?next=/farmer/login?verified=1`;
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo,
      data: {
        full_name,
        phone,
        farm_name,
        preferred_language,
        accepted_terms_at: new Date().toISOString()
      }
    }
  });

  if (error) {
    console.error("[auth/register] signUp error:", error.message);
    // Avoid exposing internal details or exact duplicate-account enumeration
    if (error.message.toLowerCase().includes("already")) {
      return NextResponse.json({
        ok: true,
        message:
          "यदि यह ईमेल पहले से पंजीकृत नहीं है, तो सत्यापन लिंक भेज दिया गया है। कृपया अपना ईमेल जांचें।"
      });
    }
    return NextResponse.json(
      { error: "रजिस्ट्रेशन पूरा नहीं हो सका। कृपया बाद में प्रयास करें।" },
      { status: 400 }
    );
  }

  // Idempotently onboard profile + farm if user record was created
  if (data.user && admin) {
    const { error: onboardError } = await admin.rpc("onboard_farmer_account", {
      p_user_id: data.user.id,
      p_full_name: full_name,
      p_email: email,
      p_phone: phone,
      p_farm_name: farm_name,
      p_preferred_language: preferred_language
    });
    if (onboardError) {
      console.error("[auth/register] onboard RPC error:", onboardError.message);
    }

    await writeAuditLog({
      actorUserId: data.user.id,
      actorRole: "farmer",
      action: "auth.register.submitted",
      resourceType: "user",
      resourceId: data.user.id,
      metadata: { preferred_language },
      ip
    });
  }

  return NextResponse.json({
    ok: true,
    message:
      "रजिस्ट्रेशन पूरा हो गया है! अब आप अपने ईमेल और पासवर्ड से लॉगिन कर सकते हैं।"
  });
}
