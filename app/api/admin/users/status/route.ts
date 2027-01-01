import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth/guards";
import { createAdminClient } from "@/lib/supabase/admin";
import { adminStatusUpdateSchema } from "@/lib/validation/auth";
import { verifySameOrigin } from "@/lib/security/csrf";
import { writeAuditLog } from "@/lib/auth/audit";
import { getClientIp } from "@/lib/security/cookies";

export async function PATCH(request: Request) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  }

  const adminSession = await getAdminSession();
  if (!adminSession || !adminSession.mfaSatisfied || adminSession.adminRole !== "super_admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json().catch(() => null);
  const parsed = adminStatusUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
  }

  if (parsed.data.user_id === adminSession.userId && parsed.data.account_status !== "active") {
    return NextResponse.json({ error: "Cannot suspend your own admin account." }, { status: 400 });
  }

  const admin = createAdminClient();
  if (!admin) return NextResponse.json({ error: "Unavailable" }, { status: 503 });

  const { error } = await admin
    .from("profiles")
    .update({ account_status: parsed.data.account_status })
    .eq("id", parsed.data.user_id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  // Revoke active sessions immediately when suspending or restricting an account
  if (parsed.data.account_status !== "active") {
    await admin
      .from("verified_sessions")
      .update({
        revoked_at: new Date().toISOString(),
        revoked_reason: `admin_${parsed.data.account_status}`
      })
      .eq("user_id", parsed.data.user_id)
      .is("revoked_at", null);
  }

  await writeAuditLog({
    actorUserId: adminSession.userId,
    actorRole: adminSession.adminRole,
    action: `admin.user.status_${parsed.data.account_status}`,
    resourceType: "profile",
    resourceId: parsed.data.user_id,
    metadata: { reason: parsed.data.reason },
    ip: getClientIp(request.headers)
  });

  return NextResponse.json({ ok: true });
}
