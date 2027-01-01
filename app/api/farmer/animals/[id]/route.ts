import { NextResponse } from "next/server";
import { z } from "zod";
import { getVerifiedFarmerSession } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import { verifySameOrigin } from "@/lib/security/csrf";
import { animalUpdateSchema } from "@/lib/validation/dairy";
import { writeAuditLog } from "@/lib/auth/audit";
import { getClientIp } from "@/lib/security/cookies";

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
    return NextResponse.json({ error: "अमान्य पशु ID।" }, { status: 400 });
  }

  const body = await request.json().catch(() => null);
  const parsed = animalUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "कृपया सही जानकारी भरें।" },
      { status: 400 }
    );
  }

  const d = parsed.data;
  const updates: Record<string, unknown> = {};
  if (d.animal_code !== undefined) updates.animal_code = d.animal_code;
  if (d.name !== undefined) updates.name = d.name || null;
  if (d.animal_type !== undefined) updates.animal_type = d.animal_type;
  if (d.breed !== undefined) updates.breed = d.breed || null;
  if (d.date_of_birth !== undefined) updates.date_of_birth = d.date_of_birth || null;
  if (d.estimated_age_months !== undefined) updates.estimated_age_months = d.estimated_age_months;
  if (d.purchase_date !== undefined) updates.purchase_date = d.purchase_date || null;
  if (d.purchase_price_rupees !== undefined) updates.purchase_price_paise = d.purchase_price_rupees;
  if (d.milk_capacity_litres !== undefined) updates.milk_capacity_litres = d.milk_capacity_litres;
  if (d.pregnancy_status !== undefined) updates.pregnancy_status = d.pregnancy_status;
  if (d.status !== undefined) updates.status = d.status;
  if (d.notes !== undefined) updates.notes = d.notes || null;

  const supabase = await createClient();
  if (!supabase) return NextResponse.json({ error: "Database unavailable" }, { status: 503 });

  const { data, error } = await supabase
    .from("animals")
    .update(updates)
    .eq("id", id)
    .eq("farm_id", session.farmId)
    .select("*")
    .maybeSingle();

  if (error) {
    if (error.code === "23505") {
      return NextResponse.json({ error: "यह पशु ID पहले से उपयोग में है।" }, { status: 409 });
    }
    return NextResponse.json({ error: "पशु अपडेट नहीं हो सका।" }, { status: 500 });
  }
  if (!data) {
    return NextResponse.json({ error: "पशु नहीं मिला।" }, { status: 404 });
  }

  await writeAuditLog({
    farmId: session.farmId,
    actorUserId: session.userId,
    actorRole: session.farmRole,
    action: "animal.updated",
    resourceType: "animal",
    resourceId: id,
    metadata: { status: data.status },
    ip: getClientIp(request.headers)
  });

  return NextResponse.json({ ok: true, animal: data });
}
