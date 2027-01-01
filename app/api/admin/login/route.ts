import { NextResponse } from "next/server";
import { loginSchema } from "@/lib/validation/auth";
import { isSupabaseConfigured, isServiceRoleConfigured } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import { createEphemeralClient } from "@/lib/supabase/ephemeral";
import { createAdminClient } from "@/lib/supabase/admin";
import { verifySameOrigin } from "@/lib/security/csrf";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { getClientIp } from "@/lib/security/cookies";
import { writeAuditLog } from "@/lib/auth/audit";

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  }
  if (!isSupabaseConfigured() || !isServiceRoleConfigured()) {
    return NextResponse.json(
      { error: "Supabase environment variables are not configured." },
      { status: 503 }
    );
  }

  const body = await request.json().catch(() => null);
  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid credentials." }, { status: 400 });
  }

  const ip = getClientIp(request.headers);
  const allowed = await checkRateLimit({
    action: "admin_login",
    key: `${ip || "unknown"}:${parsed.data.email}`,
    windowSeconds: 900,
    maxAttempts: 5
  });
  if (!allowed) {
    return NextResponse.json({ error: "Too many attempts. Try later." }, { status: 429 });
  }

  const ephemeral = createEphemeralClient();
  const supabase = await createClient();
  const admin = createAdminClient();
  if (!ephemeral || !supabase || !admin) {
    return NextResponse.json({ error: "Service unavailable." }, { status: 503 });
  }

  // Verify credentials on an ephemeral client first so non-admins NEVER receive SSR auth cookies.
  const { data, error } = await ephemeral.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password
  });

  if (error || !data.user || !data.session) {
    await writeAuditLog({
      actorRole: "anonymous",
      action: "admin.login.failed",
      resourceType: "admin_auth",
      ip
    });
    return NextResponse.json({ error: "Invalid credentials." }, { status: 401 });
  }

  // Strictly verify pre-provisioned active admin role via service_role
  const { data: roleRow } = await admin
    .from("admin_roles")
    .select("role, is_active, mfa_required")
    .eq("user_id", data.user.id)
    .maybeSingle();

  if (!roleRow || !roleRow.is_active) {
    await writeAuditLog({
      actorUserId: data.user.id,
      actorRole: "unauthorized",
      action: "admin.login.denied_no_role",
      resourceType: "admin_auth",
      ip
    });
    return NextResponse.json({ error: "Invalid credentials." }, { status: 403 });
  }

  // Establish HttpOnly SSR session ONLY after confirming active admin role
  const { error: setSessionError } = await supabase.auth.setSession({
    access_token: data.session.access_token,
    refresh_token: data.session.refresh_token
  });
  if (setSessionError) {
    return NextResponse.json({ error: "Could not establish admin session." }, { status: 500 });
  }

  // Check TOTP MFA enrollment and assurance level
  const { data: factors } = await supabase.auth.mfa.listFactors();
  const verifiedTotp = factors?.totp?.filter((f) => f.status === "verified") || [];
  const { data: aalData } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();

  await writeAuditLog({
    actorUserId: data.user.id,
    actorRole: roleRow.role,
    action: "admin.login.step1_passed",
    resourceType: "admin_auth",
    metadata: { has_totp: verifiedTotp.length > 0, current_aal: aalData?.currentLevel },
    ip
  });

  if (roleRow.mfa_required && aalData?.currentLevel !== "aal2") {
    return NextResponse.json({
      ok: true,
      step: verifiedTotp.length > 0 ? "mfa_verify" : "mfa_enroll",
      factorId: verifiedTotp[0]?.id ?? null
    });
  }

  return NextResponse.json({ ok: true, step: "complete", redirectTo: "/secure-control" });
}
