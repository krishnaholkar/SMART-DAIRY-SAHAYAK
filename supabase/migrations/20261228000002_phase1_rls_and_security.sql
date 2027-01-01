-- =============================================================================
-- Smart Dairy Manager — Migration 002: RLS, Hardened Grants & Security RPCs
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Security helper functions (all STABLE, SECURITY DEFINER, empty search_path)
-- -----------------------------------------------------------------------------
create or replace function public.is_active_profile()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid())
      and p.account_status = 'active'
  );
$$;

create or replace function public.is_farm_member(target_farm_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.farm_members fm
    join public.profiles p on p.id = fm.user_id
    join public.farms f on f.id = fm.farm_id
    where fm.farm_id = target_farm_id
      and fm.user_id = (select auth.uid())
      and fm.status = 'active'
      and p.account_status = 'active'
      and f.status = 'active'
  );
$$;

create or replace function public.has_farm_role(target_farm_id uuid, allowed_roles text[])
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.farm_members fm
    join public.profiles p on p.id = fm.user_id
    join public.farms f on f.id = fm.farm_id
    where fm.farm_id = target_farm_id
      and fm.user_id = (select auth.uid())
      and fm.status = 'active'
      and fm.role = any(allowed_roles)
      and p.account_status = 'active'
      and f.status = 'active'
  );
$$;

create or replace function public.is_active_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.admin_roles ar
    where ar.user_id = (select auth.uid())
      and ar.is_active = true
  );
$$;

revoke all on function public.is_active_profile() from public, anon;
revoke all on function public.is_farm_member(uuid) from public, anon;
revoke all on function public.has_farm_role(uuid, text[]) from public, anon;
revoke all on function public.is_active_admin() from public, anon;

grant execute on function public.is_active_profile() to authenticated;
grant execute on function public.is_farm_member(uuid) to authenticated;
grant execute on function public.has_farm_role(uuid, text[]) to authenticated;
grant execute on function public.is_active_admin() to authenticated;

-- -----------------------------------------------------------------------------
-- 2. Column-level protection trigger on profiles
--    Authenticated users cannot self-reactivate suspended accounts or spoof email.
-- -----------------------------------------------------------------------------
create or replace function public.protect_profile_sensitive_columns()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_setting('role', true) = 'authenticated' then
    if new.account_status is distinct from old.account_status then
      raise exception 'account_status cannot be modified by user';
    end if;
    if new.email is distinct from old.email then
      raise exception 'email cannot be modified directly on profiles';
    end if;
    if new.terms_accepted_at is distinct from old.terms_accepted_at then
      raise exception 'terms_accepted_at cannot be modified directly';
    end if;
    if new.privacy_accepted_at is distinct from old.privacy_accepted_at then
      raise exception 'privacy_accepted_at cannot be modified directly';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_protect_profile_sensitive on public.profiles;
create trigger trg_protect_profile_sensitive
  before update on public.profiles
  for each row execute function public.protect_profile_sensitive_columns();

-- -----------------------------------------------------------------------------
-- 3. Immutable audit log protection (no UPDATE or DELETE allowed)
-- -----------------------------------------------------------------------------
create or replace function public.prevent_audit_log_mutation()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'audit_logs is append-only; updates and deletes are prohibited';
end;
$$;

drop trigger if exists trg_audit_logs_immutable on public.audit_logs;
create trigger trg_audit_logs_immutable
  before update or delete on public.audit_logs
  for each row execute function public.prevent_audit_log_mutation();

-- -----------------------------------------------------------------------------
-- 4. Enable RLS on ALL Phase 1 tables
-- -----------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.farms enable row level security;
alter table public.farm_members enable row level security;
alter table public.admin_roles enable row level security;
alter table public.animals enable row level security;
alter table public.otp_challenges enable row level security;
alter table public.verified_sessions enable row level security;
alter table public.rate_limit_events enable row level security;
alter table public.audit_logs enable row level security;
alter table public.platform_settings enable row level security;

-- -----------------------------------------------------------------------------
-- 5. Restricted table grants (principle of least privilege)
-- -----------------------------------------------------------------------------
revoke all on public.otp_challenges from public, anon, authenticated;
revoke all on public.verified_sessions from public, anon, authenticated;
revoke all on public.rate_limit_events from public, anon, authenticated;
revoke all on public.audit_logs from public, anon, authenticated;
revoke all on public.platform_settings from public, anon, authenticated;

-- Explicit grants for server-side service_role (required for sb_secret_ keys)
grant select, insert, update, delete on public.otp_challenges to service_role;
grant select, insert, update, delete on public.verified_sessions to service_role;
grant select, insert, update, delete on public.rate_limit_events to service_role;
grant select, insert on public.audit_logs to service_role;
grant select, insert, update on public.platform_settings to service_role;

revoke insert, update, delete on public.admin_roles from public, anon, authenticated;
revoke delete on public.profiles from public, anon, authenticated;
revoke delete on public.farms from public, anon, authenticated;
revoke delete on public.animals from public, anon, authenticated;

grant select, insert, update on public.profiles to authenticated;
grant select, insert, update on public.farms to authenticated;
grant select, insert, update, delete on public.farm_members to authenticated;
grant select on public.admin_roles to authenticated;
grant select, insert, update on public.animals to authenticated;

-- -----------------------------------------------------------------------------
-- 6. RLS policies (drop-and-recreate idempotently)
-- -----------------------------------------------------------------------------

-- profiles
drop policy if exists "profile owner can read own profile" on public.profiles;
drop policy if exists "profile owner can insert own profile" on public.profiles;
drop policy if exists "profile owner can update own profile" on public.profiles;

create policy "profile owner can read own profile"
  on public.profiles for select to authenticated
  using (id = (select auth.uid()));

create policy "profile owner can insert own profile"
  on public.profiles for insert to authenticated
  with check (id = (select auth.uid()) and account_status = 'active');

create policy "profile owner can update own profile"
  on public.profiles for update to authenticated
  using (id = (select auth.uid()) and account_status = 'active')
  with check (id = (select auth.uid()) and account_status = 'active');

-- farms
drop policy if exists "farm members can read their farms" on public.farms;
drop policy if exists "authenticated user can create farm as self" on public.farms;
drop policy if exists "farm owners can update their farm" on public.farms;

create policy "farm members can read their farms"
  on public.farms for select to authenticated
  using (public.is_farm_member(id));

create policy "authenticated user can create farm as self"
  on public.farms for insert to authenticated
  with check (created_by = (select auth.uid()) and public.is_active_profile());

create policy "farm owners can update their farm"
  on public.farms for update to authenticated
  using (public.has_farm_role(id, array['owner']))
  with check (public.has_farm_role(id, array['owner']));

-- farm_members
drop policy if exists "farm members can read membership" on public.farm_members;
drop policy if exists "farm creator can add self as owner" on public.farm_members;
drop policy if exists "farm owners can manage members" on public.farm_members;
drop policy if exists "farm owners can remove members" on public.farm_members;

create policy "farm members can read membership"
  on public.farm_members for select to authenticated
  using (user_id = (select auth.uid()) or public.is_farm_member(farm_id));

create policy "farm creator can add self as owner"
  on public.farm_members for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and role = 'owner'
    and status = 'active'
    and public.is_active_profile()
    and exists (
      select 1 from public.farms f
      where f.id = farm_id and f.created_by = (select auth.uid())
    )
  );

create policy "farm owners can manage members"
  on public.farm_members for update to authenticated
  using (public.has_farm_role(farm_id, array['owner']))
  with check (public.has_farm_role(farm_id, array['owner']));

create policy "farm owners can remove members"
  on public.farm_members for delete to authenticated
  using (public.has_farm_role(farm_id, array['owner']) and user_id <> (select auth.uid()));

-- admin_roles (read own row only; NO write policy for users)
drop policy if exists "admin can read own admin role" on public.admin_roles;
create policy "admin can read own admin role"
  on public.admin_roles for select to authenticated
  using (user_id = (select auth.uid()) and is_active = true);

-- animals (no DELETE policy; archive/mark sold instead)
drop policy if exists "farm members can read animals" on public.animals;
drop policy if exists "farm owners and managers can add animals" on public.animals;
drop policy if exists "farm owners and managers can update animals" on public.animals;

create policy "farm members can read animals"
  on public.animals for select to authenticated
  using (public.is_farm_member(farm_id));

create policy "farm owners and managers can add animals"
  on public.animals for insert to authenticated
  with check (public.has_farm_role(farm_id, array['owner', 'manager']));

create policy "farm owners and managers can update animals"
  on public.animals for update to authenticated
  using (public.has_farm_role(farm_id, array['owner', 'manager']))
  with check (public.has_farm_role(farm_id, array['owner', 'manager']));

-- Note: otp_challenges, verified_sessions, rate_limit_events, audit_logs, and
-- platform_settings intentionally have NO anon/authenticated policies.
-- They are accessible ONLY via trusted server-side service_role routes.

-- -----------------------------------------------------------------------------
-- 7. Service-role-only atomic RPC helpers
-- -----------------------------------------------------------------------------

-- Serverless-safe sliding-window rate limiter
create or replace function public.check_and_record_rate_limit(
  p_bucket_key text,
  p_action text,
  p_window_seconds integer,
  p_max_attempts integer
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
begin
  -- Clean up expired rows older than 24h for this bucket opportunistically
  delete from public.rate_limit_events
  where bucket_key = p_bucket_key
    and action = p_action
    and created_at < now() - interval '24 hours';

  select count(*)::integer into v_count
  from public.rate_limit_events
  where bucket_key = p_bucket_key
    and action = p_action
    and created_at >= now() - make_interval(secs => p_window_seconds);

  if v_count >= p_max_attempts then
    return false;
  end if;

  insert into public.rate_limit_events (bucket_key, action)
  values (p_bucket_key, p_action);

  return true;
end;
$$;

-- Atomic farmer onboarding (creates profile + farm + owner membership + audit log)
create or replace function public.onboard_farmer_account(
  p_user_id uuid,
  p_full_name text,
  p_email text,
  p_phone text,
  p_farm_name text,
  p_preferred_language text default 'hi'
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_farm_id uuid;
  v_lang text;
begin
  v_lang := case when p_preferred_language in ('hi', 'en') then p_preferred_language else 'hi' end;

  insert into public.profiles (
    id, full_name, email, phone, preferred_language, account_status,
    terms_accepted_at, privacy_accepted_at, onboarding_completed_at
  )
  values (
    p_user_id, trim(p_full_name), lower(trim(p_email)), trim(p_phone), v_lang, 'active',
    now(), now(), now()
  )
  on conflict (id) do update set
    full_name = excluded.full_name,
    email = excluded.email,
    phone = excluded.phone,
    preferred_language = excluded.preferred_language,
    onboarding_completed_at = coalesce(public.profiles.onboarding_completed_at, now());

  select fm.farm_id into v_farm_id
  from public.farm_members fm
  where fm.user_id = p_user_id and fm.role = 'owner' and fm.status = 'active'
  order by fm.created_at asc
  limit 1;

  if v_farm_id is null then
    insert into public.farms (name, created_by, currency_code, timezone, status)
    values (trim(p_farm_name), p_user_id, 'INR', 'Asia/Kolkata', 'active')
    returning id into v_farm_id;

    insert into public.farm_members (farm_id, user_id, role, status)
    values (v_farm_id, p_user_id, 'owner', 'active');

    begin
      insert into public.accounts (farm_id, name, account_type, opening_balance_paise)
      values
        (v_farm_id, 'Cash / नकद', 'cash', 0),
        (v_farm_id, 'Bank / बैंक', 'bank', 0),
        (v_farm_id, 'UPI / यूपीआई', 'upi', 0)
      on conflict do nothing;
    exception
      when undefined_table then
        null; -- Migration 003 not applied yet; onboarding still completes cleanly
    end;

    insert into public.audit_logs (farm_id, actor_user_id, actor_role, action, resource_type, resource_id, metadata)
    values (
      v_farm_id, p_user_id, 'owner', 'farmer.onboarded', 'farm', v_farm_id::text,
      jsonb_build_object('farm_name', trim(p_farm_name))
    );
  end if;

  return v_farm_id;
end;
$$;

revoke all on function public.check_and_record_rate_limit(text, text, integer, integer) from public, anon, authenticated;
revoke all on function public.onboard_farmer_account(uuid, text, text, text, text, text) from public, anon, authenticated;
grant execute on function public.check_and_record_rate_limit(text, text, integer, integer) to service_role;
grant execute on function public.onboard_farmer_account(uuid, text, text, text, text, text) to service_role;
