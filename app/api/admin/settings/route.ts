import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth/guards";
import { createAdminClient } from "@/lib/supabase/admin";
import { adminPlatformSettingsSchema } from "@/lib/validation/auth";
import { verifySameOrigin } from "@/lib/security/csrf";
import { writeAuditLog } from "@/lib/auth/audit";
import { getClientIp } from "@/lib/security/cookies";

export async function GET() {
  const adminSession = await getAdminSession();
  if (!adminSession || !adminSession.mfaSatisfied) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const admin = createAdminClient();
  if (!admin) return NextResponse.json({ error: "Unavailable" }, { status: 503 });

  const { data, error } = await admin
    .from("platform_settings")
    .select("*")
    .eq("id", 1)
    .maybeSingle();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true, settings: data });
}

export async function PATCH(request: Request) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  }

  const adminSession = await getAdminSession();
  if (!adminSession || !adminSession.mfaSatisfied || adminSession.adminRole !== "super_admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json().catch(() => null);
  const parsed = adminPlatformSettingsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid settings payload" },
      { status: 400 }
    );
  }

  const admin = createAdminClient();
  if (!admin) return NextResponse.json({ error: "Unavailable" }, { status: 503 });

  const { error } = await admin
    .from("platform_settings")
    .update({
      ...parsed.data,
      support_email: parsed.data.support_email || null,
      support_phone: parsed.data.support_phone || null,
      updated_by: adminSession.userId
    })
    .eq("id", 1);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  await writeAuditLog({
    actorUserId: adminSession.userId,
    actorRole: adminSession.adminRole,
    action: "admin.platform_settings.updated",
    resourceType: "platform_settings",
    resourceId: "1",
    metadata: {
      default_language: parsed.data.default_language,
      subscription_enabled: parsed.data.subscription_enabled,
      registration_open: parsed.data.registration_open
    },
    ip: getClientIp(request.headers)
  });

  return NextResponse.json({ ok: true });
}
