import { getAppUrl } from "@/lib/env";

/**
 * Verifies same-origin for state-changing requests (CSRF defense-in-depth).
 * Works alongside SameSite=Lax HttpOnly cookies.
 */
export function verifySameOrigin(request: Request): boolean {
  const method = request.method.toUpperCase();
  if (method === "GET" || method === "HEAD" || method === "OPTIONS") return true;

  const origin = request.headers.get("origin");
  const host = request.headers.get("x-forwarded-host") || request.headers.get("host");

  if (!origin) {
    // Allow same-site server/curl checks without Origin header only when Referer matches or none in non-prod
    const referer = request.headers.get("referer");
    if (!referer) return process.env.NODE_ENV !== "production";
    try {
      const refUrl = new URL(referer);
      return Boolean(host && refUrl.host === host);
    } catch {
      return false;
    }
  }

  try {
    const originUrl = new URL(origin);
    if (host && originUrl.host === host) return true;
    const appOrigin = new URL(getAppUrl()).origin;
    return originUrl.origin === appOrigin;
  } catch {
    return false;
  }
}
