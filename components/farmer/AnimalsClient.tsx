"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Plus, Loader2, CheckCircle2, AlertCircle, Archive } from "lucide-react";
import { formatINR } from "@/lib/format";
import { AnimalAvatar } from "@/components/farmer/AnimalAvatar";
import type { Locale } from "@/lib/i18n/messages";

export interface AnimalRow {
  id: string;
  animal_code: string;
  name: string | null;
  animal_type: "cow" | "buffalo" | "calf" | "other";
  breed: string | null;
  milk_capacity_litres: number | null;
  purchase_price_paise: number | null;
  pregnancy_status: "unknown" | "open" | "bred" | "pregnant" | "dry";
  status: "active" | "sold" | "deceased" | "archived";
  notes: string | null;
}

const TYPE_LABELS = {
  cow: { hi: "गाय", en: "Cow", emoji: "🐄" },
  buffalo: { hi: "भैंस", en: "Buffalo", emoji: "🐃" },
  calf: { hi: "बछिया/बछड़ा", en: "Calf", emoji: "🐮" },
  other: { hi: "अन्य", en: "Other", emoji: "🐾" }
};

const PREGNANCY_LABELS = {
  unknown: { hi: "अज्ञात", en: "Unknown" },
  open: { hi: "खाली", en: "Open" },
  bred: { hi: "क्रॉसिंग हुई", en: "Bred" },
  pregnant: { hi: "गर्भवती", en: "Pregnant" },
  dry: { hi: "ड्राई", en: "Dry" }
};

const STATUS_LABELS = {
  active: { hi: "सक्रिय", en: "Active" },
  sold: { hi: "बिक गया", en: "Sold" },
  deceased: { hi: "मृत", en: "Deceased" },
  archived: { hi: "आर्काइव", en: "Archived" }
};

export function AnimalsClient({
  initialAnimals,
  locale
}: {
  initialAnimals: AnimalRow[];
  locale: Locale;
}) {
  const router = useRouter();
  const isHi = locale === "hi";
  const [animals, setAnimals] = useState<AnimalRow[]>(initialAnimals);
  const [filter, setFilter] = useState<string>("all");
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const [animalCode, setAnimalCode] = useState("");
  const [name, setName] = useState("");
  const [animalType, setAnimalType] = useState<AnimalRow["animal_type"]>("cow");
  const [breed, setBreed] = useState("");
  const [milkCapacity, setMilkCapacity] = useState("");
  const [purchasePrice, setPurchasePrice] = useState("");
  const [pregnancyStatus, setPregnancyStatus] = useState<AnimalRow["pregnancy_status"]>("unknown");
  const [notes, setNotes] = useState("");

  async function handleAdd(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/farmer/animals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          animal_code: animalCode,
          name: name || null,
          animal_type: animalType,
          breed: breed || null,
          milk_capacity_litres: milkCapacity ? Number(milkCapacity) : null,
          purchase_price_rupees: purchasePrice || null,
          pregnancy_status: pregnancyStatus,
          notes: notes || null
        })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFeedback({ type: "err", text: data.error || "पशु सेव नहीं हो सका।" });
        return;
      }
      setAnimals((prev) => [data.animal as AnimalRow, ...prev]);
      setAnimalCode("");
      setName("");
      setBreed("");
      setMilkCapacity("");
      setPurchasePrice("");
      setNotes("");
      setShowForm(false);
      setFeedback({
        type: "ok",
        text: isHi ? "नया पशु सफलतापूर्वक जुड़ गया!" : "Animal added successfully!"
      });
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  async function markStatus(id: string, nextStatus: "sold" | "archived" | "active") {
    setFeedback(null);
    const res = await fetch(`/api/farmer/animals/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: nextStatus })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setFeedback({ type: "err", text: data.error || "अपडेट नहीं हो सका।" });
      return;
    }
    setAnimals((prev) => prev.map((a) => (a.id === id ? (data.animal as AnimalRow) : a)));
    setFeedback({
      type: "ok",
      text: isHi ? "पशु की स्थिति अपडेट हो गई (इतिहास सुरक्षित है)।" : "Status updated (history preserved)."
    });
    router.refresh();
  }

  const filtered = animals.filter((a) => {
    if (filter === "all") return true;
    if (filter === "active") return a.status === "active";
    return a.animal_type === filter;
  });

  const activeCount = animals.filter((a) => a.status === "active").length;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black">{isHi ? "मेरे पशु" : "My Animals"}</h1>
          <p className="muted text-sm">
            {isHi ? `कुल सक्रिय पशु: ${activeCount}` : `Active animals: ${activeCount}`}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowForm((v) => !v)}
          className="btn btn-primary gap-2"
        >
          <Plus size={18} />
          <span>{isHi ? "नया पशु जोड़ें" : "Add Animal"}</span>
        </button>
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

      {showForm && (
        <form onSubmit={handleAdd} className="card space-y-4 border-[#c8e0d1]">
          <h2 className="text-lg font-extrabold">{isHi ? "पशु की जानकारी भरें" : "Animal Details"}</h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label className="label" htmlFor="animal_code">{isHi ? "पशु ID / टैग नंबर *" : "Animal ID / Tag *"}</label>
              <input id="animal_code" className="input" value={animalCode} onChange={(e) => setAnimalCode(e.target.value)} placeholder="उदा. G-01" required />
            </div>
            <div>
              <label className="label" htmlFor="animal_name">{isHi ? "नाम (वैकल्पिक)" : "Name (optional)"}</label>
              <input id="animal_name" className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="उदा. गौरी" />
            </div>
            <div>
              <label className="label" htmlFor="animal_type">{isHi ? "पशु का प्रकार *" : "Animal Type *"}</label>
              <select id="animal_type" className="input" value={animalType} onChange={(e) => setAnimalType(e.target.value as AnimalRow["animal_type"])}>
                <option value="cow">{isHi ? "गाय (Cow)" : "Cow"}</option>
                <option value="buffalo">{isHi ? "भैंस (Buffalo)" : "Buffalo"}</option>
                <option value="calf">{isHi ? "बछिया/बछड़ा (Calf)" : "Calf"}</option>
                <option value="other">{isHi ? "अन्य (Other)" : "Other"}</option>
              </select>
            </div>
            <div>
              <label className="label" htmlFor="breed">{isHi ? "नस्ल" : "Breed"}</label>
              <input id="breed" className="input" value={breed} onChange={(e) => setBreed(e.target.value)} placeholder="उदा. गिर / मुर्रा" />
            </div>
            <div>
              <label className="label" htmlFor="milk_capacity">{isHi ? "दूध क्षमता (लीटर/दिन)" : "Milk Capacity (L/day)"}</label>
              <input id="milk_capacity" type="number" step="0.5" min="0" className="input" value={milkCapacity} onChange={(e) => setMilkCapacity(e.target.value)} placeholder="उदा. 12" />
            </div>
            <div>
              <label className="label" htmlFor="purchase_price">{isHi ? "खरीद मूल्य (₹)" : "Purchase Price (₹)"}</label>
              <input id="purchase_price" type="number" step="0.01" min="0" className="input" value={purchasePrice} onChange={(e) => setPurchasePrice(e.target.value)} placeholder="उदा. 65000" />
            </div>
            <div>
              <label className="label" htmlFor="pregnancy_status">{isHi ? "गर्भ स्थिति" : "Pregnancy Status"}</label>
              <select id="pregnancy_status" className="input" value={pregnancyStatus} onChange={(e) => setPregnancyStatus(e.target.value as AnimalRow["pregnancy_status"])}>
                {Object.entries(PREGNANCY_LABELS).map(([k, lbl]) => (
                  <option key={k} value={k}>{isHi ? lbl.hi : lbl.en}</option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="label" htmlFor="animal_notes">{isHi ? "नोट्स" : "Notes"}</label>
              <input id="animal_notes" className="input" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder={isHi ? "कोई खास बात..." : "Any notes..."} />
            </div>
          </div>
          <div className="flex flex-wrap gap-3">
            <button type="submit" disabled={saving} className="btn btn-primary gap-2">
              {saving && <Loader2 size={16} className="animate-spin" />}
              <span>{isHi ? "सेव करें" : "Save Animal"}</span>
            </button>
            <button type="button" onClick={() => setShowForm(false)} className="btn btn-secondary">
              {isHi ? "रद्द करें" : "Cancel"}
            </button>
          </div>
        </form>
      )}

      {/* Quick Filter Chips */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: "all", hi: "सभी", en: "All" },
          { id: "active", hi: "सक्रिय", en: "Active" },
          { id: "cow", hi: "🐄 गाय", en: "🐄 Cow" },
          { id: "buffalo", hi: "🐃 भैंस", en: "🐃 Buffalo" },
          { id: "calf", hi: "🐮 बछिया", en: "🐮 Calf" }
        ].map((chip) => (
          <button
            key={chip.id}
            type="button"
            onClick={() => setFilter(chip.id)}
            className={`rounded-full px-4 py-1.5 text-sm font-bold border transition ${
              filter === chip.id
                ? "border-[#176b43] bg-[#176b43] text-white"
                : "border-[#dce5dc] bg-white text-[#17231d]"
            }`}
          >
            {isHi ? chip.hi : chip.en}
          </button>
        ))}
      </div>

      {/* Animal Cards */}
      {filtered.length === 0 ? (
        <div className="card text-center py-10 space-y-2">
          <p className="text-3xl">🐄</p>
          <p className="font-bold">{isHi ? "अभी कोई पशु नहीं जोड़ा गया है।" : "No animals added yet."}</p>
          <p className="muted text-sm">{isHi ? "ऊपर 'नया पशु जोड़ें' बटन दबाकर शुरू करें।" : "Tap 'Add Animal' above to get started."}</p>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((a) => {
            const typeMeta = TYPE_LABELS[a.animal_type] || TYPE_LABELS.other;
            const statusMeta = STATUS_LABELS[a.status] || STATUS_LABELS.active;
            const pregMeta = PREGNANCY_LABELS[a.pregnancy_status] || PREGNANCY_LABELS.unknown;
            return (
              <article key={a.id} className="card space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <AnimalAvatar type={a.animal_type} size="md" />
                    <div>
                      <p className="text-xs font-bold text-[#176b43]">{a.animal_code}</p>
                      <h3 className="text-lg font-black">
                        {a.name || (isHi ? typeMeta.hi : typeMeta.en)}
                      </h3>
                      <p className="muted text-xs">{a.breed || (isHi ? typeMeta.hi : typeMeta.en)}</p>
                    </div>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                      a.status === "active"
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-slate-100 text-slate-700"
                    }`}
                  >
                    {isHi ? statusMeta.hi : statusMeta.en}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="rounded-lg bg-[#f6f9f6] p-2">
                    <p className="muted">{isHi ? "दूध क्षमता" : "Capacity"}</p>
                    <p className="font-bold">{a.milk_capacity_litres ?? "—"} L</p>
                  </div>
                  <div className="rounded-lg bg-[#f6f9f6] p-2">
                    <p className="muted">{isHi ? "गर्भ स्थिति" : "Pregnancy"}</p>
                    <p className="font-bold">{isHi ? pregMeta.hi : pregMeta.en}</p>
                  </div>
                </div>

                {a.purchase_price_paise !== null && (
                  <p className="text-xs muted">
                    {isHi ? "खरीद मूल्य:" : "Purchased:"}{" "}
                    <span className="font-bold text-[#17231d]">{formatINR(a.purchase_price_paise)}</span>
                  </p>
                )}

                {a.status === "active" ? (
                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => markStatus(a.id, "sold")}
                      className="btn btn-secondary min-h-[36px] px-3 text-xs"
                    >
                      {isHi ? "बिक गया मार्क करें" : "Mark Sold"}
                    </button>
                    <button
                      type="button"
                      onClick={() => markStatus(a.id, "archived")}
                      className="btn btn-secondary min-h-[36px] px-3 text-xs gap-1"
                    >
                      <Archive size={13} />
                      <span>{isHi ? "आर्काइव" : "Archive"}</span>
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => markStatus(a.id, "active")}
                    className="btn btn-secondary min-h-[36px] px-3 text-xs"
                  >
                    {isHi ? "फिर सक्रिय करें" : "Restore Active"}
                  </button>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
