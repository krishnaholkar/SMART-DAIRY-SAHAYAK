"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { UserPlus, Truck, IndianRupee, Loader2, CheckCircle2, AlertCircle } from "lucide-react";
import { formatINR, formatLitres } from "@/lib/format";
import type { Locale } from "@/lib/i18n/messages";

export interface CustomerSummaryRow {
  id: string;
  name: string;
  phone: string | null;
  milk_price_paise_per_litre: number;
  balance_paise: number;
  total_billed_paise: number;
  total_paid_paise: number;
}

type Tab = "list" | "add_customer" | "delivery" | "payment";

export function CustomersClient({
  initialCustomers,
  today,
  locale
}: {
  initialCustomers: CustomerSummaryRow[];
  today: string;
  locale: Locale;
}) {
  const router = useRouter();
  const isHi = locale === "hi";
  const [tab, setTab] = useState<Tab>("list");
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  // Add Customer state
  const [cName, setCName] = useState("");
  const [cPhone, setCPhone] = useState("");
  const [cPrice, setCPrice] = useState("60");
  const [cOpening, setCOpening] = useState("0");

  // Delivery state
  const [dCustomerId, setDCustomerId] = useState(initialCustomers[0]?.id || "");
  const [dDate, setDDate] = useState(today);
  const [dSession, setDSession] = useState<"morning" | "evening">("morning");
  const [dQty, setDQty] = useState("");
  const [dRate, setDRate] = useState(
    initialCustomers[0] ? String(initialCustomers[0].milk_price_paise_per_litre / 100) : "60"
  );

  // Payment state
  const [pCustomerId, setPCustomerId] = useState(initialCustomers[0]?.id || "");
  const [pDate, setPDate] = useState(today);
  const [pAmount, setPAmount] = useState("");
  const [pType, setPType] = useState<"full" | "partial" | "advance">("partial");
  const [pMode, setPMode] = useState<"cash" | "upi" | "bank" | "other">("cash");

  const totalPendingPaise = initialCustomers.reduce(
    (sum, c) => sum + Math.max(0, c.balance_paise),
    0
  );

  async function handleAddCustomer(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/farmer/customers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: cName,
          phone: cPhone || null,
          milk_price_rupees: cPrice || "0",
          opening_balance_rupees: cOpening || "0"
        })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFeedback({ type: "err", text: data.error || "ग्राहक सेव नहीं हो सका।" });
        return;
      }
      setCName("");
      setCPhone("");
      setTab("list");
      setFeedback({ type: "ok", text: isHi ? "नया ग्राहक जुड़ गया!" : "Customer added!" });
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  async function handleAddDelivery(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/farmer/deliveries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customer_id: dCustomerId,
          delivery_date: dDate,
          session: dSession,
          quantity_litres: Number(dQty),
          rate_rupees_per_litre: dRate
        })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFeedback({ type: "err", text: data.error || "डिलीवरी सेव नहीं हो सकी।" });
        return;
      }
      setDQty("");
      setTab("list");
      setFeedback({
        type: "ok",
        text: isHi
          ? `दूध डिलीवरी दर्ज हो गई (${formatLitres(data.delivery.quantity_litres)} = ${formatINR(data.delivery.total_amount_paise)})।`
          : `Delivery recorded (${formatINR(data.delivery.total_amount_paise)}).`
      });
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  async function handleAddPayment(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/farmer/customer-payments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customer_id: pCustomerId,
          payment_date: pDate,
          amount_rupees: pAmount,
          payment_type: pType,
          payment_mode: pMode,
          idempotency_key: crypto.randomUUID()
        })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFeedback({ type: "err", text: data.error || "भुगतान सेव नहीं हो सका।" });
        return;
      }
      setPAmount("");
      setTab("list");
      setFeedback({ type: "ok", text: isHi ? "भुगतान सफलतापूर्वक दर्ज हो गया!" : "Payment recorded!" });
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black">{isHi ? "ग्राहक और बाकी पैसा" : "Customers & Payments"}</h1>
          <p className="muted text-sm">
            {isHi ? "कुल बाकी पैसा:" : "Total Pending:"}{" "}
            <span className="font-black text-[#176b43]">{formatINR(totalPendingPaise)}</span>
          </p>
        </div>
      </div>

      {/* Action Tabs */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <button type="button" onClick={() => setTab("list")} className={`btn min-h-[44px] text-sm ${tab === "list" ? "btn-primary" : "btn-secondary"}`}>
          {isHi ? "सभी ग्राहक" : "All Customers"}
        </button>
        <button type="button" onClick={() => setTab("add_customer")} className={`btn min-h-[44px] text-sm gap-1.5 ${tab === "add_customer" ? "btn-primary" : "btn-secondary"}`}>
          <UserPlus size={16} /> <span>{isHi ? "नया ग्राहक" : "Add"}</span>
        </button>
        <button type="button" onClick={() => setTab("delivery")} className={`btn min-h-[44px] text-sm gap-1.5 ${tab === "delivery" ? "btn-primary" : "btn-secondary"}`}>
          <Truck size={16} /> <span>{isHi ? "दूध दिया" : "Delivery"}</span>
        </button>
        <button type="button" onClick={() => setTab("payment")} className={`btn min-h-[44px] text-sm gap-1.5 ${tab === "payment" ? "btn-primary" : "btn-secondary"}`}>
          <IndianRupee size={16} /> <span>{isHi ? "पैसा मिला" : "Payment"}</span>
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

      {tab === "add_customer" && (
        <form onSubmit={handleAddCustomer} className="card space-y-4">
          <h2 className="text-lg font-extrabold">{isHi ? "नया ग्राहक जोड़ें" : "Add New Customer"}</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="c_name">{isHi ? "ग्राहक का नाम *" : "Customer Name *"}</label>
              <input id="c_name" className="input" value={cName} onChange={(e) => setCName(e.target.value)} required placeholder="उदा. राम शर्मा" />
            </div>
            <div>
              <label className="label" htmlFor="c_phone">{isHi ? "मोबाइल नंबर" : "Mobile Number"}</label>
              <input id="c_phone" className="input" value={cPhone} onChange={(e) => setCPhone(e.target.value)} placeholder="9876543210" />
            </div>
            <div>
              <label className="label" htmlFor="c_price">{isHi ? "दूध भाव (₹/लीटर)" : "Milk Price (₹/L)"}</label>
              <input id="c_price" type="number" step="0.5" min="0" className="input" value={cPrice} onChange={(e) => setCPrice(e.target.value)} />
            </div>
            <div>
              <label className="label" htmlFor="c_open">{isHi ? "पिछला बाकी पैसा (₹)" : "Opening Balance (₹)"}</label>
              <input id="c_open" type="number" step="0.01" className="input" value={cOpening} onChange={(e) => setCOpening(e.target.value)} />
            </div>
          </div>
          <button type="submit" disabled={saving} className="btn btn-primary gap-2">
            {saving && <Loader2 size={16} className="animate-spin" />}
            <span>{isHi ? "ग्राहक सेव करें" : "Save Customer"}</span>
          </button>
        </form>
      )}

      {tab === "delivery" && (
        <form onSubmit={handleAddDelivery} className="card space-y-4">
          <h2 className="text-lg font-extrabold">{isHi ? "दूध डिलीवरी दर्ज करें" : "Record Milk Delivery"}</h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label className="label" htmlFor="d_cust">{isHi ? "ग्राहक *" : "Customer *"}</label>
              <select
                id="d_cust"
                className="input"
                value={dCustomerId}
                onChange={(e) => {
                  const id = e.target.value;
                  setDCustomerId(id);
                  const found = initialCustomers.find((c) => c.id === id);
                  if (found) setDRate(String(found.milk_price_paise_per_litre / 100));
                }}
                required
              >
                <option value="">{isHi ? "चुनें..." : "Select..."}</option>
                {initialCustomers.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="d_date">{isHi ? "तारीख *" : "Date *"}</label>
              <input id="d_date" type="date" className="input" value={dDate} onChange={(e) => setDDate(e.target.value)} required />
            </div>
            <div>
              <label className="label" htmlFor="d_sess">{isHi ? "समय *" : "Session *"}</label>
              <select id="d_sess" className="input" value={dSession} onChange={(e) => setDSession(e.target.value as "morning" | "evening")}>
                <option value="morning">{isHi ? "सुबह" : "Morning"}</option>
                <option value="evening">{isHi ? "शाम" : "Evening"}</option>
              </select>
            </div>
            <div>
              <label className="label" htmlFor="d_qty">{isHi ? "दूध मात्रा (लीटर) *" : "Litres *"}</label>
              <input id="d_qty" type="number" step="0.25" min="0.1" className="input" value={dQty} onChange={(e) => setDQty(e.target.value)} required placeholder="उदा. 2" />
            </div>
            <div>
              <label className="label" htmlFor="d_rate">{isHi ? "भाव (₹/लीटर) *" : "Rate (₹/L) *"}</label>
              <input id="d_rate" type="number" step="0.5" min="1" className="input" value={dRate} onChange={(e) => setDRate(e.target.value)} required />
            </div>
          </div>
          <button type="submit" disabled={saving || initialCustomers.length === 0} className="btn btn-primary gap-2">
            {saving && <Loader2 size={16} className="animate-spin" />}
            <span>{isHi ? "डिलीवरी सेव करें" : "Save Delivery"}</span>
          </button>
        </form>
      )}

      {tab === "payment" && (
        <form onSubmit={handleAddPayment} className="card space-y-4">
          <h2 className="text-lg font-extrabold">{isHi ? "ग्राहक से पैसा मिला" : "Record Customer Payment"}</h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label className="label" htmlFor="p_cust">{isHi ? "ग्राहक *" : "Customer *"}</label>
              <select id="p_cust" className="input" value={pCustomerId} onChange={(e) => setPCustomerId(e.target.value)} required>
                <option value="">{isHi ? "चुनें..." : "Select..."}</option>
                {initialCustomers.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="p_date">{isHi ? "तारीख *" : "Date *"}</label>
              <input id="p_date" type="date" className="input" value={pDate} onChange={(e) => setPDate(e.target.value)} required />
            </div>
            <div>
              <label className="label" htmlFor="p_amt">{isHi ? "रकम (₹) *" : "Amount (₹) *"}</label>
              <input id="p_amt" type="number" step="0.01" min="1" className="input" value={pAmount} onChange={(e) => setPAmount(e.target.value)} required placeholder="उदा. 500" />
            </div>
            <div>
              <label className="label" htmlFor="p_type">{isHi ? "प्रकार" : "Type"}</label>
              <select id="p_type" className="input" value={pType} onChange={(e) => setPType(e.target.value as "full" | "partial" | "advance")}>
                <option value="partial">{isHi ? "आंशिक (Partial)" : "Partial"}</option>
                <option value="full">{isHi ? "पूरा (Full)" : "Full"}</option>
                <option value="advance">{isHi ? "एडवांस (Advance)" : "Advance"}</option>
              </select>
            </div>
            <div>
              <label className="label" htmlFor="p_mode">{isHi ? "कैसे मिला" : "Mode"}</label>
              <select id="p_mode" className="input" value={pMode} onChange={(e) => setPMode(e.target.value as "cash" | "upi" | "bank" | "other")}>
                <option value="cash">{isHi ? "नकद (Cash)" : "Cash"}</option>
                <option value="upi">UPI</option>
                <option value="bank">{isHi ? "बैंक (Bank)" : "Bank"}</option>
                <option value="other">{isHi ? "अन्य" : "Other"}</option>
              </select>
            </div>
          </div>
          <button type="submit" disabled={saving || initialCustomers.length === 0} className="btn btn-primary gap-2">
            {saving && <Loader2 size={16} className="animate-spin" />}
            <span>{isHi ? "भुगतान सेव करें" : "Save Payment"}</span>
          </button>
        </form>
      )}

      {tab === "list" && (
        <section className="card">
          {initialCustomers.length === 0 ? (
            <p className="muted py-6 text-center text-sm">
              {isHi ? "अभी कोई ग्राहक नहीं जोड़ा गया है। ऊपर 'नया ग्राहक' दबाएं।" : "No customers yet. Tap 'Add' above."}
            </p>
          ) : (
            <ul className="divide-y divide-[#e6ede6]">
              {initialCustomers.map((c) => (
                <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 py-3.5 text-sm">
                  <div>
                    <p className="font-extrabold text-base">{c.name}</p>
                    <p className="muted text-xs">
                      {c.phone || "—"} · {formatINR(c.milk_price_paise_per_litre)}/L
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="muted text-[11px] font-semibold">
                      {c.balance_paise > 0
                        ? isHi ? "बाकी पैसा" : "Pending"
                        : c.balance_paise < 0
                        ? isHi ? "एडवांस" : "Advance"
                        : isHi ? "बराबर" : "Settled"}
                    </p>
                    <p
                      className={`text-base font-black ${
                        c.balance_paise > 0
                          ? "text-amber-700"
                          : c.balance_paise < 0
                          ? "text-[#176b43]"
                          : "text-[#17231d]"
                      }`}
                    >
                      {formatINR(Math.abs(c.balance_paise))}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}
