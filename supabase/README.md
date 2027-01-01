# Supabase Database Migrations

Use the timestamped files inside `migrations/` in order. Do **not** run the legacy starter `supabase/schema.sql` on new projects.

## Migration order
1. `migrations/20261228000001_phase1_core_schema.sql` — Core tables (`profiles`, `farms`, `farm_members`, `admin_roles`, `animals`, `otp_challenges`, `verified_sessions`, `rate_limit_events`, `audit_logs`, `platform_settings`).
2. `migrations/20261228000002_phase1_rls_and_security.sql` — RLS policies, column-protection triggers, append-only audit logs, least-privilege grants, and service-role-only RPCs (`check_and_record_rate_limit`, `onboard_farmer_account`).
3. `migrations/20261228000003_full_multi_tenant_schema.sql` — Full multi-tenant domain schema (milk records, customers, deliveries, payments, accounts, income, expenses, ledger, suppliers, loans, health, vaccinations, breeding, pregnancy, calving, feed inventory, employees, reminders, notifications, attachments) and storage policies.
4. `migrations/20261228000004_fix_service_role_grants.sql` — Explicit `service_role` table grants required for Supabase `sb_secret_` API keys (fixes `42501 permission denied for table otp_challenges`).

## Pre-provisioning the initial Super Admin
There is intentionally **no** public admin registration route.
1. Create the owner user in Supabase Auth (Dashboard → Authentication → Users).
2. Run the following SQL in the Supabase SQL Editor (replacing `<USER_UUID>` with the user's real UUID):

```sql
insert into public.admin_roles (user_id, role, is_active, mfa_required)
values ('<5f6e474f-7504-4409-9750-af0471caef2d>', 'super_admin', true, true)
on conflict (user_id) do update
set role = 'super_admin', is_active = true, mfa_required = true;
```

3. Visit `/secure-control`, sign in, and enroll a TOTP authenticator app (`aal2`).
