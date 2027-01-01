export function getSupabaseUrl(): string | null {
  const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || "";
  return url && !url.includes("YOUR_PROJECT") ? url : null;
}

export function getSupabaseAnonKey(): string | null {
  const key = process.env.SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";
  return key && !key.includes("YOUR_SUPABASE_") ? key : null;
}

export function getSupabaseServiceRoleKey(): string | null {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
  return key && !key.includes("SET_ONLY_IN_SERVER") ? key : null;
}

export function getAppUrl(): string {
  const raw = process.env.APP_URL || process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  return raw.replace(/\/+$/, "");
}

export function isSupabaseConfigured(): boolean {
  return Boolean(getSupabaseUrl() && getSupabaseAnonKey());
}

export function isServiceRoleConfigured(): boolean {
  return Boolean(getSupabaseUrl() && getSupabaseServiceRoleKey());
}

export function isOtpEmailConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);
}

export function getOtpSecret(): string {
  const secret = process.env.OTP_SECRET || "";
  if (secret.length >= 32 && !secret.includes("CHANGE_ME")) return secret;
  if (process.env.NODE_ENV === "production") {
    throw new Error("OTP_SECRET must be set to a random string of at least 32 characters in production.");
  }
  return "dev-only-insecure-otp-secret-do-not-use-in-production";
}

export function getSessionEncryptionKey(): string {
  const key = process.env.SESSION_ENCRYPTION_KEY || "";
  if (key.length >= 32 && !key.includes("CHANGE_ME")) return key;
  if (process.env.NODE_ENV === "production") {
    throw new Error("SESSION_ENCRYPTION_KEY must be set to a random string of at least 32 characters in production.");
  }
  return "dev-only-insecure-session-key-do-not-use-in-production";
}
