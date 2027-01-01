import { NextResponse } from "next/server";
import { z } from "zod";
import { getVerifiedFarmerSession } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import { verifySameOrigin } from "@/lib/security/csrf";
import { customerUpdateSchema } from "@/lib/validation/dairy";

const uuidSchema = z.string().uuid();

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  }

  const session = await getVerifiedFarmerSession();
  if (!session) {
    return NextResponse.json({ error: "कृपया पहले लॉगिन करें।" }, { status: 401 });
  }
  if (!["owner", "manager"].includes(session.farmRole)) {
    return NextResponse.json({ error: "अनुमति नहीं है।" }, { status: 403 });
  }

  const { id } = await context.params;
  if (!uuidSchema.safeParse(id).success) {
    return NextResponse.json({ error: "अमान्य ग्राहक ID।" }, { status: 400 });
  }

  const body = await request.json().catch(() => null);
  const parsed = customerUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "कृपया सही जानकारी भरें।" },
      { status: 400 }
    );
  }

  const d = parsed.data;
  const updates: Record<string, unknown> = {};
  if (d.name !== undefined) updates.name = d.name;
  if (d.phone !== undefined) updates.phone = d.phone || null;
  if (d.address !== undefined) updates.address = d.address || null;
  if (d.milk_price_rupees !== undefined) updates.milk_price_paise_per_litre = d.milk_price_rupees ?? 0;
  if (d.delivery_frequency !== undefined) updates.delivery_frequency = d.delivery_frequency;
  if (d.opening_balance_rupees !== undefined) updates.opening_balance_paise = d.opening_balance_rupees;
  if (d.is_active !== undefined) updates.is_active = d.is_active;
  if (d.notes !== undefined) updates.notes = d.notes || null;

  const supabase = await createClient();
  if (!supabase) return NextResponse.json({ error: "Database unavailable" }, { status: 503 });

  const { data, error } = await supabase
    .from("customers")
    .update(updates)
    .eq("id", id)
    .eq("farm_id", session.farmId)
    .select("*")
    .maybeSingle();

  if (error) {
    return NextResponse.json({ error: "ग्राहक अपडेट नहीं हो सका।" }, { status: 500 });
  }
  if (!data) {
    return NextResponse.json({ error: "ग्राहक नहीं मिला।" }, { status: 404 });
  }

  return NextResponse.json({ ok: true, customer: data });
}
