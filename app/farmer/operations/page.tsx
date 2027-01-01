import { redirect } from "next/navigation";
import { getVerifiedFarmerSession } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import { getServerTranslations } from "@/lib/i18n/server";
import { getTodayIST } from "@/lib/format";
import { FarmerShell } from "@/components/farmer/FarmerShell";
import { OperationsClient } from "@/components/farmer/OperationsClient";

export const dynamic = "force-dynamic";

export default async function OperationsPage() {
  const session = await getVerifiedFarmerSession();
  if (!session) redirect("/farmer/login?reason=auth_required");

  const { locale, t } = await getServerTranslations();
  const today = getTodayIST();
  const supabase = await createClient();

  let upcomingVaccinations = 0;
  let lowFeedItems = 0;
  let pregnantCount = 0;

  if (supabase) {
    const [vaccRes, feedRes, pregRes] = await Promise.allSettled([
      supabase
        .from("vaccinations")
        .select("id", { count: "exact", head: true })
        .eq("farm_id", session.farmId)
        .gte("next_due_date", today),
      supabase
        .from("feed_inventory")
        .select("quantity_on_hand, reorder_level")
        .eq("farm_id", session.farmId),
      supabase
        .from("pregnancy_records")
        .select("id", { count: "exact", head: true })
        .eq("farm_id", session.farmId)
        .eq("status", "confirmed")
    ]);

    if (vaccRes.status === "fulfilled" && !vaccRes.value.error) {
      upcomingVaccinations = vaccRes.value.count ?? 0;
    }
    if (pregRes.status === "fulfilled" && !pregRes.value.error) {
      pregnantCount = pregRes.value.count ?? 0;
    }
    if (feedRes.status === "fulfilled" && !feedRes.value.error && feedRes.value.data) {
      lowFeedItems = feedRes.value.data.filter(
        (item) => Number(item.quantity_on_hand || 0) <= Number(item.reorder_level || 0)
      ).length;
    }
  }

  return (
    <FarmerShell
      farmName={session.farmName}
      farmerName={session.fullName}
      locale={locale}
      logoutLabel={t.dashboard.logout}
    >
      <OperationsClient
        today={today}
        locale={locale}
        upcomingVaccinations={upcomingVaccinations}
        lowFeedItems={lowFeedItems}
        pregnantCount={pregnantCount}
      />
    </FarmerShell>
  );
}
