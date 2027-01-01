"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ShieldAlert, Loader2, AlertCircle, KeyRound } from "lucide-react";

type Step = "credentials" | "mfa_verify" | "mfa_enroll";

export function AdminLoginFlow({
  initialStep = "credentials",
  initialFactorId = null
}: {
  initialStep?: Step;
  initialFactorId?: string | null;
}) {
  const router = useRouter();
  const [step, setStep] = useState<Step>(initialStep);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [factorId, setFactorId] = useState<string | null>(initialFactorId);
  const [qrCode, setQrCode] = useState<string | null>(null);
  const [secret, setSecret] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleLogin(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Access denied.");
        return;
      }
      if (data.step === "complete") {
        router.refresh();
        return;
      }
      if (data.step === "mfa_verify") {
        setFactorId(data.factorId || null);
        setStep("mfa_verify");
        return;
      }
      if (data.step === "mfa_enroll") {
        setStep("mfa_enroll");
        await startEnroll();
      }
    } finally {
      setLoading(false);
    }
  }

  async function startEnroll() {
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/admin/mfa/enroll", { method: "POST" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (data.factorId) {
          setFactorId(data.factorId);
          setStep("mfa_verify");
          return;
        }
        setError(data.error || "Failed to initialize TOTP MFA.");
        return;
      }
      setFactorId(data.factorId);
      setQrCode(data.qrCode);
      setSecret(data.secret);
    } finally {
      setLoading(false);
    }
  }

  async function handleVerifyMfa(e: FormEvent) {
    e.preventDefault();
    if (!factorId) {
      setError("MFA factor not initialized.");
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/admin/mfa/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ factorId, code: code.trim() })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Invalid authenticator code.");
        return;
      }
      router.refresh();
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="container grid min-h-screen place-items-center py-10">
      <section className="card w-full max-w-md space-y-5">
        <div className="flex items-center gap-3">
          <div className="grid h-12 w-12 place-items-center rounded-2xl bg-slate-900 text-white">
            <ShieldAlert size={24} />
          </div>
          <div>
            <h1 className="text-xl font-black">Restricted Control Center</h1>
            <p className="muted text-xs">Pre-provisioned admin + TOTP MFA required.</p>
          </div>
        </div>

        {error && (
          <div role="alert" className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm font-semibold text-red-800">
            <AlertCircle className="mt-0.5 shrink-0" size={18} />
            <span>{error}</span>
          </div>
        )}

        {step === "credentials" && (
          <form onSubmit={handleLogin} className="space-y-4">
            <label className="block text-sm font-bold">
              Admin Email
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                autoComplete="email"
                className="input mt-1.5"
              />
            </label>
            <label className="block text-sm font-bold">
              Password
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                autoComplete="current-password"
                className="input mt-1.5"
              />
            </label>
            <button type="submit" disabled={loading} className="btn w-full bg-slate-900 hover:bg-slate-800">
              {loading && <Loader2 className="animate-spin" size={18} />}
              <span>Continue to MFA</span>
            </button>
          </form>
        )}

        {(step === "mfa_verify" || step === "mfa_enroll") && (
          <form onSubmit={handleVerifyMfa} className="space-y-4">
            {step === "mfa_enroll" && (
              <div className="space-y-3 rounded-xl border border-[#dce5dc] bg-[#f7faf7] p-4 text-sm">
                <p className="font-bold flex items-center gap-2">
                  <KeyRound size={16} /> Enroll Authenticator App (TOTP)
                </p>
                {qrCode ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={qrCode} alt="TOTP QR Code" className="mx-auto h-44 w-44 rounded-lg bg-white p-2 border" />
                ) : (
                  <button
                    type="button"
                    onClick={startEnroll}
                    disabled={loading}
                    className="btn btn-secondary w-full"
                  >
                    Generate QR Code
                  </button>
                )}
                {secret && (
                  <p className="break-all rounded bg-white p-2 font-mono text-xs border">
                    Secret: {secret}
                  </p>
                )}
              </div>
            )}

            <label className="block text-sm font-bold">
              6-Digit Authenticator Code
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                placeholder="000000"
                required
                className="input mt-1.5 text-center text-2xl font-black tracking-[0.4em]"
              />
            </label>

            <button type="submit" disabled={loading} className="btn w-full bg-slate-900 hover:bg-slate-800">
              {loading && <Loader2 className="animate-spin" size={18} />}
              <span>Verify Authenticator Code</span>
            </button>
          </form>
        )}
      </section>
    </main>
  );
}
