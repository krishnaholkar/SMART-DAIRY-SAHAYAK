import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { verifySameOrigin } from "@/lib/security/csrf";
import { writeAuditLog } from "@/lib/auth/audit";
import { getClientIp } from "@/lib/security/cookies";

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  }
  const supabase = await createClient();
  let userId: string | null = null;
  if (supabase) {
    const { data } = await supabase.auth.getUser();
    userId = data.user?.id ?? null;
    await supabase.auth.signOut();
  }
  await writeAuditLog({
    actorUserId: userId,
    actorRole: "admin",
    action: "admin.logout",
    resourceType: "admin_auth",
    ip: getClientIp(request.headers)
  });
  return NextResponse.json({ ok: true, redirectTo: "/secure-control" });
}
