import { NextResponse, type NextRequest } from "next/server";
import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { COOKIE_VERIFIED_SESSION } from "@/lib/security/cookies";

const PROTECTED_FARMER_PREFIXES = [
  "/farmer/dashboard",
  "/farmer/animals",
  "/farmer/milk",
  "/farmer/accounts",
  "/farmer/customers",
  "/farmer/health",
  "/farmer/breeding",
  "/farmer/calving",
  "/farmer/feed",
  "/farmer/employees",
  "/farmer/reminders",
  "/farmer/reports",
  "/farmer/assistant",
  "/farmer/settings"
];

export async function middleware(request: NextRequest) {
  let response = NextResponse.next({ request });
  const { pathname } = request.nextUrl;

  const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  // Lightweight Edge-safe guard for protected farmer pages.
  // Full cryptographic + DB session verification runs inside Server Components & API routes.
  const isProtectedFarmerRoute = PROTECTED_FARMER_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );

  if (isProtectedFarmerRoute) {
    const hasVerifiedCookie = Boolean(request.cookies.get(COOKIE_VERIFIED_SESSION)?.value);
    if (!hasVerifiedCookie) {
      const loginUrl = new URL("/farmer/login", request.url);
      loginUrl.searchParams.set("reason", "auth_required");
      return NextResponse.redirect(loginUrl);
    }
  }

  // Refresh Supabase SSR auth cookies with strict HttpOnly flags when configured
  if (url && key) {
    const supabase = createServerClient(url, key, {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (cookiesToSet: Array<{ name: string; value: string; options: CookieOptions }>) => {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, {
              ...options,
              httpOnly: true,
              sameSite: "lax",
              secure: process.env.NODE_ENV === "production",
              path: "/"
            })
          );
        }
      }
    });
    await supabase.auth.getUser();
  }

  // Always mark /secure-control responses as non-indexable
  if (pathname.startsWith("/secure-control")) {
    response.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
    response.headers.set("Cache-Control", "no-store, private");
  }

  return response;
}

export const config = {
  matcher: ["/farmer/:path*", "/secure-control/:path*"]
};
