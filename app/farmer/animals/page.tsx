import { redirect } from "next/navigation";
import { getVerifiedFarmerSession } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import { getServerTranslations } from "@/lib/i18n/server";
import { FarmerShell } from "@/components/farmer/FarmerShell";
import { AnimalsClient, type AnimalRow } from "@/components/farmer/AnimalsClient";

export const dynamic = "force-dynamic";

export default async function AnimalsPage() {
  const session = await getVerifiedFarmerSession();
  if (!session) redirect("/farmer/login?reason=auth_required");

  const { locale, t } = await getServerTranslations();
  const supabase = await createClient();

  let animals: AnimalRow[] = [];
  if (supabase) {
    const { data } = await supabase
      .from("animals")
      .select(
        "id, animal_code, name, animal_type, breed, milk_capacity_litres, purchase_price_paise, pregnancy_status, status, notes"
      )
      .eq("farm_id", session.farmId)
      .order("created_at", { ascending: false });
    animals = (data as AnimalRow[]) || [];
  }

  return (
    <FarmerShell
      farmName={session.farmName}
      farmerName={session.fullName}
      locale={locale}
      logoutLabel={t.dashboard.logout}
    >
      <AnimalsClient initialAnimals={animals} locale={locale} />
    </FarmerShell>
  );
}
