import { redirect } from "next/navigation";
import Link from "next/link";
import {
  Milk,
  Wallet,
  Users,
  CalendarDays,
  Stethoscope,
  Wheat,
  PawPrint,
  AlertTriangle
} from "lucide-react";
import { getVerifiedFarmerSession } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import { getServerTranslations } from "@/lib/i18n/server";
import { formatDateIN, formatINR, formatLitres, getTodayIST } from "@/lib/format";
import { addDays } from "@/lib/dairy/calving";
import { FarmerShell } from "@/components/farmer/FarmerShell";

export const dynamic = "force-dynamic";

interface TransactionPreview {
  id: string;
  type: "income" | "expense";
  category: string;
  amount_paise: number;
  entry_date: string;
}

export default async function FarmerDashboardPage() {
  const session = await getVerifiedFarmerSession();
  if (!session) {
    redirect("/farmer/login?reason=auth_required");
  }

  const { locale, t } = await getServerTranslations();
  const isHi = locale === "hi";
  const today = getTodayIST();
  const supabase = await createClient();

  let totalAnimals = 0;
  let morningMilk = 0;
  let eveningMilk = 0;
  let todayIncomePaise = 0;
  let todayExpensePaise = 0;
  let pendingPaymentsPaise = 0;
  let pregnantAnimals = 0;
  let upcomingCalving = 0;
  let upcomingVaccinations = 0;
  let lowFeedStock = 0;
  let recentTransactions: TransactionPreview[] = [];

  if (supabase) {
    const farmId = session.farmId;

    const [
      animalsRes,
      milkRes,
      incomeRes,
      expenseRes,
      pregnancyRes,
      vaccinationRes,
      feedRes
    ] = await Promise.allSettled([
      supabase
        .from("animals")
        .select("id", { count: "exact", head: true })
        .eq("farm_id", farmId)
        .eq("status", "active"),
      supabase
        .from("milk_records")
        .select("session, quantity_litres")
        .eq("farm_id", farmId)
        .eq("record_date", today),
      supabase
        .from("income_entries")
        .select("id, category, amount_paise, entry_date")
        .eq("farm_id", farmId)
        .order("entry_date", { ascending: false })
        .limit(10),
      supabase
        .from("expense_entries")
        .select("id, category, amount_paise, entry_date")
        .eq("farm_id", farmId)
        .order("entry_date", { ascending: false })
        .limit(10),
      supabase
        .from("pregnancy_records")
        .select("id, earliest_expected_calving", { count: "exact" })
        .eq("farm_id", farmId)
        .eq("status", "confirmed"),
      supabase
        .from("vaccinations")
        .select("id", { count: "exact", head: true })
        .eq("farm_id", farmId)
        .gte("next_due_date", today),
      supabase
        .from("feed_inventory")
        .select("quantity_on_hand, reorder_level")
        .eq("farm_id", farmId)
    ]);

    if (animalsRes.status === "fulfilled" && !animalsRes.value.error) {
      totalAnimals = animalsRes.value.count ?? 0;
    }

    if (milkRes.status === "fulfilled" && !milkRes.value.error && milkRes.value.data) {
      for (const row of milkRes.value.data) {
        const qty = Number(row.quantity_litres || 0);
        if (row.session === "morning") morningMilk += qty;
        if (row.session === "evening") eveningMilk += qty;
      }
    }

    const txList: TransactionPreview[] = [];

    if (incomeRes.status === "fulfilled" && !incomeRes.value.error && incomeRes.value.data) {
      for (const row of incomeRes.value.data) {
        const paise = Number(row.amount_paise || 0);
        if (row.entry_date === today) todayIncomePaise += paise;
        txList.push({
          id: String(row.id),
          type: "income",
          category: String(row.category || "income"),
          amount_paise: paise,
          entry_date: String(row.entry_date)
        });
      }
    }

    if (expenseRes.status === "fulfilled" && !expenseRes.value.error && expenseRes.value.data) {
      for (const row of expenseRes.value.data) {
        const paise = Number(row.amount_paise || 0);
        if (row.entry_date === today) todayExpensePaise += paise;
        txList.push({
          id: String(row.id),
          type: "expense",
          category: String(row.category || "expense"),
          amount_paise: paise,
          entry_date: String(row.entry_date)
        });
      }
    }

    recentTransactions = txList
      .sort((a, b) => (a.entry_date < b.entry_date ? 1 : -1))
      .slice(0, 6);

    if (pregnancyRes.status === "fulfilled" && !pregnancyRes.value.error) {
      pregnantAnimals = pregnancyRes.value.count ?? 0;
      const in30Days = addDays(today, 30);
      upcomingCalving = (pregnancyRes.value.data || []).filter(
        (r) =>
          r.earliest_expected_calving &&
          r.earliest_expected_calving >= today &&
          r.earliest_expected_calving <= in30Days
      ).length;
    }

    if (vaccinationRes.status === "fulfilled" && !vaccinationRes.value.error) {
      upcomingVaccinations = vaccinationRes.value.count ?? 0;
    }

    if (feedRes.status === "fulfilled" && !feedRes.value.error && feedRes.value.data) {
      lowFeedStock = feedRes.value.data.filter(
        (item) =>
          Number(item.quantity_on_hand || 0) <= Number(item.reorder_level || 0)
      ).length;
    }

    // Best-effort pending customer balance sum
    const deliveriesRes = await supabase
      .from("milk_deliveries")
      .select("total_amount_paise")
      .eq("farm_id", farmId);
    const paymentsRes = await supabase
      .from("customer_payments")
      .select("amount_paise")
      .eq("farm_id", farmId);
    if (!deliveriesRes.error && !paymentsRes.error) {
      const billed = (deliveriesRes.data || []).reduce(
        (sum, r) => sum + Number(r.total_amount_paise || 0),
        0
      );
      const paid = (paymentsRes.data || []).reduce(
        (sum, r) => sum + Number(r.amount_paise || 0),
        0
      );
      pendingPaymentsPaise = Math.max(0, billed - paid);
    }
  }

  const totalMilkToday = morningMilk + eveningMilk;
  const estimatedProfitPaise = todayIncomePaise - todayExpensePaise;

  const summaryCards = [
    { label: t.dashboard.totalAnimals, value: String(totalAnimals), icon: "🐄" },
    { label: t.dashboard.morningMilk, value: formatLitres(morningMilk), icon: "🌅" },
    { label: t.dashboard.eveningMilk, value: formatLitres(eveningMilk), icon: "🌇" },
    { label: t.dashboard.totalMilkToday, value: formatLitres(totalMilkToday), icon: "🥛" },
    { label: t.dashboard.todayIncome, value: formatINR(todayIncomePaise), icon: "💰" },
    { label: t.dashboard.todayExpense, value: formatINR(todayExpensePaise), icon: "🧾" },
    { label: t.dashboard.estimatedProfit, value: formatINR(estimatedProfitPaise), icon: "📈" },
    { label: t.dashboard.pendingPayments, value: formatINR(pendingPaymentsPaise), icon: "⏳" }
  ];

  const alertTiles = [
    { label: t.dashboard.pregnantAnimals, value: pregnantAnimals, icon: CalendarDays },
    { label: t.dashboard.upcomingCalving, value: upcomingCalving, icon: AlertTriangle },
    { label: t.dashboard.upcomingVaccinations, value: upcomingVaccinations, icon: Stethoscope },
    { label: t.dashboard.lowFeedStock, value: lowFeedStock, icon: Wheat }
  ];

  const quickModules = [
    {
      href: "/farmer/animals",
      icon: PawPrint,
      title: isHi ? "मेरे पशु" : "My Animals",
      desc: isHi ? "गाय, भैंस और बछियों का रिकॉर्ड जोड़ें और देखें" : "Add & manage cows, buffaloes & calves"
    },
    {
      href: "/farmer/milk",
      icon: Milk,
      title: isHi ? "दूध रिकॉर्ड" : "Milk Records",
      desc: isHi ? "सुबह-शाम का दूध और फैट/SNF दर्ज करें" : "Log morning/evening milk & fat/SNF"
    },
    {
      href: "/farmer/customers",
      icon: Users,
      title: isHi ? "ग्राहक और बाकी पैसा" : "Customers & Payments",
      desc: isHi ? "रोज़ की दूध डिलीवरी और भुगतान हिसाब" : "Daily milk deliveries & dues"
    },
    {
      href: "/farmer/accounts",
      icon: Wallet,
      title: isHi ? "आमदनी और खर्च" : "Income & Expenses",
      desc: isHi ? "नकद, बैंक, UPI और मुनाफा देखें" : "Cash, bank, UPI & profit summary"
    }
  ];

  return (
    <FarmerShell
      farmName={session.farmName}
      farmerName={session.fullName}
      locale={locale}
      logoutLabel={t.dashboard.logout}
    >
      <div className="space-y-1">
        <p className="text-sm font-bold text-[#176b43]">
          {t.dashboard.greeting}, {session.fullName} 👋
        </p>
        <p className="muted text-xs sm:text-sm">
          {t.dashboard.subtitle} · {formatDateIN(today, locale)}
        </p>
      </div>

      {/* Primary KPI Grid */}
      <section className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {summaryCards.map((item) => (
          <div className="card p-4 sm:p-5" key={item.label}>
            <div className="flex items-center justify-between gap-2">
              <p className="muted text-xs font-semibold sm:text-sm">{item.label}</p>
              <span className="text-lg" aria-hidden="true">
                {item.icon}
              </span>
            </div>
            <p className="mt-2 text-2xl font-black text-[#115333] sm:text-3xl">
              {item.value}
            </p>
          </div>
        ))}
      </section>

      {/* Reminders & Alerts Summary */}
      <section className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {alertTiles.map(({ label, value, icon: Icon }) => (
          <div
            key={label}
            className="card flex items-center gap-3 p-4 bg-[#f9fbf9]"
          >
            <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#e6f3ec] text-[#176b43]">
              <Icon size={20} aria-hidden="true" />
            </div>
            <div>
              <p className="muted text-xs font-semibold">{label}</p>
              <p className="text-xl font-black">{value}</p>
            </div>
          </div>
        ))}
      </section>

      {/* Recent Transactions */}
      <section className="card">
        <h2 className="text-lg font-extrabold">{t.dashboard.recentTransactions}</h2>
        {recentTransactions.length === 0 ? (
          <p className="muted mt-3 text-sm">{t.dashboard.noTransactions}</p>
        ) : (
          <ul className="mt-4 divide-y divide-[#e6ede6]">
            {recentTransactions.map((tx) => (
              <li key={tx.id} className="flex items-center justify-between py-3 text-sm">
                <div>
                  <p className="font-bold capitalize">{tx.category.replaceAll("_", " ")}</p>
                  <p className="muted text-xs">{formatDateIN(tx.entry_date, locale)}</p>
                </div>
                <span
                  className={
                    tx.type === "income"
                      ? "font-extrabold text-[#176b43]"
                      : "font-extrabold text-red-700"
                  }
                >
                  {tx.type === "income" ? "+" : "-"}
                  {formatINR(tx.amount_paise)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Live Phase 2 Quick Modules */}
      <section className="card bg-[#eff7f2] border-[#c8e0d1]">
        <p className="text-sm font-bold text-[#115333]">
          {isHi ? "मुख्य डेयरी मॉड्यूल (शुरू करने के लिए टैप करें)" : "Core Dairy Modules (tap to open)"}
        </p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {quickModules.map(({ href, icon: Icon, title, desc }) => (
            <Link
              key={href}
              href={href}
              className="rounded-xl border border-[#dce5dc] bg-white p-4 transition hover:border-[#176b43] hover:shadow-sm"
            >
              <Icon className="text-[#176b43]" size={22} aria-hidden="true" />
              <h3 className="mt-2 font-extrabold text-sm">{title}</h3>
              <p className="muted mt-1 text-xs">{desc}</p>
            </Link>
          ))}
        </div>
      </section>
    </FarmerShell>
  );
}
