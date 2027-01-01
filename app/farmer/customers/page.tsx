import { redirect } from "next/navigation";
import { getVerifiedFarmerSession } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import { getServerTranslations } from "@/lib/i18n/server";
import { getTodayIST } from "@/lib/format";
import { calculateCustomerBalancePaise } from "@/lib/validation/dairy";
import { FarmerShell } from "@/components/farmer/FarmerShell";
import {
  CustomersClient,
  type CustomerSummaryRow
} from "@/components/farmer/CustomersClient";

export const dynamic = "force-dynamic";

export default async function CustomersPage() {
  const session = await getVerifiedFarmerSession();
  if (!session) redirect("/farmer/login?reason=auth_required");

  const { locale, t } = await getServerTranslations();
  const today = getTodayIST();
  const supabase = await createClient();

  let customers: CustomerSummaryRow[] = [];
  if (supabase) {
    const [custRes, delRes, payRes] = await Promise.all([
      supabase
        .from("customers")
        .select("id, name, phone, milk_price_paise_per_litre, opening_balance_paise")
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

    const billedMap = new Map<string, number>();
    for (const r of delRes.data || []) {
      const id = String(r.customer_id);
      billedMap.set(id, (billedMap.get(id) || 0) + Number(r.total_amount_paise || 0));
    }

    const paidMap = new Map<string, number>();
    for (const r of payRes.data || []) {
      const id = String(r.customer_id);
      paidMap.set(id, (paidMap.get(id) || 0) + Number(r.amount_paise || 0));
    }

    customers = (custRes.data || []).map((c) => {
      const totalBilledPaise = billedMap.get(c.id) || 0;
      const totalPaidPaise = paidMap.get(c.id) || 0;
      return {
        id: c.id,
        name: c.name,
        phone: c.phone,
        milk_price_paise_per_litre: Number(c.milk_price_paise_per_litre || 0),
        total_billed_paise: totalBilledPaise,
        total_paid_paise: totalPaidPaise,
        balance_paise: calculateCustomerBalancePaise({
          openingBalancePaise: Number(c.opening_balance_paise || 0),
          totalBilledPaise,
          totalPaidPaise
        })
      };
    });
  }

  return (
    <FarmerShell
      farmName={session.farmName}
      farmerName={session.fullName}
      locale={locale}
      logoutLabel={t.dashboard.logout}
    >
      <CustomersClient initialCustomers={customers} today={today} locale={locale} />
    </FarmerShell>
  );
}
