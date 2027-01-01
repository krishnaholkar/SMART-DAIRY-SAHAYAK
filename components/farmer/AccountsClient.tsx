"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Plus, Loader2, CheckCircle2, AlertCircle } from "lucide-react";
import { formatDateIN, formatINR } from "@/lib/format";
import { INCOME_CATEGORIES, EXPENSE_CATEGORIES } from "@/lib/validation/dairy";
import type { Locale } from "@/lib/i18n/messages";

export interface TxRow {
  id: string;
  type: "income" | "expense";
  entry_date: string;
  category: string;
  amount_paise: number;
  payment_mode: string;
  description: string | null;
}

const CAT_LABELS: Record<string, { hi: string; en: string }> = {
  milk_sale: { hi: "दूध बिक्री", en: "Milk Sale" },
  animal_sale: { hi: "पशु बिक्री", en: "Animal Sale" },
  calf_sale: { hi: "बछिया बिक्री", en: "Calf Sale" },
  dung_sale: { hi: "गोबर बिक्री", en: "Dung Sale" },
  manure_sale: { hi: "खाद बिक्री", en: "Manure Sale" },
  green_fodder: { hi: "हरा चारा", en: "Green Fodder" },
  dry_fodder: { hi: "सूखा चारा", en: "Dry Fodder" },
  animal_feed: { hi: "पशु दाना / खली", en: "Animal Feed" },
  medicines: { hi: "दवाइयाँ", en: "Medicines" },
  veterinary: { hi: "डॉक्टर / पशु चिकित्सा", en: "Veterinary" },
  labour: { hi: "मज़दूरी / स्टाफ", en: "Labour" },
  electricity: { hi: "बिजली बिल", en: "Electricity" },
  water: { hi: "पानी", en: "Water" },
  transportation: { hi: "किराया / वाहन", en: "Transport" },
  animal_purchase: { hi: "पशु खरीद", en: "Animal Purchase" },
  equipment_maintenance: { hi: "मशीन / मरम्मत", en: "Maintenance" },
  owner_withdrawal: { hi: "निजी खर्च (Withdrawal)", en: "Owner Withdrawal" },
  other: { hi: "अन्य", en: "Other" }
};

export function AccountsClient({
  initialTransactions,
  today,
  locale
}: {
  initialTransactions: TxRow[];
  today: string;
  locale: Locale;
}) {
  const router = useRouter();
  const isHi = locale === "hi";
  const [txs, setTxs] = useState<TxRow[]>(initialTransactions);
  const [type, setType] = useState<"income" | "expense">("income");
  const [entryDate, setEntryDate] = useState(today);
  const [category, setCategory] = useState<string>("milk_sale");
  const [amount, setAmount] = useState("");
  const [mode, setMode] = useState<"cash" | "upi" | "bank" | "credit" | "other">("cash");
  const [description, setDescription] = useState("");
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const totalIncomePaise = txs
    .filter((t) => t.type === "income")
    .reduce((sum, t) => sum + Number(t.amount_paise || 0), 0);
  const totalExpensePaise = txs
    .filter((t) => t.type === "expense")
    .reduce((sum, t) => sum + Number(t.amount_paise || 0), 0);
  const profitPaise = totalIncomePaise - totalExpensePaise;

  function switchType(next: "income" | "expense") {
    setType(next);
    setCategory(next === "income" ? "milk_sale" : "green_fodder");
  }

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/farmer/transactions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type,
          entry_date: entryDate,
          category,
          amount_rupees: amount,
          payment_mode: mode,
          description: description || null,
          idempotency_key: crypto.randomUUID()
        })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFeedback({ type: "err", text: data.error || "एंट्री सेव नहीं हो सकी।" });
        return;
      }
      setTxs((prev) => [data.entry as TxRow, ...prev]);
      setAmount("");
      setDescription("");
      setFeedback({
        type: "ok",
        text: isHi
          ? type === "income" ? "आमदनी दर्ज हो गई!" : "खर्च दर्ज हो गया!"
          : "Entry saved!"
      });
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  const categories = type === "income" ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-black">{isHi ? "आमदनी और खर्च (हिसाब)" : "Income & Expenses"}</h1>
        <p className="muted text-sm">
          {isHi ? "हर रुपये का सही डिजिटल हिसाब — लेज़र में सुरक्षित।" : "Exact paise accounting with immutable ledger records."}
        </p>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-3 gap-3">
        <div className="card p-3 sm:p-4 text-center">
          <p className="muted text-xs font-semibold">{isHi ? "💰 कुल आमदनी" : "💰 Income"}</p>
          <p className="mt-1 text-lg sm:text-xl font-black text-[#176b43]">{formatINR(totalIncomePaise)}</p>
        </div>
        <div className="card p-3 sm:p-4 text-center">
          <p className="muted text-xs font-semibold">{isHi ? "🧾 कुल खर्च" : "🧾 Expense"}</p>
          <p className="mt-1 text-lg sm:text-xl font-black text-red-700">{formatINR(totalExpensePaise)}</p>
        </div>
        <div className="card p-3 sm:p-4 text-center bg-[#eff7f2]">
          <p className="muted text-xs font-semibold">{isHi ? "📈 मुनाफा" : "📈 Profit"}</p>
          <p className={`mt-1 text-lg sm:text-xl font-black ${profitPaise >= 0 ? "text-[#115333]" : "text-red-700"}`}>
            {formatINR(profitPaise)}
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
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => switchType("income")}
            className={`min-h-[46px] rounded-xl border font-extrabold text-sm ${
              type === "income"
                ? "border-[#176b43] bg-[#176b43] text-white"
                : "border-[#dce5dc] bg-white"
            }`}
          >
            {isHi ? "➕ आमदनी (Income)" : "➕ Income"}
          </button>
          <button
            type="button"
            onClick={() => switchType("expense")}
            className={`min-h-[46px] rounded-xl border font-extrabold text-sm ${
              type === "expense"
                ? "border-red-700 bg-red-700 text-white"
                : "border-[#dce5dc] bg-white"
            }`}
          >
            {isHi ? "➖ खर्च (Expense)" : "➖ Expense"}
          </button>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label className="label" htmlFor="tx_date">{isHi ? "तारीख *" : "Date *"}</label>
            <input id="tx_date" type="date" className="input" value={entryDate} onChange={(e) => setEntryDate(e.target.value)} required />
          </div>
          <div>
            <label className="label" htmlFor="tx_cat">{isHi ? "श्रेणी *" : "Category *"}</label>
            <select id="tx_cat" className="input" value={category} onChange={(e) => setCategory(e.target.value)}>
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {isHi ? CAT_LABELS[cat]?.hi || cat : CAT_LABELS[cat]?.en || cat}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="tx_amt">{isHi ? "रकम (₹) *" : "Amount (₹) *"}</label>
            <input id="tx_amt" type="number" step="0.01" min="0.01" className="input" value={amount} onChange={(e) => setAmount(e.target.value)} required placeholder="उदा. 1200" />
          </div>
          <div>
            <label className="label" htmlFor="tx_mode">{isHi ? "भुगतान तरीका" : "Payment Mode"}</label>
            <select id="tx_mode" className="input" value={mode} onChange={(e) => setMode(e.target.value as typeof mode)}>
              <option value="cash">{isHi ? "नकद (Cash)" : "Cash"}</option>
              <option value="upi">UPI</option>
              <option value="bank">{isHi ? "बैंक (Bank)" : "Bank"}</option>
              <option value="credit">{isHi ? "उधार (Credit)" : "Credit"}</option>
              <option value="other">{isHi ? "अन्य" : "Other"}</option>
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="label" htmlFor="tx_desc">{isHi ? "विवरण (वैकल्पिक)" : "Description (optional)"}</label>
            <input id="tx_desc" className="input" value={description} onChange={(e) => setDescription(e.target.value)} placeholder={isHi ? "उदा. 2 बोरी खली खरीदी" : "e.g. Bought 2 bags feed"} />
          </div>
        </div>

        <button type="submit" disabled={saving} className="btn btn-primary gap-2">
          {saving ? <Loader2 size={16} className="animate-spin" /> : <Plus size={16} />}
          <span>{isHi ? "एंट्री सेव करें" : "Save Entry"}</span>
        </button>
      </form>

      {/* Transactions List */}
      <section className="card">
        <h2 className="text-lg font-extrabold">{isHi ? "हाल के लेन-देन" : "Recent Transactions"}</h2>
        {txs.length === 0 ? (
          <p className="muted mt-3 text-sm">{isHi ? "अभी कोई लेन-देन नहीं है।" : "No transactions yet."}</p>
        ) : (
          <ul className="mt-3 divide-y divide-[#e6ede6]">
            {txs.map((t) => {
              const label = CAT_LABELS[t.category];
              return (
                <li key={t.id} className="flex items-center justify-between gap-2 py-3 text-sm">
                  <div>
                    <p className="font-bold">{isHi ? label?.hi || t.category : label?.en || t.category}</p>
                    <p className="muted text-xs">
                      {formatDateIN(t.entry_date, locale)} · {t.payment_mode.toUpperCase()}
                      {t.description ? ` · ${t.description}` : ""}
                    </p>
                  </div>
                  <span
                    className={`font-black text-base ${
                      t.type === "income" ? "text-[#176b43]" : "text-red-700"
                    }`}
                  >
                    {t.type === "income" ? "+" : "-"}
                    {formatINR(t.amount_paise)}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
