-- =============================================================================
-- Smart Dairy Manager — Migration 001: Phase 1 Core & Security Schema
-- =============================================================================
-- Target: Fresh or Phase-1 Supabase PostgreSQL project.
-- Non-destructive: uses CREATE TABLE IF NOT EXISTS / ADD COLUMN IF NOT EXISTS.
-- Money convention: ALL monetary values are stored as integer PAISE (BIGINT).
--   ₹1.00 = 100 paise. Never use FLOAT/REAL/DOUBLE PRECISION for money.
-- =============================================================================

create extension if not exists pgcrypto;

-- -----------------------------------------------------------------------------
-- Utility trigger function: auto-update updated_at column
-- -----------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- -----------------------------------------------------------------------------
-- 1. User profiles (extends auth.users)
-- -----------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null check (char_length(trim(full_name)) >= 2 and char_length(full_name) <= 120),
  email text check (email is null or email = lower(trim(email))),
  phone text check (phone is null or phone ~ '^[+0-9][0-9 -]{7,18}$'),
  preferred_language text not null default 'hi' check (preferred_language in ('hi', 'en')),
  account_status text not null default 'active' check (account_status in ('active', 'suspended', 'restricted')),
  terms_accepted_at timestamptz,
  privacy_accepted_at timestamptz,
  onboarding_completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Ensure columns exist if upgrading from the original starter schema.sql
alter table public.profiles add column if not exists email text;
alter table public.profiles add column if not exists account_status text not null default 'active';
alter table public.profiles add column if not exists terms_accepted_at timestamptz;
alter table public.profiles add column if not exists privacy_accepted_at timestamptz;
alter table public.profiles add column if not exists onboarding_completed_at timestamptz;

create unique index if not exists idx_profiles_email_unique
  on public.profiles (lower(email)) where email is not null;
create index if not exists idx_profiles_status on public.profiles (account_status);

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 2. Farms (multi-tenant root entity)
-- -----------------------------------------------------------------------------
create table if not exists public.farms (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) >= 2 and char_length(name) <= 120),
  created_by uuid not null references auth.users(id),
  currency_code text not null default 'INR' check (currency_code = 'INR'),
  timezone text not null default 'Asia/Kolkata',
  status text not null default 'active' check (status in ('active', 'suspended', 'archived')),
  village text,
  district text,
  state text,
  pincode text check (pincode is null or pincode ~ '^[1-9][0-9]{5}$'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz
);

alter table public.farms add column if not exists status text not null default 'active';
alter table public.farms add column if not exists village text;
alter table public.farms add column if not exists district text;
alter table public.farms add column if not exists state text;
alter table public.farms add column if not exists pincode text;
alter table public.farms add column if not exists updated_at timestamptz not null default now();

create index if not exists idx_farms_created_by on public.farms (created_by);
create index if not exists idx_farms_status on public.farms (status);

drop trigger if exists trg_farms_updated_at on public.farms;
create trigger trg_farms_updated_at
  before update on public.farms
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 3. Farm memberships (supports multiple users/roles per farm)
-- -----------------------------------------------------------------------------
create table if not exists public.farm_members (
  farm_id uuid not null references public.farms(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'owner' check (role in ('owner', 'manager', 'worker', 'viewer')),
  status text not null default 'active' check (status in ('active', 'invited', 'removed')),
  invited_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (farm_id, user_id)
);

alter table public.farm_members add column if not exists status text not null default 'active';
alter table public.farm_members add column if not exists invited_by uuid references auth.users(id);
alter table public.farm_members add column if not exists updated_at timestamptz not null default now();

create index if not exists idx_farm_members_user on public.farm_members (user_id, status);

drop trigger if exists trg_farm_members_updated_at on public.farm_members;
create trigger trg_farm_members_updated_at
  before update on public.farm_members
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 4. Platform Admin roles (NEVER self-service; service_role provisioning only)
-- -----------------------------------------------------------------------------
create table if not exists public.admin_roles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null check (role in ('super_admin', 'support_admin')),
  is_active boolean not null default true,
  mfa_required boolean not null default true,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.admin_roles add column if not exists is_active boolean not null default true;
alter table public.admin_roles add column if not exists mfa_required boolean not null default true;
alter table public.admin_roles add column if not exists created_by uuid references auth.users(id);
alter table public.admin_roles add column if not exists updated_at timestamptz not null default now();

drop trigger if exists trg_admin_roles_updated_at on public.admin_roles;
create trigger trg_admin_roles_updated_at
  before update on public.admin_roles
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 5. Animals (core dairy entity)
-- -----------------------------------------------------------------------------
create table if not exists public.animals (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id) on delete restrict,
  animal_code text not null check (char_length(trim(animal_code)) >= 1 and char_length(animal_code) <= 40),
  name text check (name is null or char_length(name) <= 80),
  animal_type text not null check (animal_type in ('cow', 'buffalo', 'calf', 'other')),
  breed text check (breed is null or char_length(breed) <= 80),
  photo_path text,
  date_of_birth date,
  estimated_age_months integer check (estimated_age_months is null or estimated_age_months >= 0),
  purchase_date date,
  purchase_price_paise bigint check (purchase_price_paise is null or purchase_price_paise >= 0),
  milk_capacity_litres numeric(6,2) check (milk_capacity_litres is null or milk_capacity_litres >= 0),
  pregnancy_status text not null default 'unknown'
    check (pregnancy_status in ('unknown', 'open', 'bred', 'pregnant', 'dry')),
  mother_id uuid references public.animals(id) on delete set null,
  status text not null default 'active' check (status in ('active', 'sold', 'deceased', 'archived')),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (farm_id, animal_code)
);

alter table public.animals add column if not exists photo_path text;
alter table public.animals add column if not exists milk_capacity_litres numeric(6,2);
alter table public.animals add column if not exists pregnancy_status text not null default 'unknown';
alter table public.animals add column if not exists mother_id uuid references public.animals(id) on delete set null;

create index if not exists idx_animals_farm_status on public.animals (farm_id, status);
create index if not exists idx_animals_farm_pregnancy on public.animals (farm_id, pregnancy_status);

drop trigger if exists trg_animals_updated_at on public.animals;
create trigger trg_animals_updated_at
  before update on public.animals
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 6. Server-only: Email OTP challenges for mandatory two-step farmer login
--    Stores hashed OTP + AES-256-GCM sealed pending Supabase session tokens.
--    NO anon/authenticated access allowed.
-- -----------------------------------------------------------------------------
create table if not exists public.otp_challenges (
  id uuid primary key default gen_random_uuid(),
  challenge_token_hash text not null unique,
  user_id uuid not null references auth.users(id) on delete cascade,
  email text not null,
  purpose text not null default 'login_2fa' check (purpose in ('login_2fa')),
  otp_hash text not null,
  otp_salt text not null,
  sealed_session text not null,
  attempts integer not null default 0 check (attempts >= 0),
  max_attempts integer not null default 5 check (max_attempts between 1 and 10),
  resend_count integer not null default 0 check (resend_count >= 0),
  max_resends integer not null default 3 check (max_resends between 0 and 10),
  resend_available_at timestamptz not null,
  expires_at timestamptz not null,
  used_at timestamptz,
  invalidated_at timestamptz,
  ip_hash text,
  user_agent text,
  created_at timestamptz not null default now()
);

create index if not exists idx_otp_challenges_user on public.otp_challenges (user_id, created_at desc);
create index if not exists idx_otp_challenges_expires on public.otp_challenges (expires_at);

-- -----------------------------------------------------------------------------
-- 7. Server-only: Verified second-factor sessions
--    Proof that a user completed password + email OTP (farmers) or MFA AAL2 (admins).
--    NO anon/authenticated access allowed.
-- -----------------------------------------------------------------------------
create table if not exists public.verified_sessions (
  id uuid primary key default gen_random_uuid(),
  session_token_hash text not null unique,
  user_id uuid not null references auth.users(id) on delete cascade,
  session_type text not null check (session_type in ('farmer_2fa', 'admin_mfa')),
  otp_challenge_id uuid references public.otp_challenges(id) on delete set null,
  assurance_level text not null check (assurance_level in ('email_otp', 'aal2')),
  ip_hash text,
  user_agent text,
  expires_at timestamptz not null,
  last_seen_at timestamptz not null default now(),
  revoked_at timestamptz,
  revoked_reason text,
  created_at timestamptz not null default now()
);

create index if not exists idx_verified_sessions_user on public.verified_sessions (user_id, session_type);
create index if not exists idx_verified_sessions_expires on public.verified_sessions (expires_at);

-- -----------------------------------------------------------------------------
-- 8. Server-only: Serverless-safe rate-limit buckets
-- -----------------------------------------------------------------------------
create table if not exists public.rate_limit_events (
  id bigint generated always as identity primary key,
  bucket_key text not null,
  action text not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_rate_limit_lookup
  on public.rate_limit_events (bucket_key, action, created_at desc);

-- -----------------------------------------------------------------------------
-- 9. Immutable audit logs (append-only)
-- -----------------------------------------------------------------------------
create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid references public.farms(id) on delete set null,
  actor_user_id uuid references auth.users(id) on delete set null,
  actor_role text,
  action text not null,
  resource_type text not null,
  resource_id text,
  metadata jsonb not null default '{}'::jsonb,
  ip_hash text,
  created_at timestamptz not null default now()
);

create index if not exists idx_audit_logs_created on public.audit_logs (created_at desc);
create index if not exists idx_audit_logs_farm on public.audit_logs (farm_id, created_at desc);
create index if not exists idx_audit_logs_actor on public.audit_logs (actor_user_id, created_at desc);

-- -----------------------------------------------------------------------------
-- 10. Platform settings (singleton config, free launch defaults)
-- -----------------------------------------------------------------------------
create table if not exists public.platform_settings (
  id integer primary key default 1 check (id = 1),
  default_language text not null default 'hi' check (default_language in ('hi', 'en')),
  registration_open boolean not null default true,
  maintenance_mode boolean not null default false,
  announcement_hi text,
  announcement_en text,
  notifications_in_app_enabled boolean not null default true,
  notifications_email_enabled boolean not null default false,
  notifications_sms_enabled boolean not null default false,
  notifications_whatsapp_enabled boolean not null default false,
  ai_enabled boolean not null default false,
  -- Future monetization (strictly disabled at launch; no paywalls or billing)
  subscription_enabled boolean not null default false,
  monthly_price_paise bigint not null default 0 check (monthly_price_paise >= 0),
  annual_price_paise bigint not null default 0 check (annual_price_paise >= 0),
  trial_days integer not null default 0 check (trial_days >= 0),
  plan_limits jsonb not null default '{"free_launch": true, "max_animals": null, "max_members": null}'::jsonb,
  feature_access jsonb not null default '{"milk": true, "accounting": true, "calving": true, "ai_assistant": false, "exports": true}'::jsonb,
  -- Manual/provider-synced cost & usage monitoring (in paise)
  cost_monitoring jsonb not null default '{"database_monthly_paise": 0, "storage_monthly_paise": 0, "email_monthly_paise": 0, "hosting_monthly_paise": 0, "ai_monthly_paise": 0, "email_sent_count": 0, "ai_requests_count": 0}'::jsonb,
  support_email text,
  support_phone text,
  updated_by uuid references auth.users(id),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_platform_settings_updated_at on public.platform_settings;
create trigger trg_platform_settings_updated_at
  before update on public.platform_settings
  for each row execute function public.set_updated_at();

insert into public.platform_settings (id)
values (1)
on conflict (id) do nothing;
