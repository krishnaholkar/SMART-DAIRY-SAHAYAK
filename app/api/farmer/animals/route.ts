import { NextResponse } from "next/server";
import { getVerifiedFarmerSession } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import { verifySameOrigin } from "@/lib/security/csrf";
import { animalCreateSchema } from "@/lib/validation/dairy";
import { writeAuditLog } from "@/lib/auth/audit";
import { getClientIp } from "@/lib/security/cookies";

export async function GET() {
  const session = await getVerifiedFarmerSession();
  if (!session) {
    return NextResponse.json({ error: "कृपया पहले लॉगिन करें।" }, { status: 401 });
  }

  const supabase = await createClient();
  if (!supabase) return NextResponse.json({ error: "Database unavailable" }, { status: 503 });

  const { data, error } = await supabase
    .from("animals")
    .select(
      "id, animal_code, name, animal_type, breed, date_of_birth, estimated_age_months, purchase_date, purchase_price_paise, milk_capacity_litres, pregnancy_status, status, notes, created_at"
    )
    .eq("farm_id", session.farmId)
    .order("created_at", { ascending: false });

  if (error) {
    return NextResponse.json({ error: "पशु सूची लोड नहीं हो सकी।" }, { status: 500 });
  }

  return NextResponse.json({ ok: true, animals: data || [] });
}

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  }

  const session = await getVerifiedFarmerSession();
  if (!session) {
    return NextResponse.json({ error: "कृपया पहले लॉगिन करें।" }, { status: 401 });
  }
  if (!["owner", "manager"].includes(session.farmRole)) {
    return NextResponse.json({ error: "आपको पशु जोड़ने की अनुमति नहीं है।" }, { status: 403 });
  }

  const body = await request.json().catch(() => null);
  const parsed = animalCreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "कृपया पशु की जानकारी सही से भरें।" },
      { status: 400 }
    );
  }

  const supabase = await createClient();
  if (!supabase) return NextResponse.json({ error: "Database unavailable" }, { status: 503 });

  const d = parsed.data;
  const { data, error } = await supabase
    .from("animals")
    .insert({
      farm_id: session.farmId,
      animal_code: d.animal_code,
      name: d.name || null,
      animal_type: d.animal_type,
      breed: d.breed || null,
      date_of_birth: d.date_of_birth || null,
      estimated_age_months: d.estimated_age_months ?? null,
      purchase_date: d.purchase_date || null,
      purchase_price_paise: d.purchase_price_rupees ?? null,
      milk_capacity_litres: d.milk_capacity_litres ?? null,
      pregnancy_status: d.pregnancy_status,
      status: d.status,
      notes: d.notes || null
    })
    .select("*")
    .single();

  if (error) {
    if (error.code === "23505") {
      return NextResponse.json(
        { error: "यह पशु ID आपके फार्म में पहले से मौजूद है।" },
        { status: 409 }
      );
    }
    return NextResponse.json({ error: "पशु सेव नहीं हो सका।" }, { status: 500 });
  }

  await writeAuditLog({
    farmId: session.farmId,
    actorUserId: session.userId,
    actorRole: session.farmRole,
    action: "animal.created",
    resourceType: "animal",
    resourceId: data.id,
    metadata: { animal_code: data.animal_code, animal_type: data.animal_type },
    ip: getClientIp(request.headers)
  });

  return NextResponse.json({ ok: true, animal: data }, { status: 201 });
}
