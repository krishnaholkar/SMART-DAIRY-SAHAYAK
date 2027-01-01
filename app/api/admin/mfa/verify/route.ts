import { NextResponse } from "next/server";
import { z } from "zod";
import { getAdminSession } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import { verifySameOrigin } from "@/lib/security/csrf";
import { writeAuditLog } from "@/lib/auth/audit";
import { getClientIp } from "@/lib/security/cookies";

const schema = z.object({
  factorId: z.string().uuid(),
  code: z.string().trim().regex(/^\d{6}$/)
});

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  }

  const adminSession = await getAdminSession();
  if (!adminSession) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Enter a valid 6-digit authenticator code." }, { status: 400 });
  }

  const supabase = await createClient();
  if (!supabase) return NextResponse.json({ error: "Unavailable" }, { status: 503 });

  const { data: challenge, error: challengeErr } = await supabase.auth.mfa.challenge({
    factorId: parsed.data.factorId
  });
  if (challengeErr || !challenge) {
    return NextResponse.json({ error: "MFA challenge failed." }, { status: 400 });
  }

  const { error: verifyErr } = await supabase.auth.mfa.verify({
    factorId: parsed.data.factorId,
    challengeId: challenge.id,
    code: parsed.data.code
  });

  if (verifyErr) {
    await writeAuditLog({
      actorUserId: adminSession.userId,
      actorRole: adminSession.adminRole,
      action: "admin.mfa.failed",
      resourceType: "admin_auth",
      ip: getClientIp(request.headers)
    });
    return NextResponse.json({ error: "Invalid authenticator code." }, { status: 401 });
  }

  await writeAuditLog({
    actorUserId: adminSession.userId,
    actorRole: adminSession.adminRole,
    action: "admin.mfa.verified",
    resourceType: "admin_auth",
    ip: getClientIp(request.headers)
  });

  return NextResponse.json({ ok: true, redirectTo: "/secure-control" });
}
