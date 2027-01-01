import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import { verifySameOrigin } from "@/lib/security/csrf";

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  }

  const adminSession = await getAdminSession();
  if (!adminSession) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const supabase = await createClient();
  if (!supabase) return NextResponse.json({ error: "Unavailable" }, { status: 503 });

  const { data: factors } = await supabase.auth.mfa.listFactors();
  const existingVerified = factors?.totp?.find((f) => f.status === "verified");
  if (existingVerified) {
    return NextResponse.json(
      { error: "TOTP authenticator is already enrolled.", factorId: existingVerified.id },
      { status: 409 }
    );
  }

  const { data, error } = await supabase.auth.mfa.enroll({
    factorType: "totp",
    friendlyName: "Smart Dairy Manager Super Admin"
  });

  if (error || !data) {
    return NextResponse.json(
      { error: error?.message || "Failed to enroll authenticator." },
      { status: 400 }
    );
  }

  return NextResponse.json({
    ok: true,
    factorId: data.id,
    qrCode: data.totp.qr_code,
    secret: data.totp.secret
  });
}
