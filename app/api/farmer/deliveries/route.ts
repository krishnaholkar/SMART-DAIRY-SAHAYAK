import { NextResponse } from "next/server";
import { getVerifiedFarmerSession } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import { verifySameOrigin } from "@/lib/security/csrf";
import {
  calculateDeliveryTotalPaise,
  deliveryCreateSchema
} from "@/lib/validation/dairy";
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
    .from("milk_deliveries")
    .select(
      "id, customer_id, delivery_date, session, quantity_litres, rate_paise_per_litre, total_amount_paise, notes, created_at, customers(name)"
    )
    .eq("farm_id", session.farmId)
    .order("delivery_date", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(100);

  if (error) {
    return NextResponse.json({ error: "डिलीवरी रिकॉर्ड लोड नहीं हो सके।" }, { status: 500 });
  }

  return NextResponse.json({ ok: true, deliveries: data || [] });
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
    return NextResponse.json({ error: "अनुमति नहीं है।" }, { status: 403 });
  }

  const body = await request.json().catch(() => null);
  const parsed = deliveryCreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "कृपया डिलीवरी जानकारी सही से भरें।" },
      { status: 400 }
    );
  }

  const d = parsed.data;
  const supabase = await createClient();
  if (!supabase) return NextResponse.json({ error: "Database unavailable" }, { status: 503 });

  // Verify customer belongs to this farm
  const { data: customer } = await supabase
    .from("customers")
    .select("id")
    .eq("id", d.customer_id)
    .eq("farm_id", session.farmId)
    .maybeSingle();
  if (!customer) {
    return NextResponse.json({ error: "ग्राहक आपके फार्म में नहीं मिला।" }, { status: 404 });
  }

  // Always compute total on the server using scaled integer paise
  const totalAmountPaise = calculateDeliveryTotalPaise(
    d.quantity_litres,
    d.rate_rupees_per_litre
  );

  const { data, error } = await supabase
    .from("milk_deliveries")
    .insert({
      farm_id: session.farmId,
      customer_id: d.customer_id,
      delivery_date: d.delivery_date,
      session: d.session,
      quantity_litres: d.quantity_litres,
      rate_paise_per_litre: d.rate_rupees_per_litre,
      total_amount_paise: totalAmountPaise,
      notes: d.notes || null,
      idempotency_key: d.idempotency_key || null,
      created_by: session.userId
    })
    .select("*")
    .single();

  if (error) {
    if (error.code === "23505") {
      return NextResponse.json(
        { error: "इस ग्राहक की इस तारीख और समय की दूध डिलीवरी पहले से दर्ज है।" },
        { status: 409 }
      );
    }
    return NextResponse.json({ error: "डिलीवरी सेव नहीं हो सकी।" }, { status: 500 });
  }

  await writeAuditLog({
    farmId: session.farmId,
    actorUserId: session.userId,
    actorRole: session.farmRole,
    action: "milk_delivery.created",
    resourceType: "milk_delivery",
    resourceId: data.id,
    metadata: { total_amount_paise: totalAmountPaise, qty: d.quantity_litres },
    ip: getClientIp(request.headers)
  });

  return NextResponse.json({ ok: true, delivery: data }, { status: 201 });
}
