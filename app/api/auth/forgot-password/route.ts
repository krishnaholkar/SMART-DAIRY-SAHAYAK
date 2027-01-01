import { NextResponse } from "next/server";
import { forgotPasswordSchema } from "@/lib/validation/auth";
import { getAppUrl, isSupabaseConfigured } from "@/lib/env";
import { createEphemeralClient } from "@/lib/supabase/ephemeral";
import { verifySameOrigin } from "@/lib/security/csrf";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { getClientIp } from "@/lib/security/cookies";

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  }
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Supabase अभी कॉन्फ़िगर नहीं है।" },
      { status: 503 }
    );
  }

  const body = await request.json().catch(() => null);
  const parsed = forgotPasswordSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "कृपया सही ईमेल पता दर्ज करें।" }, { status: 400 });
  }

  const ip = getClientIp(request.headers);
  const allowed = await checkRateLimit({
    action: "forgot_password",
    key: `${ip || "unknown"}:${parsed.data.email}`,
    windowSeconds: 900,
    maxAttempts: 5
  });
  if (!allowed) {
    return NextResponse.json(
      { error: "बहुत अधिक प्रयास हुए हैं। कृपया 15 मिनट बाद प्रयास करें।" },
      { status: 429 }
    );
  }

  const supabase = createEphemeralClient();
  if (supabase) {
    await supabase.auth.resetPasswordForEmail(parsed.data.email, {
      redirectTo: `${getAppUrl()}/api/auth/callback?type=recovery`
    });
  }

  // Neutral response prevents email enumeration
  return NextResponse.json({
    ok: true,
    message:
      "यदि यह ईमेल पंजीकृत है, तो पासवर्ड रीसेट लिंक भेज दिया गया है। कृपया अपना ईमेल जांचें।"
  });
}
