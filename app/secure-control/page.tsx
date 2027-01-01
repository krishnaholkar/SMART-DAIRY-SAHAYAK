import { getAdminSession } from "@/lib/auth/guards";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { AdminLoginFlow } from "@/components/admin/AdminLoginFlow";
import {
  AdminDashboardClient,
  type PlatformSettingsRow
} from "@/components/admin/AdminDashboardClient";

export const dynamic = "force-dynamic";

const DEFAULT_SETTINGS: PlatformSettingsRow = {
  default_language: "hi",
  registration_open: true,
  maintenance_mode: false,
  announcement_hi: null,
  announcement_en: null,
  notifications_in_app_enabled: true,
  notifications_email_enabled: false,
  notifications_sms_enabled: false,
  notifications_whatsapp_enabled: false,
  ai_enabled: false,
  subscription_enabled: false,
  monthly_price_paise: 0,
  annual_price_paise: 0,
  trial_days: 0,
  support_email: null,
  support_phone: null
};

export default async function SecureControlPage() {
  const adminSession = await getAdminSession();

  if (!adminSession) {
    return <AdminLoginFlow initialStep="credentials" />;
  }

  if (!adminSession.mfaSatisfied) {
    const supabase = await createClient();
    const factorsRes = supabase ? await supabase.auth.mfa.listFactors() : null;
    const verifiedTotp = factorsRes?.data?.totp?.find((f) => f.status === "verified");
    return (
      <AdminLoginFlow
        initialStep={verifiedTotp ? "mfa_verify" : "mfa_enroll"}
        initialFactorId={verifiedTotp?.id ?? null}
      />
    );
  }

  const admin = createAdminClient();
  if (!admin) {
    return (
      <main className="container py-12">
        <div className="card">
          <h1 className="text-xl font-black">Supabase service role not configured</h1>
          <p className="muted mt-2 text-sm">
            Set SUPABASE_URL, SUPABASE_ANON_KEY, and SUPABASE_SERVICE_ROLE_KEY in server environment variables.
          </p>
        </div>
      </main>
    );
  }

  const [farmsRes, profilesRes, logsRes, settingsRes] = await Promise.all([
    admin
      .from("farms")
      .select("id, name, status, created_at")
      .order("created_at", { ascending: false })
      .limit(100),
    admin
      .from("profiles")
      .select("id, full_name, email, phone, account_status, created_at")
      .order("created_at", { ascending: false })
      .limit(100),
    admin
      .from("audit_logs")
      .select("id, action, actor_role, resource_type, created_at")
      .order("created_at", { ascending: false })
      .limit(50),
    admin.from("platform_settings").select("*").eq("id", 1).maybeSingle()
  ]);

  return (
    <AdminDashboardClient
      adminEmail={adminSession.email}
      adminRole={adminSession.adminRole}
      farms={farmsRes.data || []}
      profiles={profilesRes.data || []}
      auditLogs={logsRes.data || []}
      initialSettings={(settingsRes.data as PlatformSettingsRow) || DEFAULT_SETTINGS}
    />
  );
}
