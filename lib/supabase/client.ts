/**
 * Browser-side Supabase client is intentionally disabled for authentication.
 *
 * Security requirement: Smart Dairy Manager enforces mandatory two-step login
 * (password + server-verified email OTP) with HttpOnly cookies so tokens remain
 * inaccessible to browser JavaScript. Use server API routes (/api/*) instead.
 */
export function createClient(): never {
  throw new Error(
    "Direct browser Supabase auth is disabled. Route requests through Smart Dairy Manager server APIs (/api/*)."
  );
}
