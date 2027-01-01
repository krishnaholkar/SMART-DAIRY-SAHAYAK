"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, AlertCircle, Loader2 } from "lucide-react";
import { LogoutButton } from "@/components/auth/LogoutButton";

interface FarmRow {
  id: string;
  name: string;
  status: string;
  created_at: string;
}

interface ProfileRow {
  id: string;
  full_name: string;
  email: string | null;
  phone: string | null;
  account_status: string;
  created_at: string;
}

interface AuditRow {
  id: string;
  action: string;
  actor_role: string;
  resource_type: string;
  created_at: string;
}

export interface PlatformSettingsRow {
  default_language: "hi" | "en";
  registration_open: boolean;
  maintenance_mode: boolean;
  announcement_hi: string | null;
  announcement_en: string | null;
  notifications_in_app_enabled: boolean;
  notifications_email_enabled: boolean;
  notifications_sms_enabled: boolean;
  notifications_whatsapp_enabled: boolean;
  ai_enabled: boolean;
  subscription_enabled: boolean;
  monthly_price_paise: number;
  annual_price_paise: number;
  trial_days: number;
  support_email: string | null;
  support_phone: string | null;
}

export function AdminDashboardClient({
  adminEmail,
  adminRole,
  farms,
  profiles,
  auditLogs,
  initialSettings
}: {
  adminEmail: string;
  adminRole: string;
  farms: FarmRow[];
  profiles: ProfileRow[];
  auditLogs: AuditRow[];
  initialSettings: PlatformSettingsRow;
}) {
  const router = useRouter();
  const [settings, setSettings] = useState<PlatformSettingsRow>(initialSettings);
  const [savingSettings, setSavingSettings] = useState(false);
  const [busyUserId, setBusyUserId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  async function updateUserStatus(userId: string, nextStatus: "active" | "suspended" | "restricted") {
    const reason = window.prompt(`Reason to set account status to "${nextStatus}":`, "Admin review");
    if (!reason || reason.trim().length < 3) return;
    setBusyUserId(userId);
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/users/status", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ user_id: userId, account_status: nextStatus, reason: reason.trim() })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFeedback({ type: "err", text: data.error || "Failed to update user status." });
        return;
      }
      setFeedback({ type: "ok", text: `Account status updated to ${nextStatus}.` });
      router.refresh();
    } finally {
      setBusyUserId(null);
    }
  }

  async function saveSettings() {
    setSavingSettings(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...settings,
          monthly_price_paise: Number(settings.monthly_price_paise || 0),
          annual_price_paise: Number(settings.annual_price_paise || 0),
          trial_days: Number(settings.trial_days || 0),
          support_email: settings.support_email || "",
          support_phone: settings.support_phone || ""
        })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFeedback({ type: "err", text: data.error || "Failed to save settings." });
        return;
      }
      setFeedback({ type: "ok", text: "Platform settings saved and audited." });
      router.refresh();
    } finally {
      setSavingSettings(false);
    }
  }

  return (
    <main className="container py-8 space-y-6">
      <header className="card flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-[#176b43]">
            Private Platform Control · {adminRole}
          </p>
          <h1 className="text-2xl font-black sm:text-3xl">Super Admin Control Center</h1>
          <p className="muted text-xs mt-1">Signed in with MFA (aal2) as {adminEmail}</p>
        </div>
        <LogoutButton label="Admin Sign Out" endpoint="/api/admin/logout" redirectTo="/secure-control" />
      </header>

      {feedback && (
        <div
          className={`flex items-center gap-2 rounded-xl border p-3 text-sm font-semibold ${
            feedback.type === "ok"
              ? "border-[#b9dec8] bg-[#eff7f2] text-[#115333]"
              : "border-red-200 bg-red-50 text-red-800"
          }`}
        >
          {feedback.type === "ok" ? <CheckCircle2 size={18} /> : <AlertCircle size={18} />}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Summary Metrics */}
      <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="card">
          <p className="muted text-xs font-semibold">Registered Farms</p>
          <p className="mt-1 text-3xl font-black">{farms.length}</p>
        </div>
        <div className="card">
          <p className="muted text-xs font-semibold">Farmer Accounts</p>
          <p className="mt-1 text-3xl font-black">{profiles.length}</p>
        </div>
        <div className="card">
          <p className="muted text-xs font-semibold">Subscription Mode</p>
          <p className="mt-1 text-xl font-black text-[#176b43]">
            {settings.subscription_enabled ? "Enabled" : "Free Launch"}
          </p>
        </div>
        <div className="card">
          <p className="muted text-xs font-semibold">Recent Audit Events</p>
          <p className="mt-1 text-3xl font-black">{auditLogs.length}</p>
        </div>
      </section>

      {/* Farmer Accounts */}
      <section className="card overflow-x-auto">
        <h2 className="text-lg font-extrabold">Farmer Accounts</h2>
        {profiles.length === 0 ? (
          <p className="muted mt-3 text-sm">No farmer accounts registered yet.</p>
        ) : (
          <table className="mt-4 w-full min-w-[640px] text-left text-sm">
            <thead>
              <tr className="border-b border-[#dce5dc] text-xs uppercase text-[#52665a]">
                <th className="py-2 pr-3">Name</th>
                <th className="py-2 pr-3">Email</th>
                <th className="py-2 pr-3">Phone</th>
                <th className="py-2 pr-3">Status</th>
                <th className="py-2">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#edf2ed]">
              {profiles.map((p) => (
                <tr key={p.id}>
                  <td className="py-3 pr-3 font-bold">{p.full_name}</td>
                  <td className="py-3 pr-3">{p.email || "—"}</td>
                  <td className="py-3 pr-3">{p.phone || "—"}</td>
                  <td className="py-3 pr-3">
                    <span className="rounded-full bg-[#e6f3ec] px-2.5 py-0.5 text-xs font-bold capitalize">
                      {p.account_status}
                    </span>
                  </td>
                  <td className="py-3 flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={busyUserId === p.id || p.account_status === "active"}
                      onClick={() => updateUserStatus(p.id, "active")}
                      className="btn btn-secondary min-h-[34px] px-3 text-xs"
                    >
                      Activate
                    </button>
                    <button
                      type="button"
                      disabled={busyUserId === p.id || p.account_status === "restricted"}
                      onClick={() => updateUserStatus(p.id, "restricted")}
                      className="btn btn-outline min-h-[34px] px-3 text-xs"
                    >
                      Restrict
                    </button>
                    <button
                      type="button"
                      disabled={busyUserId === p.id || p.account_status === "suspended"}
                      onClick={() => updateUserStatus(p.id, "suspended")}
                      className="btn btn-danger min-h-[34px] px-3 text-xs"
                    >
                      Suspend
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      {/* Platform & Future Subscription Settings */}
      <section className="card space-y-4">
        <h2 className="text-lg font-extrabold">Platform Settings & Future Monetization</h2>
        <p className="muted text-xs">
          Subscriptions remain disabled by default for free launch. Existing historical farm records are never locked or deleted.
        </p>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 text-sm">
          <label className="font-bold">
            Default Language
            <select
              className="input mt-1"
              value={settings.default_language}
              onChange={(e) =>
                setSettings({ ...settings, default_language: e.target.value as "hi" | "en" })
              }
            >
              <option value="hi">Hindi (hi)</option>
              <option value="en">English (en)</option>
            </select>
          </label>

          <label className="flex items-center gap-2 font-bold pt-6">
            <input
              type="checkbox"
              checked={settings.registration_open}
              onChange={(e) => setSettings({ ...settings, registration_open: e.target.checked })}
              className="h-5 w-5 accent-[#176b43]"
            />
            Registration Open
          </label>

          <label className="flex items-center gap-2 font-bold pt-6">
            <input
              type="checkbox"
              checked={settings.subscription_enabled}
              onChange={(e) => setSettings({ ...settings, subscription_enabled: e.target.checked })}
              className="h-5 w-5 accent-[#176b43]"
            />
            Future Subscriptions Enabled
          </label>

          <label className="font-bold">
            Future Monthly Price (paise)
            <input
              type="number"
              min={0}
              className="input mt-1"
              value={settings.monthly_price_paise}
              onChange={(e) =>
                setSettings({ ...settings, monthly_price_paise: Number(e.target.value || 0) })
              }
            />
          </label>

          <label className="font-bold">
            Future Annual Price (paise)
            <input
              type="number"
              min={0}
              className="input mt-1"
              value={settings.annual_price_paise}
              onChange={(e) =>
                setSettings({ ...settings, annual_price_paise: Number(e.target.value || 0) })
              }
            />
          </label>

          <label className="font-bold">
            Trial Duration (days)
            <input
              type="number"
              min={0}
              className="input mt-1"
              value={settings.trial_days}
              onChange={(e) =>
                setSettings({ ...settings, trial_days: Number(e.target.value || 0) })
              }
            />
          </label>
        </div>

        <button type="button" onClick={saveSettings} disabled={savingSettings} className="btn">
          {savingSettings && <Loader2 className="animate-spin" size={18} />}
          <span>Save Platform Settings</span>
        </button>
      </section>

      {/* Audit Logs */}
      <section className="card overflow-x-auto">
        <h2 className="text-lg font-extrabold">Recent Audit Logs</h2>
        {auditLogs.length === 0 ? (
          <p className="muted mt-3 text-sm">No audit logs recorded yet.</p>
        ) : (
          <table className="mt-4 w-full min-w-[540px] text-left text-xs">
            <thead>
              <tr className="border-b border-[#dce5dc] uppercase text-[#52665a]">
                <th className="py-2 pr-3">Action</th>
                <th className="py-2 pr-3">Role</th>
                <th className="py-2 pr-3">Resource</th>
                <th className="py-2">Time</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#edf2ed]">
              {auditLogs.map((log) => (
                <tr key={log.id}>
                  <td className="py-2.5 pr-3 font-mono font-semibold">{log.action}</td>
                  <td className="py-2.5 pr-3">{log.actor_role}</td>
                  <td className="py-2.5 pr-3">{log.resource_type}</td>
                  <td className="py-2.5 muted">{new Date(log.created_at).toLocaleString("en-IN")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </main>
  );
}
