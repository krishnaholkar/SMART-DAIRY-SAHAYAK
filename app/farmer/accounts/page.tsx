import { redirect } from "next/navigation";
import { getVerifiedFarmerSession } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import { getServerTranslations } from "@/lib/i18n/server";
import { getTodayIST } from "@/lib/format";
import { FarmerShell } from "@/components/farmer/FarmerShell";
import { AccountsClient, type TxRow } from "@/components/farmer/AccountsClient";

export const dynamic = "force-dynamic";

export default async function AccountsPage() {
  const session = await getVerifiedFarmerSession();
  if (!session) redirect("/farmer/login?reason=auth_required");

  const { locale, t } = await getServerTranslations();
  const today = getTodayIST();
  const supabase = await createClient();

  let transactions: TxRow[] = [];
  if (supabase) {
    const [incRes, expRes] = await Promise.all([
      supabase
        .from("income_entries")
        .select("id, entry_date, category, amount_paise, payment_mode, description, created_at")
        .eq("farm_id", session.farmId)
        .order("entry_date", { ascending: false })
        .limit(60),
      supabase
        .from("expense_entries")
        .select("id, entry_date, category, amount_paise, payment_mode, description, created_at")
        .eq("farm_id", session.farmId)
        .order("entry_date", { ascending: false })
        .limit(60)
    ]);

    const inc = (incRes.data || []).map((r) => ({ ...r, type: "income" as const }));
    const exp = (expRes.data || []).map((r) => ({ ...r, type: "expense" as const }));
    transactions = [...inc, ...exp].sort((a, b) =>
      a.entry_date < b.entry_date ? 1 : a.entry_date > b.entry_date ? -1 : a.created_at < b.created_at ? 1 : -1
    );
  }

  return (
    <FarmerShell
      farmName={session.farmName}
      farmerName={session.fullName}
      locale={locale}
      logoutLabel={t.dashboard.logout}
    >
      <AccountsClient initialTransactions={transactions} today={today} locale={locale} />
    </FarmerShell>
  );
}
