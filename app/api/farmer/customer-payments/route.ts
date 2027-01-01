import { NextResponse } from "next/server";
import { getVerifiedFarmerSession } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import { verifySameOrigin } from "@/lib/security/csrf";
import { customerPaymentCreateSchema } from "@/lib/validation/dairy";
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
    .from("customer_payments")
    .select(
      "id, customer_id, payment_date, amount_paise, payment_type, payment_mode, reference_no, notes, created_at, customers(name)"
    )
    .eq("farm_id", session.farmId)
    .order("payment_date", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(100);

  if (error) {
    return NextResponse.json({ error: "भुगतान रिकॉर्ड लोड नहीं हो सके।" }, { status: 500 });
  }

  return NextResponse.json({ ok: true, payments: data || [] });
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
    return NextResponse.json({ error: "आपको भुगतान दर्ज करने की अनुमति नहीं है।" }, { status: 403 });
  }

  const body = await request.json().catch(() => null);
  const parsed = customerPaymentCreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "कृपया भुगतान की सही जानकारी भरें।" },
      { status: 400 }
    );
  }

  const d = parsed.data;
  const supabase = await createClient();
  if (!supabase) return NextResponse.json({ error: "Database unavailable" }, { status: 503 });

  const { data: customer } = await supabase
    .from("customers")
    .select("id, name")
    .eq("id", d.customer_id)
    .eq("farm_id", session.farmId)
    .maybeSingle();
  if (!customer) {
    return NextResponse.json({ error: "ग्राहक आपके फार्म में नहीं मिला।" }, { status: 404 });
  }

  const { data, error } = await supabase
    .from("customer_payments")
    .insert({
      farm_id: session.farmId,
      customer_id: d.customer_id,
      payment_date: d.payment_date,
      amount_paise: d.amount_rupees,
      payment_type: d.payment_type,
      payment_mode: d.payment_mode,
      reference_no: d.reference_no || null,
      notes: d.notes || null,
      idempotency_key: d.idempotency_key || null,
      created_by: session.userId
    })
    .select("*")
    .single();

  if (error) {
    if (error.code === "23505") {
      return NextResponse.json(
        { error: "यह भुगतान पहले ही दर्ज किया जा चुका है (डुप्लीकेट रोका गया)।" },
        { status: 409 }
      );
    }
    return NextResponse.json({ error: "भुगतान सेव नहीं हो सका।" }, { status: 500 });
  }

  // Record matching immutable ledger entry (best-effort; does not overwrite history)
  const { error: ledgerErr } = await supabase.from("ledger_entries").insert({
    farm_id: session.farmId,
    entry_date: d.payment_date,
    direction: "credit",
    entry_kind: d.payment_type === "advance" ? "advance" : "customer_payment",
    amount_paise: d.amount_rupees,
    source_table: "customer_payments",
    source_id: data.id,
    notes: `${customer.name} (${d.payment_mode})`,
    created_by: session.userId
  });
  if (ledgerErr) {
    console.error("[customer-payments] ledger insert error:", ledgerErr.message);
  }

  await writeAuditLog({
    farmId: session.farmId,
    actorUserId: session.userId,
    actorRole: session.farmRole,
    action: "customer_payment.created",
    resourceType: "customer_payment",
    resourceId: data.id,
    metadata: { amount_paise: d.amount_rupees, payment_type: d.payment_type, payment_mode: d.payment_mode },
    ip: getClientIp(request.headers)
  });

  return NextResponse.json({ ok: true, payment: data }, { status: 201 });
}
