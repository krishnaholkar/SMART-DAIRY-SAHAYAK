"use client";

import { useState, type FormEvent } from "react";
import { Loader2, AlertCircle, CheckCircle2 } from "lucide-react";
import type { Locale } from "@/lib/i18n/messages";

export function ForgotPasswordForm({ locale }: { locale: Locale }) {
  const isHi = locale === "hi";
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || (isHi ? "रीसेट लिंक नहीं भेजा जा सका।" : "Could not send reset link."));
        return;
      }
      setSuccess(
        data.message ||
          (isHi
            ? "यदि यह ईमेल पंजीकृत है, तो पासवर्ड रीसेट लिंक भेज दिया गया है।"
            : "If this email is registered, a password reset link has been sent.")
      );
    } catch {
      setError(isHi ? "नेटवर्क समस्या।" : "Network error.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form className="mt-6 space-y-4" onSubmit={handleSubmit}>
      {error && (
        <div role="alert" className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm font-semibold text-red-800">
          <AlertCircle className="mt-0.5 shrink-0" size={18} />
          <span>{error}</span>
        </div>
      )}
      {success && (
        <div className="flex items-start gap-2 rounded-xl border border-[#b9dec8] bg-[#eff7f2] p-3 text-sm font-semibold text-[#115333]">
          <CheckCircle2 className="mt-0.5 shrink-0" size={18} />
          <span>{success}</span>
        </div>
      )}
      <label className="block text-sm font-bold">
        {isHi ? "पंजीकृत ईमेल पता" : "Registered Email Address"}
        <input
          name="email"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
          placeholder="farmer@example.com"
          className="input mt-1.5"
        />
      </label>
      <button className="btn w-full" type="submit" disabled={loading}>
        {loading && <Loader2 className="animate-spin" size={18} />}
        <span>{isHi ? "रीसेट लिंक भेजें" : "Send Reset Link"}</span>
      </button>
    </form>
  );
}
