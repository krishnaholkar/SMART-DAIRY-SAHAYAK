import { NextResponse, type NextRequest } from "next/server";
import { getVerifiedFarmerSession } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import { verifySameOrigin } from "@/lib/security/csrf";
import { milkRecordCreateSchema, isoDateSchema } from "@/lib/validation/dairy";
import { writeAuditLog } from "@/lib/auth/audit";
import { getClientIp } from "@/lib/security/cookies";

export async function GET(request: NextRequest) {
  const session = await getVerifiedFarmerSession();
  if (!session) {
    return NextResponse.json({ error: "कृपया पहले लॉगिन करें।" }, { status: 401 });
  }

  const supabase = await createClient();
  if (!supabase) return NextResponse.json({ error: "Database unavailable" }, { status: 503 });

  const dateParam = request.nextUrl.searchParams.get("date");
  let query = supabase
    .from("milk_records")
    .select(
      "id, animal_id, record_date, session, quantity_litres, fat_percent, snf_percent, notes, created_at, animals(animal_code, name)"
    )
    .eq("farm_id", session.farmId)
    .order("record_date", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(100);

  if (dateParam && isoDateSchema.safeParse(dateParam).success) {
    query = query.eq("record_date", dateParam);
  }

  const { data, error } = await query;
  if (error) {
    return NextResponse.json({ error: "दूध रिकॉर्ड लोड नहीं हो सके।" }, { status: 500 });
  }

  return NextResponse.json({ ok: true, records: data || [] });
}

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  }

  const session = await getVerifiedFarmerSession();
  if (!session) {
    return NextResponse.json({ error: "कृपया पहले लॉगिन करें।" }, { status: 401 });
  }
  if (!["owner", "manager", "worker"].includes(session.farmRole)) {
    return NextResponse.json({ error: "आपको दूध रिकॉर्ड जोड़ने की अनुमति नहीं है।" }, { status: 403 });
  }

  const body = await request.json().catch(() => null);
  const parsed = milkRecordCreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "कृपया दूध की जानकारी सही से भरें।" },
      { status: 400 }
    );
  }

  const d = parsed.data;
  const supabase = await createClient();
  if (!supabase) return NextResponse.json({ error: "Database unavailable" }, { status: 503 });

  // Verify animal belongs to this farm if animal_id is provided
  const animalId = d.animal_id ? d.animal_id : null;
  if (animalId) {
    const { data: animal } = await supabase
      .from("animals")
      .select("id")
      .eq("id", animalId)
      .eq("farm_id", session.farmId)
      .maybeSingle();
    if (!animal) {
      return NextResponse.json({ error: "चुना गया पशु आपके फार्म में नहीं मिला।" }, { status: 404 });
    }
  }

  const { data, error } = await supabase
    .from("milk_records")
    .insert({
      farm_id: session.farmId,
      animal_id: animalId,
      record_date: d.record_date,
      session: d.session,
      quantity_litres: d.quantity_litres,
      fat_percent: d.fat_percent ?? null,
      snf_percent: d.snf_percent ?? null,
      notes: d.notes || null,
      idempotency_key: d.idempotency_key || null,
      recorded_by: session.userId
    })
    .select("*")
    .single();

  if (error) {
    if (error.code === "23505") {
      return NextResponse.json(
        { error: "इस तारीख और समय (सुबह/शाम) का दूध रिकॉर्ड पहले से दर्ज है।" },
        { status: 409 }
      );
    }
    return NextResponse.json({ error: "दूध रिकॉर्ड सेव नहीं हो सका।" }, { status: 500 });
  }

  await writeAuditLog({
    farmId: session.farmId,
    actorUserId: session.userId,
    actorRole: session.farmRole,
    action: "milk_record.created",
    resourceType: "milk_record",
    resourceId: data.id,
    metadata: { record_date: data.record_date, session: data.session, qty: data.quantity_litres },
    ip: getClientIp(request.headers)
  });

  return NextResponse.json({ ok: true, record: data }, { status: 201 });
}
