import { NextResponse } from "next/server";
import { getVerifiedFarmerSession } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import { verifySameOrigin } from "@/lib/security/csrf";
import { transactionCreateSchema } from "@/lib/validation/dairy";
import { writeAuditLog } from "@/lib/auth/audit";
import { getClientIp } from "@/lib/security/cookies";

export async function GET() {
  const session = await getVerifiedFarmerSession();
  if (!session) {
    return NextResponse.json({ error: "कृपया पहले लॉगिन करें।" }, { status: 401 });
  }

  const supabase = await createClient();
  if (!supabase) return NextResponse.json({ error: "Database unavailable" }, { status: 503 });

  const [incomeRes, expenseRes] = await Promise.all([
    supabase
      .from("income_entries")
      .select("id, entry_date, category, amount_paise, payment_mode, description, is_reversed, created_at")
      .eq("farm_id", session.farmId)
      .order("entry_date", { ascending: false })
      .limit(100),
    supabase
      .from("expense_entries")
      .select("id, entry_date, category, amount_paise, payment_mode, description, is_reversed, created_at")
      .eq("farm_id", session.farmId)
      .order("entry_date", { ascending: false })
      .limit(100)
  ]);

  if (incomeRes.error || expenseRes.error) {
    return NextResponse.json({ error: "लेन-देन लोड नहीं हो सके।" }, { status: 500 });
  }

  const income = (incomeRes.data || []).map((r) => ({ ...r, type: "income" as const }));
  const expense = (expenseRes.data || []).map((r) => ({ ...r, type: "expense" as const }));
  const transactions = [...income, ...expense].sort((a, b) =>
    a.entry_date < b.entry_date ? 1 : a.entry_date > b.entry_date ? -1 : a.created_at < b.created_at ? 1 : -1
  );

  return NextResponse.json({ ok: true, transactions });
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
    return NextResponse.json({ error: "आपको आमदनी/खर्च दर्ज करने की अनुमति नहीं है।" }, { status: 403 });
  }

  const body = await request.json().catch(() => null);
  const parsed = transactionCreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "कृपया सही जानकारी भरें।" },
      { status: 400 }
    );
  }

  const d = parsed.data;
  const supabase = await createClient();
  if (!supabase) return NextResponse.json({ error: "Database unavailable" }, { status: 503 });

  if (d.type === "income") {
    const { data, error } = await supabase
      .from("income_entries")
      .insert({
        farm_id: session.farmId,
        entry_date: d.entry_date,
        category: d.category,
        amount_paise: d.amount_rupees,
        payment_mode: d.payment_mode,
        customer_id: d.customer_id || null,
        animal_id: d.animal_id || null,
        description: d.description || null,
        idempotency_key: d.idempotency_key || null,
        created_by: session.userId
      })
      .select("*")
      .single();

    if (error) {
      return NextResponse.json({ error: "आमदनी सेव नहीं हो सकी।" }, { status: 500 });
    }

    const { error: ledgerErr } = await supabase.from("ledger_entries").insert({
      farm_id: session.farmId,
      entry_date: d.entry_date,
      direction: "credit",
      entry_kind: "income",
      amount_paise: d.amount_rupees,
      source_table: "income_entries",
      source_id: data.id,
      notes: d.description || d.category,
      created_by: session.userId
    });
    if (ledgerErr) {
      console.error("[transactions] income ledger insert error:", ledgerErr.message);
    }

    await writeAuditLog({
      farmId: session.farmId,
      actorUserId: session.userId,
      actorRole: session.farmRole,
      action: "income.created",
      resourceType: "income_entry",
      resourceId: data.id,
      metadata: { category: d.category, amount_paise: d.amount_rupees },
      ip: getClientIp(request.headers)
    });

    return NextResponse.json({ ok: true, entry: { ...data, type: "income" } }, { status: 201 });
  }

  const { data, error } = await supabase
    .from("expense_entries")
    .insert({
      farm_id: session.farmId,
      entry_date: d.entry_date,
      category: d.category,
      amount_paise: d.amount_rupees,
      payment_mode: d.payment_mode,
      animal_id: d.animal_id || null,
      description: d.description || null,
      idempotency_key: d.idempotency_key || null,
      created_by: session.userId
    })
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: "खर्च सेव नहीं हो सका।" }, { status: 500 });
  }

  const { error: ledgerErr } = await supabase.from("ledger_entries").insert({
    farm_id: session.farmId,
    entry_date: d.entry_date,
    direction: "debit",
    entry_kind: d.category === "owner_withdrawal" ? "owner_withdrawal" : "expense",
    amount_paise: d.amount_rupees,
    source_table: "expense_entries",
    source_id: data.id,
    notes: d.description || d.category,
    created_by: session.userId
  });
  if (ledgerErr) {
    console.error("[transactions] expense ledger insert error:", ledgerErr.message);
  }

  await writeAuditLog({
    farmId: session.farmId,
    actorUserId: session.userId,
    actorRole: session.farmRole,
    action: "expense.created",
    resourceType: "expense_entry",
    resourceId: data.id,
    metadata: { category: d.category, amount_paise: d.amount_rupees },
    ip: getClientIp(request.headers)
  });

  return NextResponse.json({ ok: true, entry: { ...data, type: "expense" } }, { status: 201 });
}
