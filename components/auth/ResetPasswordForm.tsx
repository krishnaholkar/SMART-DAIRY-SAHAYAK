"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { Loader2, AlertCircle, CheckCircle2 } from "lucide-react";
import type { Locale } from "@/lib/i18n/messages";

export function ResetPasswordForm({ locale }: { locale: Locale }) {
  const isHi = locale === "hi";
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password, confirm_password: confirmPassword })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || (isHi ? "पासवर्ड अपडेट नहीं हो सका।" : "Could not update password."));
        return;
      }
      setSuccess(
        data.message ||
          (isHi ? "आपका नया पासवर्ड सफलतापूर्वक सेव हो गया है।" : "Your password has been updated.")
      );
    } catch {
      setError(isHi ? "नेटवर्क समस्या।" : "Network error.");
    } finally {
      setLoading(false);
    }
  }

  if (success) {
    return (
      <div className="mt-6 space-y-4 rounded-xl border border-[#b9dec8] bg-[#eff7f2] p-4">
        <div className="flex items-start gap-2 text-sm font-semibold text-[#115333]">
          <CheckCircle2 className="mt-0.5 shrink-0" size={20} />
          <span>{success}</span>
        </div>
        <Link href="/farmer/login" className="btn w-full">
          {isHi ? "अब लॉगिन करें" : "Go to Login"}
        </Link>
      </div>
    );
  }

  return (
    <form className="mt-6 space-y-4" onSubmit={handleSubmit}>
      {error && (
        <div role="alert" className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm font-semibold text-red-800">
          <AlertCircle className="mt-0.5 shrink-0" size={18} />
          <span>{error}</span>
        </div>
      )}
      <label className="block text-sm font-bold">
        {isHi ? "नया पासवर्ड (कम से कम 12 अक्षर)" : "New Password (min 12 characters)"}
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          minLength={12}
          required
          autoComplete="new-password"
          className="input mt-1.5"
        />
      </label>
      <label className="block text-sm font-bold">
        {isHi ? "नया पासवर्ड दोबारा दर्ज करें" : "Confirm New Password"}
        <input
          type="password"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          minLength={12}
          required
          autoComplete="new-password"
          className="input mt-1.5"
        />
      </label>
      <button className="btn w-full" type="submit" disabled={loading}>
        {loading && <Loader2 className="animate-spin" size={18} />}
        <span>{isHi ? "पासवर्ड बदलें" : "Update Password"}</span>
      </button>
    </form>
  );
}
