-- RK Engineering ERP — 0004: org_settings + ledger_categories
-- Spec: RK_ERP_MASTER_SPEC.md §4.6, §4.10
--
-- Pulled ahead of the rest of the ledger module (Phase 1) because the
-- Phase 0 seed script needs real tables to seed org defaults and the
-- ledger category list into.

create table public.org_settings (
  id int primary key default 1 check (id = 1),
  org_name text not null default 'RK Engineering',
  org_phone text,
  org_address text,
  org_logo_url text,
  currency text not null default 'PKR',
  min_wage_floor numeric(12, 2) not null default 40700,
  default_standard_days int not null default 26,
  default_overtime_multiplier numeric(3, 2) not null default 1.5,
  week_start int not null default 1,
  holidays jsonb not null default '[]'::jsonb,
  amount_typo_threshold numeric(12, 2) not null default 500000,
  invoice_footer text,
  updated_by uuid references public.profiles (id),
  updated_at timestamptz not null default now()
);

create trigger set_updated_at
  before update on public.org_settings
  for each row
  execute function public.set_updated_at ();

create trigger audit_org_settings
  after insert or update or delete on public.org_settings
  for each row
  execute function public.audit_trigger_fn ();

create table public.ledger_categories (
  id uuid primary key default gen_random_uuid (),
  name text not null unique,
  name_ur text,
  kind text not null check (kind in ('expense', 'income', 'both')),
  color text not null default '#64748b',
  icon text,
  is_system boolean not null default false,
  sort_order int not null default 100,
  deleted_at timestamptz
);

create trigger audit_ledger_categories
  after insert or update or delete on public.ledger_categories
  for each row
  execute function public.audit_trigger_fn ();

alter table public.org_settings enable row level security;
alter table public.ledger_categories enable row level security;

grant select, update on public.org_settings to authenticated;
grant select, insert, update on public.ledger_categories to authenticated;

create policy "org_settings: any authenticated user reads"
  on public.org_settings for select
  to authenticated
  using (true);

create policy "org_settings: settings.manage writes"
  on public.org_settings for update
  to authenticated
  using (public.authorize ('settings.manage'))
  with check (public.authorize ('settings.manage'));

create policy "ledger_categories: any authenticated user reads"
  on public.ledger_categories for select
  to authenticated
  using (deleted_at is null);

create policy "ledger_categories: settings.manage writes"
  on public.ledger_categories for insert
  to authenticated
  with check (public.authorize ('settings.manage'));

create policy "ledger_categories: settings.manage updates"
  on public.ledger_categories for update
  to authenticated
  using (public.authorize ('settings.manage'))
  with check (public.authorize ('settings.manage'));

-- Seed the single settings row with spec defaults.
insert into public.org_settings (id) values (1);

-- Seed categories (spec §4.6): Raw Material, Workshop Consumables, ... System
-- categories (marked *) are locked from deletion in the UI, not the DB.
insert into public.ledger_categories (name, kind, is_system, sort_order, color, icon) values
  ('Raw Material (Steel/Iron)', 'expense', false, 10, '#64748b', 'package'),
  ('Workshop Consumables', 'expense', false, 20, '#64748b', 'wrench'),
  ('Electricity', 'expense', false, 30, '#eda01d', 'zap'),
  ('Fuel', 'expense', false, 40, '#b8572e', 'fuel'),
  ('Rent', 'expense', false, 50, '#64748b', 'building'),
  ('Salaries', 'expense', true, 60, '#1a5c3a', 'users'),
  ('Employee Advances', 'expense', true, 70, '#1a5c3a', 'hand-coins'),
  ('Advance Recovery', 'income', true, 80, '#1a5c3a', 'undo-2'),
  ('Transport', 'expense', false, 90, '#64748b', 'truck'),
  ('Food/Mess', 'expense', false, 100, '#64748b', 'utensils'),
  ('Repairs & Maintenance', 'expense', false, 110, '#b8572e', 'hammer'),
  ('Marketing', 'expense', false, 120, '#eda01d', 'megaphone'),
  ('Misc Expense', 'expense', false, 130, '#64748b', 'ellipsis'),
  ('Product Sale', 'income', true, 140, '#1a5c3a', 'shopping-cart'),
  ('Service Income', 'income', false, 150, '#1a5c3a', 'briefcase'),
  ('Other Income', 'income', false, 160, '#64748b', 'plus-circle');
