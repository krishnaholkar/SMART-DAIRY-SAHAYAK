"use client";

import { useMemo, useState } from "react";
import { CalendarDays, Stethoscope, Wheat, Bell } from "lucide-react";
import { calculateCalvingPrediction, type CalvingSpecies } from "@/lib/dairy/calving";
import { formatDateIN } from "@/lib/format";
import { AnimalAvatar } from "@/components/farmer/AnimalAvatar";
import type { Locale } from "@/lib/i18n/messages";

const REMINDER_LABELS: Record<string, { hi: string; en: string }> = {
  before_30: { hi: "30 दिन पहले", en: "30 days before" },
  before_15: { hi: "15 दिन पहले", en: "15 days before" },
  before_7: { hi: "7 दिन पहले", en: "7 days before" },
  before_3: { hi: "3 दिन पहले", en: "3 days before" },
  window_start: { hi: "अनुमानित शुरुआत", en: "Window start" },
  window_mid: { hi: "अनुमानित मध्य", en: "Mid-window" },
  overdue: { hi: "समय पूरा (जांच करें)", en: "Overdue check" }
};

export function OperationsClient({
  today,
  locale,
  upcomingVaccinations,
  lowFeedItems,
  pregnantCount
}: {
  today: string;
  locale: Locale;
  upcomingVaccinations: number;
  lowFeedItems: number;
  pregnantCount: number;
}) {
  const isHi = locale === "hi";
  const [species, setSpecies] = useState<CalvingSpecies>("cow");
  const [crossingDate, setCrossingDate] = useState(today);

  const prediction = useMemo(() => {
    try {
      return calculateCalvingPrediction(species, crossingDate, "calc");
    } catch {
      return null;
    }
  }, [species, crossingDate]);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-black">
          {isHi ? "ब्याना तारीख़, टीकाकरण और इन-ऐप रिमाइंडर" : "Calving, Health & Reminders"}
        </h1>
        <p className="muted text-sm">
          {isHi
            ? "कोई बाहरी SMS/WhatsApp खर्च नहीं — सभी अलर्ट सीधे ऐप के अंदर।"
            : "Zero external SMS/WhatsApp dependencies — all alerts live inside the app."}
        </p>
      </div>

      {/* Live In-App Reminders */}
      <section className="grid grid-cols-3 gap-3">
        <div className="card p-3 sm:p-4 text-center">
          <Stethoscope className="mx-auto text-[#176b43]" size={22} />
          <p className="muted mt-1 text-xs font-semibold">{isHi ? "आगामी टीकाकरण" : "Vaccinations"}</p>
          <p className="text-2xl font-black text-[#115333]">{upcomingVaccinations}</p>
        </div>
        <div className="card p-3 sm:p-4 text-center">
          <CalendarDays className="mx-auto text-[#176b43]" size={22} />
          <p className="muted mt-1 text-xs font-semibold">{isHi ? "गर्भवती पशु" : "Pregnant"}</p>
          <p className="text-2xl font-black text-[#115333]">{pregnantCount}</p>
        </div>
        <div className="card p-3 sm:p-4 text-center">
          <Wheat className="mx-auto text-amber-700" size={22} />
          <p className="muted mt-1 text-xs font-semibold">{isHi ? "कम चारा स्टॉक" : "Low Feed"}</p>
          <p className="text-2xl font-black text-amber-800">{lowFeedItems}</p>
        </div>
      </section>

      {/* Exact Calendar-Month Calving Predictor */}
      <section className="card space-y-4 border-[#c8e0d1]">
        <div className="flex items-center gap-3">
          <AnimalAvatar type={species} size="md" />
          <div>
            <h2 className="text-lg font-black">
              {isHi ? "सटीक ब्याना अनुमान कैलकुलेटर" : "Exact Calving Prediction Calculator"}
            </h2>
            <p className="muted text-xs">
              {isHi
                ? "गाय: क्रॉसिंग + 9 कैलेंडर महीने (+10 दिन) · भैंस: क्रॉसिंग + 10 कैलेंडर महीने (+10 दिन)"
                : "Cow: +9 calendar months (+10 days) · Buffalo: +10 calendar months (+10 days)"}
            </p>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="label">{isHi ? "पशु चुनें" : "Animal"}</label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setSpecies("cow")}
                className={`min-h-[46px] rounded-xl border font-bold text-sm ${
                  species === "cow" ? "border-[#176b43] bg-[#176b43] text-white" : "border-[#dce5dc] bg-white"
                }`}
              >
                {isHi ? "🐄 गाय (+9 महीने)" : "🐄 Cow (+9 mo)"}
              </button>
              <button
                type="button"
                onClick={() => setSpecies("buffalo")}
                className={`min-h-[46px] rounded-xl border font-bold text-sm ${
                  species === "buffalo" ? "border-[#176b43] bg-[#176b43] text-white" : "border-[#dce5dc] bg-white"
                }`}
              >
                {isHi ? "🐃 भैंस (+10 महीने)" : "🐃 Buffalo (+10 mo)"}
              </button>
            </div>
          </div>
          <div>
            <label className="label" htmlFor="cross_date">
              {isHi ? "क्रॉसिंग / गर्भाधान तारीख़" : "Crossing / AI Date"}
            </label>
            <input
              id="cross_date"
              type="date"
              className="input"
              value={crossingDate}
              onChange={(e) => setCrossingDate(e.target.value)}
            />
          </div>
        </div>

        {prediction && (
          <div className="space-y-3">
            <div className="rounded-2xl border border-[#b9dec8] bg-[#eff7f2] p-4">
              <p className="text-xs font-bold text-[#176b43]">
                {isHi ? "अनुमानित ब्याना अवधि (गारंटी नहीं, अनुमान)" : "Expected Calving Window (Estimate)"}
              </p>
              <p className="mt-1 text-xl font-black text-[#115333]">
                {formatDateIN(prediction.earliestExpectedDate, locale)} —{" "}
                {formatDateIN(prediction.latestExpectedDate, locale)}
              </p>
              <p className="muted mt-1 text-xs">
                {isHi
                  ? "क्रॉसिंग अपने आप गर्भ की पुष्टि नहीं है। कृपया पशु चिकित्सक से जांच करवाएं।"
                  : "A breeding event does not automatically confirm pregnancy. Please confirm with a vet."}
              </p>
            </div>

            <div>
              <p className="text-sm font-extrabold flex items-center gap-1.5 mb-2">
                <Bell size={16} className="text-[#176b43]" />
                <span>{isHi ? "सुझाई गई रिमाइंडर तारीख़ें" : "Suggested Reminder Dates"}</span>
              </p>
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                {prediction.reminders.map((r) => (
                  <div key={r.kind} className="rounded-xl border border-[#e6ede6] bg-white p-2.5 text-xs">
                    <p className="muted font-semibold">
                      {isHi ? REMINDER_LABELS[r.kind]?.hi : REMINDER_LABELS[r.kind]?.en}
                    </p>
                    <p className="mt-0.5 font-black text-[#17231d]">
                      {formatDateIN(r.dueDate, locale)}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
