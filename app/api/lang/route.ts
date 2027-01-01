import { NextResponse } from "next/server";
import { z } from "zod";
import { COOKIE_LANG, langCookieOptions } from "@/lib/security/cookies";
import { verifySameOrigin } from "@/lib/security/csrf";

const schema = z.object({
  lang: z.enum(["hi", "en"])
});

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  }
  const body = await request.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid language" }, { status: 400 });
  }
  const response = NextResponse.json({ ok: true, lang: parsed.data.lang });
  response.cookies.set(COOKIE_LANG, parsed.data.lang, langCookieOptions());
  return response;
}
