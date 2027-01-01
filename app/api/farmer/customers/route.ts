import { NextResponse } from "next/server";
import { getVerifiedFarmerSession } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import { verifySameOrigin } from "@/lib/security/csrf";
import {
  calculateCustomerBalancePaise,
  customerCreateSchema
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

  const [customersRes, deliveriesRes, paymentsRes] = await Promise.all([
    supabase
      .from("customers")
      .select(
        "id, name, phone, address, milk_price_paise_per_litre, delivery_frequency, opening_balance_paise, is_active, notes, created_at"
      )
      .eq("farm_id", session.farmId)
      .order("name", { ascending: true }),
    supabase
      .from("milk_deliveries")
      .select("customer_id, total_amount_paise")
      .eq("farm_id", session.farmId),
    supabase
      .from("customer_payments")
      .select("customer_id, amount_paise")
      .eq("farm_id", session.farmId)
  ]);

  if (customersRes.error) {
    return NextResponse.json({ error: "ग्राहक सूची लोड नहीं हो सकी।" }, { status: 500 });
  }

  const billedMap = new Map<string, number>();
  for (const row of deliveriesRes.data || []) {
    const cid = String(row.customer_id);
    billedMap.set(cid, (billedMap.get(cid) || 0) + Number(row.total_amount_paise || 0));
  }

  const paidMap = new Map<string, number>();
  for (const row of paymentsRes.data || []) {
    const cid = String(row.customer_id);
    paidMap.set(cid, (paidMap.get(cid) || 0) + Number(row.amount_paise || 0));
  }

  const customers = (customersRes.data || []).map((c) => {
    const totalBilledPaise = billedMap.get(c.id) || 0;
    const totalPaidPaise = paidMap.get(c.id) || 0;
    const balancePaise = calculateCustomerBalancePaise({
      openingBalancePaise: Number(c.opening_balance_paise || 0),
      totalBilledPaise,
      totalPaidPaise
    });
    return {
      ...c,
      total_billed_paise: totalBilledPaise,
      total_paid_paise: totalPaidPaise,
      balance_paise: balancePaise
    };
  });

  return NextResponse.json({ ok: true, customers });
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
    return NextResponse.json({ error: "आपको ग्राहक जोड़ने की अनुमति नहीं है।" }, { status: 403 });
  }

  const body = await request.json().catch(() => null);
  const parsed = customerCreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "कृपया ग्राहक की सही जानकारी भरें।" },
      { status: 400 }
    );
  }

  const d = parsed.data;
  const supabase = await createClient();
  if (!supabase) return NextResponse.json({ error: "Database unavailable" }, { status: 503 });

  const { data, error } = await supabase
    .from("customers")
    .insert({
      farm_id: session.farmId,
      name: d.name,
      phone: d.phone || null,
      address: d.address || null,
      milk_price_paise_per_litre: d.milk_price_rupees ?? 0,
      delivery_frequency: d.delivery_frequency,
      opening_balance_paise: d.opening_balance_rupees,
      notes: d.notes || null
    })
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: "ग्राहक सेव नहीं हो सका।" }, { status: 500 });
  }

  await writeAuditLog({
    farmId: session.farmId,
    actorUserId: session.userId,
    actorRole: session.farmRole,
    action: "customer.created",
    resourceType: "customer",
    resourceId: data.id,
    metadata: { name: data.name },
    ip: getClientIp(request.headers)
  });

  return NextResponse.json({ ok: true, customer: data }, { status: 201 });
}
