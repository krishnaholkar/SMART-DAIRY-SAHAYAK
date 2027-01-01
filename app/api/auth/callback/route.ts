import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getAppUrl } from "@/lib/env";

function safeRelativeNext(raw: string | null): string {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//")) return "/farmer/login?verified=1";
  return raw;
}

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type");
  const nextPath = safeRelativeNext(searchParams.get("next"));
  const appUrl = getAppUrl();

  const supabase = await createClient();
  if (!supabase) {
    return NextResponse.redirect(`${appUrl}/farmer/login?error=config`);
  }

  let verifiedUserId: string | null = null;
  let verifiedEmail: string | null = null;
  let userMeta: Record<string, unknown> = {};

  if (code) {
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) {
      return NextResponse.redirect(`${appUrl}/farmer/login?error=verification_failed`);
    }
    verifiedUserId = data.user?.id ?? null;
    verifiedEmail = data.user?.email ?? null;
    userMeta = (data.user?.user_metadata as Record<string, unknown>) || {};
  } else if (tokenHash && type) {
    const otpType = type as "signup" | "recovery" | "email";
    const { data, error } = await supabase.auth.verifyOtp({
      token_hash: tokenHash,
      type: otpType
    });
    if (error) {
      return NextResponse.redirect(`${appUrl}/farmer/login?error=verification_failed`);
    }
    verifiedUserId = data.user?.id ?? null;
    verifiedEmail = data.user?.email ?? null;
    userMeta = (data.user?.user_metadata as Record<string, unknown>) || {};
  } else {
    return NextResponse.redirect(`${appUrl}/farmer/login?error=missing_token`);
  }

  // Password recovery keeps the temporary recovery session ONLY to reach /farmer/reset-password
  if (type === "recovery") {
    return NextResponse.redirect(`${appUrl}/farmer/reset-password`);
  }

  // Ensure farm onboarding completed on email confirmation
  const admin = createAdminClient();
  if (verifiedUserId && verifiedEmail && admin) {
    await admin.rpc("onboard_farmer_account", {
      p_user_id: verifiedUserId,
      p_full_name: String(userMeta.full_name || "Farmer"),
      p_email: verifiedEmail,
      p_phone: String(userMeta.phone || ""),
      p_farm_name: String(userMeta.farm_name || "My Dairy Farm"),
      p_preferred_language: userMeta.preferred_language === "en" ? "en" : "hi"
    });
  }

  // IMPORTANT: Email confirmation must NOT bypass mandatory Password + Email OTP two-step login.
  // Sign out the confirmation session so the farmer signs in properly via Step 1 + Step 2.
  await supabase.auth.signOut();
  return NextResponse.redirect(`${appUrl}${nextPath}`);
}
