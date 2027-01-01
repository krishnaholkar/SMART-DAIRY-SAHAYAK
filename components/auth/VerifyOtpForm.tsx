"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Loader2, AlertCircle, CheckCircle2, RefreshCw } from "lucide-react";
import type { Locale } from "@/lib/i18n/messages";

export function VerifyOtpForm({
  locale,
  maskedEmail,
  initialCooldown
}: {
  locale: Locale;
  maskedEmail: string;
  initialCooldown: number;
}) {
  const isHi = locale === "hi";
  const router = useRouter();
  const [otp, setOtp] = useState("");
  const [cooldown, setCooldown] = useState(initialCooldown);
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setInterval(() => {
      setCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldown]);

  async function handleVerify(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setInfo(null);

    if (!/^\d{6}$/.test(otp.trim())) {
      setError(isHi ? "कृपया सही 6 अंकों का OTP दर्ज करें।" : "Please enter a valid 6-digit OTP.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/auth/verify-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ otp: otp.trim() })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || (isHi ? "OTP सत्यापित नहीं हो सका।" : "OTP verification failed."));
        return;
      }
      router.push(data.redirectTo || "/farmer/dashboard");
      router.refresh();
    } catch {
      setError(isHi ? "नेटवर्क समस्या। कृपया पुनः प्रयास करें।" : "Network error. Please retry.");
    } finally {
      setLoading(false);
    }
  }

  async function handleResend() {
    if (cooldown > 0 || resending) return;
    setError(null);
    setInfo(null);
    setResending(true);
    try {
      const res = await fetch("/api/auth/resend-otp", { method: "POST" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (data.retryAfterSeconds) setCooldown(Number(data.retryAfterSeconds));
        setError(data.error || (isHi ? "नया OTP नहीं भेजा जा सका।" : "Failed to resend OTP."));
        return;
      }
      setInfo(data.message || (isHi ? "नया OTP भेज दिया गया है।" : "A new OTP has been sent."));
      setCooldown(Number(data.resendAfterSeconds || 60));
    } catch {
      setError(isHi ? "नेटवर्क समस्या।" : "Network error.");
    } finally {
      setResending(false);
    }
  }

  return (
    <div className="mt-6 space-y-4">
      <p className="text-sm muted">
        {isHi ? (
          <>
            हमने <strong>{maskedEmail || "आपके ईमेल"}</strong> पर 6-अंकों का एक बार उपयोग होने वाला OTP भेजा है। यह 5 मिनट में समाप्त हो जाएगा।
          </>
        ) : (
          <>
            We sent a single-use 6-digit OTP to <strong>{maskedEmail || "your email"}</strong>. It expires in 5 minutes.
          </>
        )}
      </p>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm font-semibold text-red-800"
        >
          <AlertCircle className="mt-0.5 shrink-0" size={18} />
          <span>{error}</span>
        </div>
      )}

      {info && (
        <div className="flex items-start gap-2 rounded-xl border border-[#b9dec8] bg-[#eff7f2] p-3 text-sm font-semibold text-[#115333]">
          <CheckCircle2 className="mt-0.5 shrink-0" size={18} />
          <span>{info}</span>
        </div>
      )}

      <form onSubmit={handleVerify} className="space-y-4">
        <label className="block text-sm font-bold">
          {isHi ? "6-अंकों का OTP कोड" : "6-Digit OTP Code"}
          <input
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            value={otp}
            onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
            placeholder="000000"
            className="input mt-1.5 text-center text-2xl font-black tracking-[0.45em]"
            required
          />
        </label>

        <button type="submit" className="btn w-full" disabled={loading}>
          {loading && <Loader2 className="animate-spin" size={18} />}
          <span>{isHi ? "सत्यापित करें और डैशबोर्ड खोलें" : "Verify & Open Dashboard"}</span>
        </button>
      </form>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 text-sm">
        <button
          type="button"
          onClick={handleResend}
          disabled={cooldown > 0 || resending}
          className="inline-flex items-center gap-1.5 font-bold text-[#176b43] disabled:text-gray-400"
        >
          <RefreshCw size={15} className={resending ? "animate-spin" : ""} />
          <span>
            {cooldown > 0
              ? isHi
                ? `नया OTP (${cooldown}s)`
                : `Resend OTP (${cooldown}s)`
              : isHi
                ? "नया OTP भेजें"
                : "Resend OTP"}
          </span>
        </button>

        <Link href="/farmer/login" className="font-semibold text-[#315140] underline">
          {isHi ? "दोबारा लॉगिन शुरू करें" : "Start login again"}
        </Link>
      </div>
    </div>
  );
}
