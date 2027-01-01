import { createAdminClient } from "@/lib/supabase/admin";
import { sha256Hex } from "@/lib/security/crypto";

export interface RateLimitRule {
  action: string;
  key: string;
  windowSeconds: number;
  maxAttempts: number;
}

/**
 * Serverless-safe PostgreSQL sliding-window rate limiter.
 * Returns true if request is allowed, false if rate-limited.
 */
export async function checkRateLimit(rule: RateLimitRule): Promise<boolean> {
  const admin = createAdminClient();
  if (!admin) {
    // If service role is not configured yet (fresh starter), fail closed in prod
    return process.env.NODE_ENV !== "production";
  }

  const bucketKey = sha256Hex(`${rule.action}:${rule.key.toLowerCase().trim()}`);
  const { data, error } = await admin.rpc("check_and_record_rate_limit", {
    p_bucket_key: bucketKey,
    p_action: rule.action,
    p_window_seconds: rule.windowSeconds,
    p_max_attempts: rule.maxAttempts
  });

  if (error) {
    console.error("[rate-limit] RPC failed:", error.message);
    return process.env.NODE_ENV !== "production";
  }

  return Boolean(data);
}
