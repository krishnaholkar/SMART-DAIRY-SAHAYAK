"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Plus, Loader2, CheckCircle2, AlertCircle } from "lucide-react";
import { formatDateIN, formatLitres } from "@/lib/format";
import type { Locale } from "@/lib/i18n/messages";

export interface MilkRecordRow {
  id: string;
  animal_id: string | null;
  record_date: string;
  session: "morning" | "evening";
  quantity_litres: number;
  fat_percent: number | null;
  snf_percent: number | null;
  notes: string | null;
  animals?: { animal_code: string; name: string | null } | null;
}

export interface SimpleAnimalOption {
  id: string;
  animal_code: string;
  name: string | null;
}

export function MilkClient({
  initialRecords,
  animals,
  today,
  locale
}: {
  initialRecords: MilkRecordRow[];
  animals: SimpleAnimalOption[];
  today: string;
  locale: Locale;
}) {
  const router = useRouter();
  const isHi = locale === "hi";
  const [records, setRecords] = useState<MilkRecordRow[]>(initialRecords);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const [recordDate, setRecordDate] = useState(today);
  const [session, setSession] = useState<"morning" | "evening">("morning");
  const [animalId, setAnimalId] = useState("");
  const [quantity, setQuantity] = useState("");
  const [fat, setFat] = useState("");
  const [snf, setSnf] = useState("");
  const [notes, setNotes] = useState("");

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/farmer/milk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          record_date: recordDate,
          session,
          animal_id: animalId || null,
          quantity_litres: Number(quantity),
          fat_percent: fat ? Number(fat) : null,
          snf_percent: snf ? Number(snf) : null,
          notes: notes || null
        })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFeedback({ type: "err", text: data.error || "दूध रिकॉर्ड सेव नहीं हो सका।" });
        return;
      }
      const matchedAnimal = animals.find((a) => a.id === animalId) || null;
      setRecords((prev) => [
        { ...data.record, animals: matchedAnimal } as MilkRecordRow,
        ...prev
      ]);
      setQuantity("");
      setFat("");
      setSnf("");
      setNotes("");
      setFeedback({
        type: "ok",
        text: isHi ? "दूध रिकॉर्ड सफलतापूर्वक सेव हो गया!" : "Milk record saved!"
      });
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  const todayMorning = records
    .filter((r) => r.record_date === today && r.session === "morning")
    .reduce((sum, r) => sum + Number(r.quantity_litres || 0), 0);
  const todayEvening = records
    .filter((r) => r.record_date === today && r.session === "evening")
    .reduce((sum, r) => sum + Number(r.quantity_litres || 0), 0);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-black">{isHi ? "दूध रिकॉर्ड" : "Milk Records"}</h1>
        <p className="muted text-sm">
          {isHi ? "सुबह और शाम का कुल या पशु-वार दूध लिखें।" : "Log morning & evening bulk or per-animal milk."}
        </p>
      </div>

      {/* Today's Totals */}
      <div className="grid grid-cols-3 gap-3">
        <div className="card p-3 sm:p-4 text-center">
          <p className="muted text-xs font-semibold">{isHi ? "🌅 सुबह" : "🌅 Morning"}</p>
          <p className="mt-1 text-xl font-black text-[#176b43]">{formatLitres(todayMorning)}</p>
        </div>
        <div className="card p-3 sm:p-4 text-center">
          <p className="muted text-xs font-semibold">{isHi ? "🌇 शाम" : "🌇 Evening"}</p>
          <p className="mt-1 text-xl font-black text-[#176b43]">{formatLitres(todayEvening)}</p>
        </div>
        <div className="card p-3 sm:p-4 text-center bg-[#eff7f2]">
          <p className="muted text-xs font-semibold">{isHi ? "🥛 आज कुल" : "🥛 Today"}</p>
          <p className="mt-1 text-xl font-black text-[#115333]">
            {formatLitres(todayMorning + todayEvening)}
          </p>
        </div>
      </div>

      {feedback && (
        <div
          className={`flex items-center gap-2 rounded-xl border p-3 text-sm font-semibold ${
            feedback.type === "ok"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-red-200 bg-red-50 text-red-700"
          }`}
        >
          {feedback.type === "ok" ? <CheckCircle2 size={18} /> : <AlertCircle size={18} />}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Entry Form */}
      <form onSubmit={handleSave} className="card space-y-4">
        <h2 className="text-lg font-extrabold flex items-center gap-2">
          <Plus size={18} className="text-[#176b43]" />
          <span>{isHi ? "नया दूध रिकॉर्ड जोड़ें" : "Add Milk Entry"}</span>
        </h2>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label className="label" htmlFor="milk_date">{isHi ? "तारीख *" : "Date *"}</label>
            <input id="milk_date" type="date" className="input" value={recordDate} onChange={(e) => setRecordDate(e.target.value)} required />
          </div>
          <div>
            <label className="label">{isHi ? "समय *" : "Session *"}</label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setSession("morning")}
                className={`min-h-[44px] rounded-xl border font-bold text-sm ${
                  session === "morning"
                    ? "border-[#176b43] bg-[#176b43] text-white"
                    : "border-[#dce5dc] bg-white"
                }`}
              >
                {isHi ? "🌅 सुबह" : "Morning"}
              </button>
              <button
                type="button"
                onClick={() => setSession("evening")}
                className={`min-h-[44px] rounded-xl border font-bold text-sm ${
                  session === "evening"
                    ? "border-[#176b43] bg-[#176b43] text-white"
                    : "border-[#dce5dc] bg-white"
                }`}
              >
                {isHi ? "🌇 शाम" : "Evening"}
              </button>
            </div>
          </div>
          <div>
            <label className="label" htmlFor="milk_animal">{isHi ? "पशु (या कुल दूध)" : "Animal (or Bulk)"}</label>
            <select id="milk_animal" className="input" value={animalId} onChange={(e) => setAnimalId(e.target.value)}>
              <option value="">{isHi ? "कुल फार्म दूध (Bulk)" : "Bulk Farm Total"}</option>
              {animals.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.animal_code} {a.name ? `- ${a.name}` : ""}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="milk_qty">{isHi ? "मात्रा (लीटर) *" : "Quantity (Litres) *"}</label>
            <input id="milk_qty" type="number" step="0.1" min="0" className="input" value={quantity} onChange={(e) => setQuantity(e.target.value)} placeholder="उदा. 12.5" required />
          </div>
          <div>
            <label className="label" htmlFor="milk_fat">{isHi ? "फैट % (वैकल्पिक)" : "Fat % (optional)"}</label>
            <input id="milk_fat" type="number" step="0.1" min="0" max="15" className="input" value={fat} onChange={(e) => setFat(e.target.value)} placeholder="उदा. 4.5" />
          </div>
          <div>
            <label className="label" htmlFor="milk_snf">{isHi ? "SNF % (वैकल्पिक)" : "SNF % (optional)"}</label>
            <input id="milk_snf" type="number" step="0.1" min="0" max="15" className="input" value={snf} onChange={(e) => setSnf(e.target.value)} placeholder="उदा. 8.5" />
          </div>
        </div>

        <button type="submit" disabled={saving} className="btn btn-primary gap-2">
          {saving && <Loader2 size={16} className="animate-spin" />}
          <span>{isHi ? "दूध रिकॉर्ड सेव करें" : "Save Milk Record"}</span>
        </button>
      </form>

      {/* Recent Records */}
      <section className="card">
        <h2 className="text-lg font-extrabold">{isHi ? "हाल के दूध रिकॉर्ड" : "Recent Milk Records"}</h2>
        {records.length === 0 ? (
          <p className="muted mt-3 text-sm">{isHi ? "अभी कोई दूध रिकॉर्ड नहीं है।" : "No milk records yet."}</p>
        ) : (
          <ul className="mt-3 divide-y divide-[#e6ede6]">
            {records.map((r) => (
              <li key={r.id} className="flex items-center justify-between gap-2 py-3 text-sm">
                <div>
                  <p className="font-bold">
                    {r.session === "morning" ? (isHi ? "🌅 सुबह" : "Morning") : isHi ? "🌇 शाम" : "Evening"} ·{" "}
                    {r.animals ? `${r.animals.animal_code} ${r.animals.name || ""}` : isHi ? "कुल दूध" : "Bulk"}
                  </p>
                  <p className="muted text-xs">
                    {formatDateIN(r.record_date, locale)}
                    {r.fat_percent !== null ? ` · Fat ${r.fat_percent}%` : ""}
                    {r.snf_percent !== null ? ` · SNF ${r.snf_percent}%` : ""}
                  </p>
                </div>
                <span className="text-base font-black text-[#176b43]">
                  {formatLitres(r.quantity_litres)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
