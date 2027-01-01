"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Loader2, AlertCircle, ShieldCheck } from "lucide-react";
import type { Locale } from "@/lib/i18n/messages";

export function FarmerLoginForm({
  locale,
  notice
}: {
  locale: Locale;
  notice?: string | null;
}) {
  const isHi = locale === "hi";
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || (isHi ? "लॉगिन नहीं हो सका।" : "Could not sign in."));
        return;
      }

      if (data.step === "complete" || data.redirectTo) {
        router.push(data.redirectTo || "/farmer/dashboard");
        router.refresh();
      } else {
        setError(
          isHi
            ? "लॉगिन पूरा नहीं हो सका। कृपया पुनः प्रयास करें।"
            : "Could not complete sign in. Please try again."
        );
      }
    } catch {
      setError(
        isHi
          ? "इंटरनेट या सर्वर से संपर्क नहीं हो सका। कृपया पुनः प्रयास करें।"
          : "Network error. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <form className="mt-6 space-y-4" onSubmit={handleSubmit} noValidate>
      {notice && (
        <div className="rounded-xl border border-[#b9dec8] bg-[#eff7f2] p-3 text-sm font-semibold text-[#115333]">
          {notice}
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm font-semibold text-red-800"
        >
          <AlertCircle className="mt-0.5 shrink-0" size={18} />
          <span>{error}</span>
        </div>
      )}

      <label className="block text-sm font-bold">
        {isHi ? "ईमेल पता" : "Email Address"}
        <input
          name="email"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
          autoComplete="email"
          placeholder="farmer@example.com"
          className="input mt-1.5"
        />
      </label>

      <label className="block text-sm font-bold">
        {isHi ? "पासवर्ड" : "Password"}
        <input
          name="password"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
          autoComplete="current-password"
          className="input mt-1.5"
        />
      </label>

      <button className="btn w-full" type="submit" disabled={loading}>
        {loading && <Loader2 className="animate-spin" size={18} />}
        <span>{isHi ? "लॉगिन करें" : "Sign In"}</span>
      </button>

      <div className="flex items-start gap-2 rounded-xl bg-[#f4f8f4] p-3 text-xs text-[#3f5548]">
        <ShieldCheck className="mt-0.5 shrink-0 text-[#176b43]" size={16} />
        <span>
          {isHi
            ? "सुरक्षित लॉगिन: आपका डेटा केवल आपके फार्म खाते के लिए सुरक्षित है।"
            : "Secure login: Your farm records are strictly isolated and private."}
        </span>
      </div>
    </form>
  );
}
