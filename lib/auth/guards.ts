import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { COOKIE_VERIFIED_SESSION } from "@/lib/security/cookies";
import { sha256Hex } from "@/lib/security/crypto";

export interface VerifiedFarmerContext {
  userId: string;
  email: string;
  fullName: string;
  preferredLanguage: "hi" | "en";
  farmId: string;
  farmName: string;
  farmRole: "owner" | "manager" | "worker" | "viewer";
  verifiedSessionId: string;
}

export interface VerifiedAdminContext {
  userId: string;
  email: string;
  adminRole: "super_admin" | "support_admin";
  aal: "aal1" | "aal2";
  mfaSatisfied: boolean;
}

/**
 * Verifies BOTH:
 * 1. Valid server-checked Supabase Auth session (via getUser(), never trusting raw JWT cookie).
 * 2. Valid non-revoked, non-expired `farmer_2fa` record in `public.verified_sessions`
 *    matching the HttpOnly `sdm_verified_session` cookie.
 * 3. Active profile & active farm membership resolved strictly server-side.
 *
 * Returns null if ANY check fails (deny-by-default).
 */
export async function getVerifiedFarmerSession(): Promise<VerifiedFarmerContext | null> {
  const supabase = await createClient();
  const admin = createAdminClient();
  if (!supabase || !admin) return null;

  const {
    data: { user },
    error: userError
  } = await supabase.auth.getUser();
  if (userError || !user) return null;

  const cookieStore = await cookies();
  const rawToken = cookieStore.get(COOKIE_VERIFIED_SESSION)?.value;
  if (!rawToken || rawToken.length < 20) return null;

  const tokenHash = sha256Hex(rawToken);
  const { data: verifiedRow } = await admin
    .from("verified_sessions")
    .select("id, user_id, session_type, expires_at, revoked_at")
    .eq("session_token_hash", tokenHash)
    .maybeSingle();

  if (
    !verifiedRow ||
    verifiedRow.user_id !== user.id ||
    verifiedRow.session_type !== "farmer_2fa" ||
    verifiedRow.revoked_at !== null ||
    new Date(verifiedRow.expires_at).getTime() <= Date.now()
  ) {
    return null;
  }

  // Update last_seen asynchronously (non-blocking)
  void admin
    .from("verified_sessions")
    .update({ last_seen_at: new Date().toISOString() })
    .eq("id", verifiedRow.id);

  // Verify active profile
  const { data: profile } = await admin
    .from("profiles")
    .select("full_name, email, preferred_language, account_status")
    .eq("id", user.id)
    .maybeSingle();

  if (!profile || profile.account_status !== "active") return null;

  // Resolve active farm membership strictly server-side (never trust client farm_id)
  const { data: membership } = await admin
    .from("farm_members")
    .select("farm_id, role, status, farms!inner(id, name, status)")
    .eq("user_id", user.id)
    .eq("status", "active")
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();

  if (!membership) return null;
  const farm = membership.farms as unknown as { id: string; name: string; status: string };
  if (!farm || farm.status !== "active") return null;

  return {
    userId: user.id,
    email: profile.email || user.email || "",
    fullName: profile.full_name,
    preferredLanguage: profile.preferred_language === "en" ? "en" : "hi",
    farmId: farm.id,
    farmName: farm.name,
    farmRole: membership.role as VerifiedFarmerContext["farmRole"],
    verifiedSessionId: verifiedRow.id
  };
}

/**
 * Verifies Super Admin / Support Admin access strictly server-side:
 * 1. Valid Supabase user via getUser().
 * 2. Active row in `public.admin_roles` (checked via service_role).
 * 3. Checks Supabase MFA Authenticator Assurance Level (`aal2`).
 */
export async function getAdminSession(): Promise<VerifiedAdminContext | null> {
  const supabase = await createClient();
  const admin = createAdminClient();
  if (!supabase || !admin) return null;

  const {
    data: { user },
    error
  } = await supabase.auth.getUser();
  if (error || !user) return null;

  const { data: roleRow } = await admin
    .from("admin_roles")
    .select("role, is_active, mfa_required")
    .eq("user_id", user.id)
    .maybeSingle();

  if (!roleRow || !roleRow.is_active) return null;

  const { data: aalData } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  const currentAal = aalData?.currentLevel === "aal2" ? "aal2" : "aal1";
  const mfaSatisfied = roleRow.mfa_required ? currentAal === "aal2" : true;

  return {
    userId: user.id,
    email: user.email || "",
    adminRole: roleRow.role as "super_admin" | "support_admin",
    aal: currentAal,
    mfaSatisfied
  };
}
