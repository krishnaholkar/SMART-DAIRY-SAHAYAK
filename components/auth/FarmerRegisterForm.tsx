"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { Loader2, CheckCircle2, AlertCircle } from "lucide-react";
import type { Locale } from "@/lib/i18n/messages";

export function FarmerRegisterForm({ locale }: { locale: Locale }) {
  const isHi = locale === "hi";
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [farmName, setFarmName] = useState("");
  const [password, setPassword] = useState("");
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    if (!acceptedTerms) {
      setError(
        isHi
          ? "कृपया नियम और गोपनीयता नीति स्वीकार करें।"
          : "Please accept the Terms and Privacy Policy."
      );
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          full_name: fullName,
          phone,
          email,
          farm_name: farmName,
          password,
          preferred_language: locale,
          accepted_terms: true
        })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || (isHi ? "रजिस्ट्रेशन पूरा नहीं हो सका।" : "Registration failed."));
        return;
      }
      setSuccess(
        data.message ||
          (isHi
            ? "रजिस्ट्रेशन शुरू हो गया है! कृपया अपने ईमेल में भेजा गया सत्यापन लिंक खोलें।"
            : "Registration started! Please check your email and click the verification link.")
      );
    } catch {
      setError(
        isHi
          ? "इंटरनेट या सर्वर से संपर्क नहीं हो सका। कृपया पुनः प्रयास करें।"
          : "Could not reach the server. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }

  if (success) {
    return (
      <div className="mt-6 rounded-2xl border border-[#b9dec8] bg-[#eff7f2] p-5 space-y-4">
        <div className="flex items-start gap-3">
          <CheckCircle2 className="mt-0.5 shrink-0 text-[#176b43]" size={24} />
          <div>
            <h2 className="font-extrabold text-[#115333]">
              {isHi ? "खाता सफलतापूर्वक बन गया!" : "Account created successfully!"}
            </h2>
            <p className="mt-1 text-sm text-[#244434]">
              {isHi
                ? "अब आप अपने ईमेल और पासवर्ड से सीधे लॉगिन कर सकते हैं।"
                : "You can now sign in directly with your email and password."}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-3">
          <Link href="/farmer/login" className="btn flex-1">
            {isHi ? "अभी लॉगिन करें" : "Sign In Now"}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <form className="mt-6 grid gap-4 sm:grid-cols-2" onSubmit={handleSubmit} noValidate>
      {error && (
        <div
          role="alert"
          className="sm:col-span-2 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm font-semibold text-red-800"
        >
          <AlertCircle className="mt-0.5 shrink-0" size={18} />
          <span>{error}</span>
        </div>
      )}

      <label className="text-sm font-bold">
        {isHi ? "पूरा नाम *" : "Full Name *"}
        <input
          name="full_name"
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          required
          minLength={2}
          maxLength={120}
          placeholder={isHi ? "जैसे: रामेश्वर यादव" : "e.g. Rameshwar Yadav"}
          className="input mt-1.5"
          autoComplete="name"
        />
      </label>

      <label className="text-sm font-bold">
        {isHi ? "मोबाइल नंबर *" : "Mobile Number *"}
        <input
          name="phone"
          type="tel"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          required
          placeholder="9876543210"
          className="input mt-1.5"
          autoComplete="tel"
        />
      </label>

      <label className="text-sm font-bold sm:col-span-2">
        {isHi ? "ईमेल पता *" : "Email Address *"}
        <input
          name="email"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
          placeholder="farmer@example.com"
          className="input mt-1.5"
          autoComplete="email"
        />
      </label>

      <label className="text-sm font-bold sm:col-span-2">
        {isHi ? "फार्म का नाम *" : "Farm Name *"}
        <input
          name="farm_name"
          value={farmName}
          onChange={(e) => setFarmName(e.target.value)}
          required
          minLength={2}
          maxLength={120}
          placeholder={isHi ? "जैसे: यादव डेयरी फार्म" : "e.g. Yadav Dairy Farm"}
          className="input mt-1.5"
        />
      </label>

      <label className="text-sm font-bold sm:col-span-2">
        {isHi ? "पासवर्ड *" : "Password *"}
        <input
          name="password"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          minLength={12}
          required
          autoComplete="new-password"
          placeholder={isHi ? "कम से कम 12 अक्षर" : "At least 12 characters"}
          className="input mt-1.5"
        />
        <span className="muted mt-1 block text-xs font-normal">
          {isHi ? "सुरक्षा के लिए कम से कम 12 अक्षरों का मजबूत पासवर्ड रखें।" : "Use at least 12 characters for security."}
        </span>
      </label>

      <label className="sm:col-span-2 flex items-start gap-2.5 text-sm">
        <input
          type="checkbox"
          checked={acceptedTerms}
          onChange={(e) => setAcceptedTerms(e.target.checked)}
          className="mt-1 h-5 w-5 rounded border-gray-300 accent-[#176b43]"
          required
        />
        <span className="muted">
          {isHi ? (
            <>
              मैं{" "}
              <Link href="/terms" className="font-bold text-[#176b43] underline">
                नियम और शर्तें
              </Link>{" "}
              तथा{" "}
              <Link href="/privacy" className="font-bold text-[#176b43] underline">
                गोपनीयता नीति
              </Link>{" "}
              स्वीकार करता/करती हूँ।
            </>
          ) : (
            <>
              I agree to the{" "}
              <Link href="/terms" className="font-bold text-[#176b43] underline">
                Terms & Conditions
              </Link>{" "}
              and{" "}
              <Link href="/privacy" className="font-bold text-[#176b43] underline">
                Privacy Policy
              </Link>
              .
            </>
          )}
        </span>
      </label>

      <button className="btn sm:col-span-2 w-full" type="submit" disabled={loading}>
        {loading && <Loader2 className="animate-spin" size={18} />}
        <span>{isHi ? "मुफ्त रजिस्ट्रेशन करें" : "Create Free Account"}</span>
      </button>
    </form>
  );
}
