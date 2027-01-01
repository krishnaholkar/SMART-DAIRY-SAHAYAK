import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { getSupabaseAnonKey, getSupabaseUrl } from "@/lib/env";

/**
 * Non-persisted server-only Supabase client used during Step 1 password verification
 * so NO Supabase JWT cookie is issued to the browser before Step 2 email OTP succeeds.
 */
export function createEphemeralClient(): SupabaseClient | null {
  if (typeof window !== "undefined") {
    throw new Error("createEphemeralClient() is server-only.");
  }
  const url = getSupabaseUrl();
  const anonKey = getSupabaseAnonKey();
  if (!url || !anonKey) return null;

  return createClient(url, anonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false
    }
  });
}
