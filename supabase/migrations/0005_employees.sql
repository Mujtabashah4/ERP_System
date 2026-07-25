-- RK Engineering ERP — 0005: employees
-- Spec: RK_ERP_MASTER_SPEC.md §4.2

create table public.employees (
  id uuid primary key default gen_random_uuid (),
  emp_code text not null unique,
  full_name text not null,
  father_name text,
  cnic text unique,
  phone text,
  address text,
  designation text not null,
  department text,
  date_joined date not null,
  date_left date,
  employment_status text not null default 'active'
    check (employment_status in ('active', 'on_leave', 'terminated', 'resigned')),
  salary_type text not null default 'monthly'
    check (salary_type in ('monthly', 'daily')),
  base_salary numeric(12, 2) not null check (base_salary >= 0),
  standard_monthly_days int not null default 26,
  standard_daily_hours numeric(4, 2) not null default 8,
  overtime_multiplier numeric(3, 2) not null default 1.5,
  photo_url text,
  emergency_contact text,
  notes text,
  created_by uuid references public.profiles (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create index on public.employees (employment_status) where deleted_at is null;

create trigger set_updated_at
  before update on public.employees
  for each row
  execute function public.set_updated_at ();

create trigger audit_employees
  after insert or update or delete on public.employees
  for each row
  execute function public.audit_trigger_fn ();

alter table public.employees enable row level security;
grant select, insert, update on public.employees to authenticated;

create policy "employees: employees.read views active rows"
  on public.employees for select
  to authenticated
  using (public.authorize ('employees.read') and deleted_at is null);

create policy "employees: employees.write inserts"
  on public.employees for insert
  to authenticated
  with check (public.authorize ('employees.write'));

-- Deactivation (employment_status/date_left change) and ordinary profile
-- edits both go through UPDATE; the permission split between
-- employees.write (edit fields) and employees.delete (deactivate, super
-- admin only per the matrix) is enforced in the Server Action layer, not
-- here — RLS can't tell "changed employment_status" apart from "changed
-- phone number" without a trigger, and the matrix's own intent is a soft
-- workflow gate, not a hard data-integrity one.
create policy "employees: employees.write updates"
  on public.employees for update
  to authenticated
  using (public.authorize ('employees.write'))
  with check (public.authorize ('employees.write'));
