-- =============================================================================
-- Smart Dairy Manager — Migration 003: Full Multi-Tenant Domain Schema & Storage
-- =============================================================================
-- Establishes all farm-scoped domain tables required across Phases 1–5 so
-- dashboards query real PostgreSQL tables (never fabricated data) and all
-- future phases build directly on normalized, RLS-protected tables.
--
-- Money convention: BIGINT paise (₹1 = 100 paise).
-- Quantity convention: NUMERIC(10,3) (litres / kg / quintal).
-- Financial history: Append-only ledger_entries; reversals instead of overwrites.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Milk records
-- -----------------------------------------------------------------------------
create table if not exists public.milk_records (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id) on delete restrict,
  animal_id uuid references public.animals(id) on delete restrict, -- null = bulk herd total
  record_date date not null,
  session text not null check (session in ('morning', 'evening')),
  quantity_litres numeric(10,3) not null check (quantity_litres >= 0),
  fat_percent numeric(4,2) check (fat_percent is null or (fat_percent >= 0 and fat_percent <= 15)),
  snf_percent numeric(4,2) check (snf_percent is null or (snf_percent >= 0 and snf_percent <= 15)),
  notes text,
  idempotency_key text,
  recorded_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists idx_milk_unique_animal_session
  on public.milk_records (farm_id, animal_id, record_date, session) where animal_id is not null;
create unique index if not exists idx_milk_unique_bulk_session
  on public.milk_records (farm_id, record_date, session) where animal_id is null;
create unique index if not exists idx_milk_idempotency
  on public.milk_records (farm_id, idempotency_key) where idempotency_key is not null;
create index if not exists idx_milk_farm_date on public.milk_records (farm_id, record_date desc);

-- -----------------------------------------------------------------------------
-- 2. Customers, milk deliveries, and customer payments
-- -----------------------------------------------------------------------------
create table if not exists public.customers (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id) on delete restrict,
  name text not null check (char_length(trim(name)) >= 1),
  phone text,
  address text,
  milk_price_paise_per_litre bigint not null default 0 check (milk_price_paise_per_litre >= 0),
  delivery_frequency text not null default 'daily' check (delivery_frequency in ('daily', 'morning', 'evening', 'alternate', 'custom')),
  opening_balance_paise bigint not null default 0, -- positive = customer owes farm, negative = advance
  is_active boolean not null default true,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_customers_farm on public.customers (farm_id, is_active);

create table if not exists public.milk_deliveries (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id) on delete restrict,
  customer_id uuid not null references public.customers(id) on delete restrict,
  delivery_date date not null,
  session text not null check (session in ('morning', 'evening')),
  quantity_litres numeric(10,3) not null check (quantity_litres >= 0),
  rate_paise_per_litre bigint not null check (rate_paise_per_litre >= 0),
  total_amount_paise bigint not null check (total_amount_paise >= 0),
  notes text,
  idempotency_key text,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  unique (farm_id, customer_id, delivery_date, session)
);

create unique index if not exists idx_deliveries_idempotency
  on public.milk_deliveries (farm_id, idempotency_key) where idempotency_key is not null;
create index if not exists idx_deliveries_farm_date on public.milk_deliveries (farm_id, delivery_date desc);

create table if not exists public.customer_payments (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id) on delete restrict,
  customer_id uuid not null references public.customers(id) on delete restrict,
  payment_date date not null,
  amount_paise bigint not null check (amount_paise > 0),
  payment_type text not null check (payment_type in ('full', 'partial', 'advance')),
  payment_mode text not null check (payment_mode in ('cash', 'upi', 'bank', 'other')),
  reference_no text,
  notes text,
  idempotency_key text,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);

create unique index if not exists idx_cust_payments_idempotency
  on public.customer_payments (farm_id, idempotency_key) where idempotency_key is not null;
create index if not exists idx_cust_payments_farm_date on public.customer_payments (farm_id, payment_date desc);

-- -----------------------------------------------------------------------------
-- 3. Accounts, income, expenses & immutable ledger
-- -----------------------------------------------------------------------------
create table if not exists public.accounts (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id) on delete restrict,
  name text not null,
  account_type text not null check (account_type in ('cash', 'bank', 'upi', 'other')),
  opening_balance_paise bigint not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (farm_id, name)
);

create table if not exists public.income_entries (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id) on delete restrict,
  account_id uuid references public.accounts(id) on delete restrict,
  entry_date date not null,
  category text not null check (category in ('milk_sale', 'animal_sale', 'calf_sale', 'dung_sale', 'manure_sale', 'other')),
  amount_paise bigint not null check (amount_paise > 0),
  payment_mode text not null default 'cash' check (payment_mode in ('cash', 'upi', 'bank', 'credit', 'other')),
  customer_id uuid references public.customers(id) on delete restrict,
  animal_id uuid references public.animals(id) on delete restrict,
  description text,
  is_reversed boolean not null default false,
  reverses_id uuid references public.income_entries(id),
  idempotency_key text,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);

create index if not exists idx_income_farm_date on public.income_entries (farm_id, entry_date desc);

create table if not exists public.expense_entries (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id) on delete restrict,
  account_id uuid references public.accounts(id) on delete restrict,
  entry_date date not null,
  category text not null check (category in (
    'green_fodder', 'dry_fodder', 'animal_feed', 'medicines', 'veterinary',
    'labour', 'electricity', 'water', 'transportation', 'animal_purchase',
    'equipment_maintenance', 'owner_withdrawal', 'other'
  )),
  amount_paise bigint not null check (amount_paise > 0),
  payment_mode text not null default 'cash' check (payment_mode in ('cash', 'upi', 'bank', 'credit', 'other')),
  animal_id uuid references public.animals(id) on delete restrict,
  description text,
  is_reversed boolean not null default false,
  reverses_id uuid references public.expense_entries(id),
  idempotency_key text,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);

create index if not exists idx_expense_farm_date on public.expense_entries (farm_id, entry_date desc);

create table if not exists public.ledger_entries (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id) on delete restrict,
  account_id uuid references public.accounts(id) on delete restrict,
  entry_date date not null,
  direction text not null check (direction in ('debit', 'credit')),
  entry_kind text not null check (entry_kind in (
    'income', 'expense', 'customer_payment', 'supplier_payment',
    'loan_disbursement', 'loan_repayment', 'advance', 'owner_withdrawal', 'reversal', 'adjustment'
  )),
  amount_paise bigint not null check (amount_paise > 0),
  source_table text,
  source_id uuid,
  reverses_entry_id uuid references public.ledger_entries(id),
  notes text,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);

create index if not exists idx_ledger_farm_date on public.ledger_entries (farm_id, entry_date desc);

-- Ledger entries are immutable: corrections must use reversal/adjustment entries
create or replace function public.prevent_ledger_mutation()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'ledger_entries is immutable; use reversal or adjustment entries instead';
end;
$$;

drop trigger if exists trg_ledger_immutable on public.ledger_entries;
create trigger trg_ledger_immutable
  before update or delete on public.ledger_entries
  for each row execute function public.prevent_ledger_mutation();

-- -----------------------------------------------------------------------------
-- 4. Suppliers, loans & loan transactions
-- -----------------------------------------------------------------------------
create table if not exists public.suppliers (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id) on delete restrict,
  name text not null,
  phone text,
  address text,
  category text,
  opening_balance_paise bigint not null default 0,
  is_active boolean not null default true,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.supplier_payments (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id) on delete restrict,
  supplier_id uuid not null references public.suppliers(id) on delete restrict,
  payment_date date not null,
  amount_paise bigint not null check (amount_paise > 0),
  payment_mode text not null check (payment_mode in ('cash', 'upi', 'bank', 'other')),
  reference_no text,
  notes text,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);

create table if not exists public.loans (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id) on delete restrict,
  lender_name text not null,
  principal_paise bigint not null check (principal_paise > 0),
  interest_rate_percent numeric(6,3) not null default 0 check (interest_rate_percent >= 0),
  emi_paise bigint check (emi_paise is null or emi_paise >= 0),
  start_date date not null,
  end_date date,
  status text not null default 'active' check (status in ('active', 'closed', 'defaulted')),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.loan_transactions (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id) on delete restrict,
  loan_id uuid not null references public.loans(id) on delete restrict,
  transaction_date date not null,
  transaction_type text not null check (transaction_type in ('disbursement', 'principal_repayment', 'interest_payment', 'emi')),
  principal_paise bigint not null default 0 check (principal_paise >= 0),
  interest_paise bigint not null default 0 check (interest_paise >= 0),
  total_paise bigint not null check (total_paise > 0),
  payment_mode text not null check (payment_mode in ('cash', 'upi', 'bank', 'other')),
  notes text,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- 5. Health, vaccinations, breeding, pregnancy & calving
-- -----------------------------------------------------------------------------
create table if not exists public.health_records (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id) on delete restrict,
  animal_id uuid not null references public.animals(id) on delete restrict,
  record_date date not null,
  record_type text not null check (record_type in ('illness', 'treatment', 'deworming', 'vet_visit', 'other')),
  symptoms text,
  treatment_given text,
  medicine_name text,
  vet_name text,
  cost_paise bigint not null default 0 check (cost_paise >= 0),
  follow_up_date date,
  notes text,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);

create table if not exists public.vaccinations (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id) on delete restrict,
  animal_id uuid not null references public.animals(id) on delete restrict,
  vaccine_name text not null,
  given_date date not null,
  next_due_date date,
  administered_by text,
  cost_paise bigint not null default 0 check (cost_paise >= 0),
  notes text,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);

create index if not exists idx_vaccinations_due on public.vaccinations (farm_id, next_due_date);

create table if not exists public.breeding_records (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id) on delete restrict,
  animal_id uuid not null references public.animals(id) on delete restrict,
  crossing_date date not null,
  method text not null check (method in ('natural', 'ai')),
  attempt_number integer not null default 1 check (attempt_number >= 1),
  bull_or_semen_details text,
  technician_or_vet text,
  outcome text not null default 'pending' check (outcome in ('pending', 'confirmed_pregnant', 'failed', 'cancelled')),
  notes text,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_breeding_farm_animal on public.breeding_records (farm_id, animal_id, crossing_date desc);

create table if not exists public.pregnancy_records (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id) on delete restrict,
  animal_id uuid not null references public.animals(id) on delete restrict,
  confirmed_breeding_id uuid not null references public.breeding_records(id) on delete restrict,
  confirmation_date date not null,
  vet_notes text,
  earliest_expected_calving date not null, -- calendar months: cow +9, buffalo +10
  latest_expected_calving date not null,   -- earliest + 10 days
  original_earliest_calving date not null,
  original_latest_calving date not null,
  prediction_override_reason text,
  status text not null default 'active' check (status in ('active', 'calved', 'loss', 'false_positive')),
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_pregnancy_expected on public.pregnancy_records (farm_id, status, earliest_expected_calving);

create table if not exists public.calving_records (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id) on delete restrict,
  mother_animal_id uuid not null references public.animals(id) on delete restrict,
  pregnancy_id uuid references public.pregnancy_records(id) on delete restrict,
  calf_animal_id uuid references public.animals(id) on delete set null,
  actual_calving_date date not null,
  outcome text not null check (outcome in ('live_birth', 'twins', 'stillbirth', 'abortion', 'other')),
  calf_gender text check (calf_gender in ('male', 'female', 'unknown')),
  calf_name text,
  calf_weight_kg numeric(6,2) check (calf_weight_kg is null or calf_weight_kg >= 0),
  calf_health text,
  vet_assistance boolean not null default false,
  notes text,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- 6. Feed inventory
-- -----------------------------------------------------------------------------
create table if not exists public.feed_inventory (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id) on delete restrict,
  item_name text not null,
  unit text not null check (unit in ('kg', 'quintal', 'gram', 'litre', 'bundle', 'bag')),
  current_stock numeric(12,3) not null default 0 check (current_stock >= 0),
  low_stock_threshold numeric(12,3) not null default 0 check (low_stock_threshold >= 0),
  last_unit_price_paise bigint not null default 0 check (last_unit_price_paise >= 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (farm_id, item_name)
);

create table if not exists public.feed_purchases (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id) on delete restrict,
  feed_item_id uuid not null references public.feed_inventory(id) on delete restrict,
  supplier_id uuid references public.suppliers(id) on delete restrict,
  purchase_date date not null,
  quantity numeric(12,3) not null check (quantity > 0),
  unit_price_paise bigint not null check (unit_price_paise >= 0),
  total_price_paise bigint not null check (total_price_paise >= 0),
  notes text,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);

create table if not exists public.feed_consumption (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id) on delete restrict,
  feed_item_id uuid not null references public.feed_inventory(id) on delete restrict,
  consumption_date date not null,
  quantity numeric(12,3) not null check (quantity > 0),
  notes text,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- 7. Employees, attendance & salaries
-- -----------------------------------------------------------------------------
create table if not exists public.employees (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id) on delete restrict,
  name text not null,
  phone text,
  joining_date date not null default current_date,
  monthly_salary_paise bigint not null default 0 check (monthly_salary_paise >= 0),
  status text not null default 'active' check (status in ('active', 'inactive', 'left')),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.attendance (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id) on delete restrict,
  employee_id uuid not null references public.employees(id) on delete restrict,
  attendance_date date not null,
  status text not null check (status in ('present', 'absent', 'half_day', 'leave')),
  notes text,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  unique (farm_id, employee_id, attendance_date)
);

create table if not exists public.salary_records (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id) on delete restrict,
  employee_id uuid not null references public.employees(id) on delete restrict,
  record_date date not null,
  record_type text not null check (record_type in ('salary', 'advance', 'deduction', 'bonus')),
  amount_paise bigint not null check (amount_paise > 0),
  payment_mode text not null default 'cash' check (payment_mode in ('cash', 'upi', 'bank', 'other')),
  notes text,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- 8. Reminders, notifications & attachments
-- -----------------------------------------------------------------------------
create table if not exists public.reminders (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id) on delete cascade,
  reminder_type text not null check (reminder_type in (
    'vaccination', 'deworming', 'breeding', 'pregnancy_check',
    'calving', 'customer_payment', 'supplier_payment', 'feed_stock', 'salary', 'custom'
  )),
  title text not null,
  message text,
  due_date date not null,
  status text not null default 'pending' check (status in ('pending', 'done', 'dismissed')),
  related_entity_type text,
  related_entity_id uuid,
  dedupe_key text,
  created_at timestamptz not null default now()
);

create unique index if not exists idx_reminders_dedupe
  on public.reminders (farm_id, dedupe_key) where dedupe_key is not null;
create index if not exists idx_reminders_due on public.reminders (farm_id, status, due_date);

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id) on delete cascade,
  user_id uuid references auth.users(id) on delete cascade,
  channel text not null default 'in_app' check (channel in ('in_app', 'email', 'sms', 'whatsapp')),
  title text not null,
  body text not null,
  is_read boolean not null default false,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_notifications_user on public.notifications (user_id, is_read, created_at desc);

create table if not exists public.attachments (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id) on delete restrict,
  bucket_name text not null default 'animal-photos',
  object_path text not null,
  mime_type text not null,
  size_bytes bigint not null check (size_bytes > 0 and size_bytes <= 10485760),
  related_entity_type text,
  related_entity_id uuid,
  uploaded_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- 9. Enable RLS & apply strict farm-scoped policies on ALL domain tables
-- -----------------------------------------------------------------------------
do $$
declare
  t text;
  domain_tables text[] := array[
    'milk_records', 'customers', 'milk_deliveries', 'customer_payments',
    'accounts', 'income_entries', 'expense_entries', 'ledger_entries',
    'suppliers', 'supplier_payments', 'loans', 'loan_transactions',
    'health_records', 'vaccinations', 'breeding_records', 'pregnancy_records',
    'calving_records', 'feed_inventory', 'feed_purchases', 'feed_consumption',
    'employees', 'attendance', 'salary_records', 'reminders', 'notifications',
    'attachments'
  ];
begin
  foreach t in array domain_tables loop
    execute format('alter table public.%I enable row level security;', t);
    execute format('revoke all on public.%I from public, anon;', t);
    execute format('revoke delete on public.%I from authenticated;', t);
    execute format('grant select, insert, update on public.%I to authenticated;', t);

    execute format('drop policy if exists "farm members select" on public.%I;', t);
    execute format(
      'create policy "farm members select" on public.%I for select to authenticated using (public.is_farm_member(farm_id));',
      t
    );

    execute format('drop policy if exists "farm writers insert" on public.%I;', t);
    execute format(
      'create policy "farm writers insert" on public.%I for insert to authenticated with check (public.has_farm_role(farm_id, array[''owner'', ''manager'', ''worker'']));',
      t
    );

    if t <> 'ledger_entries' then
      execute format('drop policy if exists "farm managers update" on public.%I;', t);
      execute format(
        'create policy "farm managers update" on public.%I for update to authenticated using (public.has_farm_role(farm_id, array[''owner'', ''manager''])) with check (public.has_farm_role(farm_id, array[''owner'', ''manager'']));',
        t
      );
    end if;
  end loop;
end $$;

-- Extra guard: ledger_entries is insert-only for owners/managers (no updates/deletes)
revoke update, delete on public.ledger_entries from authenticated;
drop policy if exists "farm writers insert" on public.ledger_entries;
create policy "farm managers insert ledger" on public.ledger_entries
  for insert to authenticated
  with check (public.has_farm_role(farm_id, array['owner', 'manager']));

-- -----------------------------------------------------------------------------
-- 10. Private Storage Bucket for animal photos & farm documents
--     Path convention: {farm_id}/{entity_id}/{filename}
-- -----------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'animal-photos',
  'animal-photos',
  false,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do nothing;

drop policy if exists "farm members can view animal photos" on storage.objects;
create policy "farm members can view animal photos"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'animal-photos'
    and public.is_farm_member(
      case
        when (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
        then ((storage.foldername(name))[1])::uuid
        else null
      end
    )
  );

drop policy if exists "farm managers can upload animal photos" on storage.objects;
create policy "farm managers can upload animal photos"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'animal-photos'
    and public.has_farm_role(
      case
        when (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
        then ((storage.foldername(name))[1])::uuid
        else null
      end,
      array['owner', 'manager', 'worker']
    )
  );

drop policy if exists "farm managers can update animal photos" on storage.objects;
create policy "farm managers can update animal photos"
  on storage.objects for update to authenticated
  using (
    bucket_id = 'animal-photos'
    and public.has_farm_role(
      case
        when (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
        then ((storage.foldername(name))[1])::uuid
        else null
      end,
      array['owner', 'manager']
    )
  );
