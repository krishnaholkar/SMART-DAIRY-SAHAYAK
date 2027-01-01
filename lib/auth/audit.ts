import { createAdminClient } from "@/lib/supabase/admin";
import { hashIp } from "@/lib/security/crypto";

export interface AuditLogInput {
  farmId?: string | null;
  actorUserId?: string | null;
  actorRole?: string | null;
  action: string;
  resourceType: string;
  resourceId?: string | null;
  metadata?: Record<string, unknown>;
  ip?: string | null;
}

export async function writeAuditLog(input: AuditLogInput): Promise<void> {
  const admin = createAdminClient();
  if (!admin) return;

  const { error } = await admin.from("audit_logs").insert({
    farm_id: input.farmId ?? null,
    actor_user_id: input.actorUserId ?? null,
    actor_role: input.actorRole ?? null,
    action: input.action,
    resource_type: input.resourceType,
    resource_id: input.resourceId ?? null,
    metadata: input.metadata ?? {},
    ip_hash: hashIp(input.ip)
  });

  if (error) {
    console.error("[audit] Failed to write audit log:", error.message);
  }
}
