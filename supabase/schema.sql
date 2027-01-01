-- Smart Dairy Manager: Phase 1 database foundation
-- Apply in a fresh Supabase project after reviewing this migration.
create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  phone text,
  preferred_language text not null default 'hi' check (preferred_language in ('hi','en')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.farms (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  created_by uuid not null references auth.users(id),
  currency_code text not null default 'INR' check (currency_code = 'INR'),
  timezone text not null default 'Asia/Kolkata',
  created_at timestamptz not null default now(),
  archived_at timestamptz
);

create table if not exists public.farm_members (
  farm_id uuid not null references public.farms(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'owner' check (role in ('owner','manager','worker','viewer')),
  created_at timestamptz not null default now(),
  primary key (farm_id, user_id)
);

-- Admin roles are not self-service. Provision only through trusted server/admin tooling.
create table if not exists public.admin_roles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null check (role in ('super_admin','support_admin')),
  created_at timestamptz not null default now()
);

create table if not exists public.animals (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id) on delete cascade,
  animal_code text not null,
  name text,
  animal_type text not null check (animal_type in ('cow','buffalo','calf','other')),
  breed text,
  date_of_birth date,
  estimated_age_months integer check (estimated_age_months is null or estimated_age_months >= 0),
  purchase_date date,
  purchase_price_paise bigint check (purchase_price_paise is null or purchase_price_paise >= 0),
  status text not null default 'active' check (status in ('active','sold','deceased','archived')),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (farm_id, animal_code)
);

create index if not exists idx_farm_members_user on public.farm_members(user_id);
create index if not exists idx_animals_farm_status on public.animals(farm_id, status);
create index if not exists idx_farms_created_by on public.farms(created_by);

create or replace function public.is_farm_member(target_farm_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.farm_members fm
    where fm.farm_id = target_farm_id and fm.user_id = (select auth.uid())
  );
$$;

revoke all on function public.is_farm_member(uuid) from public;
grant execute on function public.is_farm_member(uuid) to authenticated;

alter table public.profiles enable row level security;
alter table public.farms enable row level security;
alter table public.farm_members enable row level security;
alter table public.admin_roles enable row level security;
alter table public.animals enable row level security;

create policy "profile owner can read own profile"
on public.profiles for select to authenticated
using (id = (select auth.uid()));

create policy "profile owner can insert own profile"
on public.profiles for insert to authenticated
with check (id = (select auth.uid()));

create policy "profile owner can update own profile"
on public.profiles for update to authenticated
using (id = (select auth.uid()))
with check (id = (select auth.uid()));

create policy "farm members can read their farms"
on public.farms for select to authenticated
using (public.is_farm_member(id));

create policy "authenticated user can create farm as self"
on public.farms for insert to authenticated
with check (created_by = (select auth.uid()));

create policy "farm members can read membership"
on public.farm_members for select to authenticated
using (user_id = (select auth.uid()) or public.is_farm_member(farm_id));

create policy "farm creator can add self as owner"
on public.farm_members for insert to authenticated
with check (
  user_id = (select auth.uid())
  and role = 'owner'
  and exists (select 1 from public.farms f where f.id = farm_id and f.created_by = (select auth.uid()))
);

create policy "admin can read own admin role"
on public.admin_roles for select to authenticated
using (user_id = (select auth.uid()));

create policy "farm members can read animals"
on public.animals for select to authenticated
using (public.is_farm_member(farm_id));

create policy "farm owners and managers can add animals"
on public.animals for insert to authenticated
with check (
  exists (
    select 1 from public.farm_members fm
    where fm.farm_id = animals.farm_id
      and fm.user_id = (select auth.uid())
      and fm.role in ('owner','manager')
  )
);

create policy "farm owners and managers can update animals"
on public.animals for update to authenticated
using (
  exists (
    select 1 from public.farm_members fm
    where fm.farm_id = animals.farm_id
      and fm.user_id = (select auth.uid())
      and fm.role in ('owner','manager')
  )
)
with check (
  exists (
    select 1 from public.farm_members fm
    where fm.farm_id = animals.farm_id
      and fm.user_id = (select auth.uid())
      and fm.role in ('owner','manager')
  )
);

-- No public or farmer policies for admin_roles INSERT/UPDATE/DELETE.
-- Provision admin roles only with trusted service-side tooling.
