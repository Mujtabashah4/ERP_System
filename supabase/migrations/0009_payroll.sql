-- RK Engineering ERP — 0009: payroll (salary_runs, salary_adjustments, the settlement cascade)
-- Spec: RK_ERP_MASTER_SPEC.md §4.4, §4.4.1
--
-- Design note on where the money math lives: attendance summarization,
-- salary calculation, and loan-repayment allocation are pure, 100%-branch-
-- tested TypeScript (lib/payroll/) — spec §7.3 wants that math unit
-- tested, which means it can't live only in SQL. The Server Action computes
-- every number, then calls finalize_payroll_month() with the already-
-- computed values so the multi-table WRITE still happens atomically in one
-- transaction. Loan repayment amounts are inserted as plain
-- loan_repayments rows, which reuses the existing apply_loan_repayment
-- trigger from the Loans migration — no duplicated decrement logic.
--
-- "Snapshot" immutability (spec: "future edits to the employee record can
-- never change past payroll") comes from the RLS UPDATE policy only
-- allowing writes while status='draft', not from a separate copy step —
-- draft generation always overwrites the snapshot fields with current
-- employee data; the moment a run is finalized, direct client updates to
-- it are simply no longer possible.

create table public.salary_runs (
  id uuid primary key default gen_random_uuid (),
  employee_id uuid not null references public.employees (id),
  period_month date not null, -- always the first of the month
  base_salary_snapshot numeric(12, 2) not null,
  salary_type_snapshot text not null,
  standard_days_snapshot int not null,
  days_present numeric(5, 2) not null,
  days_paid_leave numeric(5, 2) not null,
  days_unpaid numeric(5, 2) not null,
  overtime_hours numeric(6, 2) not null,
  earned_base numeric(12, 2) not null,
  overtime_amount numeric(12, 2) not null,
  bonus_total numeric(12, 2) not null default 0,
  deduction_total numeric(12, 2) not null default 0,
  loan_repayment numeric(12, 2) not null default 0,
  net_pay numeric(12, 2) not null,
  status text not null default 'draft'
    check (status in ('draft', 'finalized', 'paid', 'voided')),
  finalized_by uuid references public.profiles (id),
  finalized_at timestamptz,
  paid_at timestamptz,
  payment_method text check (payment_method in ('cash', 'bank', 'jazzcash', 'easypaisa', 'cheque')),
  void_reason text,
  created_by uuid references public.profiles (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (employee_id, period_month)
);

create index on public.salary_runs (period_month);
create index on public.salary_runs (employee_id);

create table public.salary_adjustments (
  id uuid primary key default gen_random_uuid (),
  salary_run_id uuid not null references public.salary_runs (id) on delete cascade,
  kind text not null check (kind in ('bonus', 'deduction')),
  label text not null,
  amount numeric(12, 2) not null check (amount > 0),
  created_by uuid references public.profiles (id),
  created_at timestamptz not null default now()
);

create index on public.salary_adjustments (salary_run_id);

-- Deferred from the Loans migration: salary_runs didn't exist yet then.
alter table public.loan_repayments
  add constraint loan_repayments_salary_run_id_fkey
  foreign key (salary_run_id) references public.salary_runs (id);

create trigger set_updated_at
  before update on public.salary_runs
  for each row
  execute function public.set_updated_at ();

create trigger audit_salary_runs
  after insert or update or delete on public.salary_runs
  for each row
  execute function public.audit_trigger_fn ();

create trigger audit_salary_adjustments
  after insert or update or delete on public.salary_adjustments
  for each row
  execute function public.audit_trigger_fn ();

-- Deferred from the Attendance migration: blocks edits once a month is
-- finalized for that employee. Hard block, no override — spec §4.3: "must
-- void the payroll run first (super admin only [to void])", not "super
-- admin can edit anyway."
create or replace function public.enforce_attendance_lock ()
returns trigger
language plpgsql
as $$
declare
  v_locked boolean;
begin
  select exists (
    select 1 from public.salary_runs sr
    where sr.employee_id = new.employee_id
      and sr.period_month = date_trunc('month', new.att_date)::date
      and sr.status in ('finalized', 'paid')
  ) into v_locked;

  if v_locked then
    raise exception 'Attendance for this month is locked by a finalized payroll run. Void the run first.';
  end if;

  return new;
end;
$$;

create trigger attendance_lock
  before insert or update on public.attendance
  for each row
  execute function public.enforce_attendance_lock ();

-- The settlement cascade's FINALIZE step. Takes already-computed numbers
-- (from lib/payroll/ via the Server Action) and writes them atomically:
-- one salary_runs row per employee, one loan_repayments row per loan
-- allocation (which itself decrements loans.outstanding via the existing
-- trigger). p_runs shape per element:
--   { employee_id, base_salary_snapshot, salary_type_snapshot,
--     standard_days_snapshot, days_present, days_paid_leave, days_unpaid,
--     overtime_hours, earned_base, overtime_amount, bonus_total,
--     deduction_total, loan_repayment, net_pay,
--     loan_allocations: [{ loan_id, amount }] }
create or replace function public.finalize_payroll_month (p_period_month date, p_runs jsonb)
returns void
language plpgsql
security definer set search_path = public
as $$
declare
  v_run jsonb;
  v_allocation jsonb;
  v_salary_run_id uuid;
begin
  if not public.authorize ('payroll.finalize') then
    raise exception 'payroll.finalize permission required';
  end if;

  for v_run in select * from jsonb_array_elements(p_runs)
  loop
    if (v_run ->> 'net_pay')::numeric < 0 then
      raise exception 'Employee % has negative net pay — fix before finalizing', v_run ->> 'employee_id';
    end if;

    insert into public.salary_runs (
      employee_id, period_month, base_salary_snapshot, salary_type_snapshot,
      standard_days_snapshot, days_present, days_paid_leave, days_unpaid,
      overtime_hours, earned_base, overtime_amount, bonus_total, deduction_total,
      loan_repayment, net_pay, status, finalized_by, finalized_at, created_by
    ) values (
      (v_run ->> 'employee_id')::uuid, p_period_month, (v_run ->> 'base_salary_snapshot')::numeric,
      v_run ->> 'salary_type_snapshot', (v_run ->> 'standard_days_snapshot')::int,
      (v_run ->> 'days_present')::numeric, (v_run ->> 'days_paid_leave')::numeric,
      (v_run ->> 'days_unpaid')::numeric, (v_run ->> 'overtime_hours')::numeric,
      (v_run ->> 'earned_base')::numeric, (v_run ->> 'overtime_amount')::numeric,
      (v_run ->> 'bonus_total')::numeric, (v_run ->> 'deduction_total')::numeric,
      (v_run ->> 'loan_repayment')::numeric, (v_run ->> 'net_pay')::numeric,
      'finalized', (select auth.uid ()), now(), (select auth.uid ())
    )
    on conflict (employee_id, period_month) do update set
      base_salary_snapshot = excluded.base_salary_snapshot,
      salary_type_snapshot = excluded.salary_type_snapshot,
      standard_days_snapshot = excluded.standard_days_snapshot,
      days_present = excluded.days_present,
      days_paid_leave = excluded.days_paid_leave,
      days_unpaid = excluded.days_unpaid,
      overtime_hours = excluded.overtime_hours,
      earned_base = excluded.earned_base,
      overtime_amount = excluded.overtime_amount,
      bonus_total = excluded.bonus_total,
      deduction_total = excluded.deduction_total,
      loan_repayment = excluded.loan_repayment,
      net_pay = excluded.net_pay,
      status = 'finalized',
      finalized_by = (select auth.uid ()),
      finalized_at = now()
    where salary_runs.status = 'draft'
    returning id into v_salary_run_id;

    if v_salary_run_id is null then
      raise exception 'Salary run for employee % / % is not in draft status — cannot finalize', v_run ->> 'employee_id', p_period_month;
    end if;

    for v_allocation in select * from jsonb_array_elements(coalesce(v_run -> 'loan_allocations', '[]'::jsonb))
    loop
      insert into public.loan_repayments (loan_id, salary_run_id, amount, period_month, method, recorded_by)
      values (
        (v_allocation ->> 'loan_id')::uuid, v_salary_run_id, (v_allocation ->> 'amount')::numeric,
        p_period_month, 'salary_deduction', (select auth.uid ())
      );
    end loop;
  end loop;
end;
$$;

-- MARK PAID: per-employee, spec §4.4.1. payroll.write (super_admin or
-- admin) rather than payroll.finalize — only the month-level finalize step
-- is super-admin-exclusive per spec's own wording.
create or replace function public.settle_salary (p_salary_run_id uuid, p_payment_method text, p_paid_date date)
returns void
language plpgsql
security definer set search_path = public
as $$
declare
  v_status text;
  v_net_pay numeric(12, 2);
  v_category_id uuid;
  v_employee_name text;
begin
  if not public.authorize ('payroll.write') then
    raise exception 'payroll.write permission required';
  end if;

  select status, net_pay into v_status, v_net_pay from public.salary_runs where id = p_salary_run_id;

  if v_status is null then
    raise exception 'Salary run not found';
  end if;
  if v_status != 'finalized' then
    raise exception 'Only a finalized run can be marked paid (current status: %)', v_status;
  end if;

  update public.salary_runs
  set status = 'paid', payment_method = p_payment_method, paid_at = p_paid_date
  where id = p_salary_run_id;

  select id into v_category_id from public.ledger_categories where name = 'Salaries';
  select e.full_name into v_employee_name
    from public.employees e join public.salary_runs sr on sr.employee_id = e.id
    where sr.id = p_salary_run_id;

  insert into public.ledger_entries (
    entry_date, kind, category_id, amount, party, description, payment_method, source, source_id, entered_by
  ) values (
    p_paid_date, 'expense', v_category_id, v_net_pay, v_employee_name,
    'Salary payment', p_payment_method, 'payroll', p_salary_run_id, (select auth.uid ())
  );
end;
$$;

-- VOID: mistake recovery, super admin, reason required (spec §4.4.1).
-- Reverses the loan repayments (deleting them fires the existing
-- reverse_loan_repayment trigger) and voids the linked ledger entry if the
-- run had been marked paid. Attendance unlocks itself: enforce_attendance_lock
-- only blocks while a finalized/paid row exists, and this sets status to
-- 'voided'.
create or replace function public.void_salary_run (p_salary_run_id uuid, p_reason text)
returns void
language plpgsql
security definer set search_path = public
as $$
begin
  if not public.authorize ('payroll.finalize') then
    raise exception 'payroll.finalize permission required';
  end if;

  if p_reason is null or length(trim(p_reason)) = 0 then
    raise exception 'A void reason is required';
  end if;

  delete from public.loan_repayments where salary_run_id = p_salary_run_id;

  update public.ledger_entries
  set is_voided = true, void_reason = p_reason, voided_by = (select auth.uid ())
  where source = 'payroll' and source_id = p_salary_run_id;

  update public.salary_runs
  set status = 'voided', void_reason = p_reason
  where id = p_salary_run_id;
end;
$$;

alter table public.salary_runs enable row level security;
alter table public.salary_adjustments enable row level security;

grant select, insert, update on public.salary_runs to authenticated;
grant select, insert on public.salary_adjustments to authenticated;

create policy "salary_runs: payroll.read views"
  on public.salary_runs for select
  to authenticated
  using (public.authorize ('payroll.read'));

-- Direct client writes are for draft generation/recompute only — the
-- finalize/pay/void transitions happen exclusively through the RPCs above,
-- which run as the migration-owner role and so bypass RLS entirely.
create policy "salary_runs: payroll.write inserts drafts"
  on public.salary_runs for insert
  to authenticated
  with check (public.authorize ('payroll.write') and status = 'draft');

create policy "salary_runs: payroll.write updates drafts"
  on public.salary_runs for update
  to authenticated
  using (public.authorize ('payroll.write') and status = 'draft')
  with check (public.authorize ('payroll.write') and status = 'draft');

create policy "salary_adjustments: payroll.read views"
  on public.salary_adjustments for select
  to authenticated
  using (public.authorize ('payroll.read'));

-- Bonuses/deductions can only be added while the parent run is still a
-- draft — spec: "Salary adjustments freeze with the run." No update/delete
-- policy at all: once written, an adjustment is immutable (matches the
-- "show the math" transparency principle — a correction shows up as a new
-- adjustment or a voided-and-regenerated run, never a silent edit).
create policy "salary_adjustments: payroll.write inserts while draft"
  on public.salary_adjustments for insert
  to authenticated
  with check (
    public.authorize ('payroll.write')
    and exists (
      select 1 from public.salary_runs sr
      where sr.id = salary_run_id and sr.status = 'draft'
    )
  );
