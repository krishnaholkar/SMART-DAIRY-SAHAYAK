import { redirect } from "next/navigation";
import { getVerifiedFarmerSession } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import { getServerTranslations } from "@/lib/i18n/server";
import { getTodayIST } from "@/lib/format";
import { FarmerShell } from "@/components/farmer/FarmerShell";
import {
  MilkClient,
  type MilkRecordRow,
  type SimpleAnimalOption
} from "@/components/farmer/MilkClient";

export const dynamic = "force-dynamic";

export default async function MilkPage() {
  const session = await getVerifiedFarmerSession();
  if (!session) redirect("/farmer/login?reason=auth_required");

  const { locale, t } = await getServerTranslations();
  const today = getTodayIST();
  const supabase = await createClient();

  let records: MilkRecordRow[] = [];
  let animals: SimpleAnimalOption[] = [];

  if (supabase) {
    const [recRes, animRes] = await Promise.all([
      supabase
        .from("milk_records")
        .select(
          "id, animal_id, record_date, session, quantity_litres, fat_percent, snf_percent, notes, animals(animal_code, name)"
        )
        .eq("farm_id", session.farmId)
        .order("record_date", { ascending: false })
        .order("created_at", { ascending: false })
        .limit(60),
      supabase
        .from("animals")
        .select("id, animal_code, name")
        .eq("farm_id", session.farmId)
        .eq("status", "active")
        .order("animal_code", { ascending: true })
    ]);

    records = (recRes.data as unknown as MilkRecordRow[]) || [];
    animals = (animRes.data as SimpleAnimalOption[]) || [];
  }

  return (
    <FarmerShell
      farmName={session.farmName}
      farmerName={session.fullName}
      locale={locale}
      logoutLabel={t.dashboard.logout}
    >
      <MilkClient
        initialRecords={records}
        animals={animals}
        today={today}
        locale={locale}
      />
    </FarmerShell>
  );
}
