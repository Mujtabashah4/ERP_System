-- RK Engineering ERP — 0008: loans & advances
-- Spec: RK_ERP_MASTER_SPEC.md §4.5
--
-- loan_repayments.salary_run_id has no FK yet — salary_runs doesn't exist
-- until the Payroll migration, which adds the constraint via ALTER TABLE
-- (same deferred-FK pattern as attendance's finalized-month lock).

create table public.loans (
  id uuid primary key default gen_random_uuid (),
  employee_id uuid not null references public.employees (id),
  kind text not null default 'advance' check (kind in ('advance', 'loan')),
  principal numeric(12, 2) not null check (principal > 0),
  outstanding numeric(12, 2) not null,
  installment_amount numeric(12, 2) not null check (installment_amount > 0),
  start_period date not null,
  reason text,
  status text not null default 'active'
    check (status in ('active', 'paused', 'settled', 'written_off')),
  approved_by uuid not null references public.profiles (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index on public.loans (employee_id);
create index on public.loans (status) where status = 'active';

create table public.loan_repayments (
  id uuid primary key default gen_random_uuid (),
  loan_id uuid not null references public.loans (id),
  salary_run_id uuid, -- FK added by the Payroll migration once salary_runs exists
  amount numeric(12, 2) not null check (amount > 0),
  period_month date,
  method text not null default 'salary_deduction'
    check (method in ('salary_deduction', 'cash', 'bank')),
  remaining_after numeric(12, 2) not null default 0, -- always overwritten by the BEFORE INSERT trigger below
  recorded_by uuid references public.profiles (id),
  created_at timestamptz not null default now()
);

create index on public.loan_repayments (loan_id);

create trigger set_updated_at
  before update on public.loans
  for each row
  execute function public.set_updated_at ();

create trigger audit_loans
  after insert or update or delete on public.loans
  for each row
  execute function public.audit_trigger_fn ();

create trigger audit_loan_repayments
  after insert or update or delete on public.loan_repayments
  for each row
  execute function public.audit_trigger_fn ();

-- Issuing a loan/advance also creates a ledger entry (spec §4.5: "money
-- left the business, transparency preserved"). security definer so it can
-- write a source != 'manual' ledger_entries row despite the direct-client
-- RLS restriction on that table (0007_ledger_entries.sql) — it runs as the
-- migration-owner role regardless of who calls it, same as every other
-- cascade trigger in this schema.
create or replace function public.create_ledger_entry_for_loan_issue ()
returns trigger
language plpgsql
security definer set search_path = public
as $$
declare
  v_category_id uuid;
  v_employee_name text;
begin
  select id into v_category_id from public.ledger_categories where name = 'Employee Advances';
  select full_name into v_employee_name from public.employees where id = new.employee_id;

  insert into public.ledger_entries (
    entry_date, kind, category_id, amount, party, description, source, source_id, entered_by
  ) values (
    new.start_period, 'expense', v_category_id, new.principal, v_employee_name,
    case when new.kind = 'loan' then 'Loan issued' else 'Advance issued' end,
    'loan', new.id, new.approved_by
  );

  return new;
end;
$$;

create trigger loans_create_ledger_entry
  after insert on public.loans
  for each row
  execute function public.create_ledger_entry_for_loan_issue ();

-- Every repayment (salary-deduction from the settlement cascade, or a
-- manual cash/bank one recorded anytime) decrements the loan's outstanding
-- balance and auto-settles it at zero (spec §4.5). remaining_after is
-- always derived here, never trusted from client input, so it can never
-- drift from `outstanding`.
create or replace function public.apply_loan_repayment ()
returns trigger
language plpgsql
security definer set search_path = public
as $$
declare
  v_outstanding numeric(12, 2);
begin
  select outstanding into v_outstanding from public.loans where id = new.loan_id for update;

  if new.amount > v_outstanding then
    raise exception 'Repayment amount (%) exceeds outstanding balance (%)', new.amount, v_outstanding;
  end if;

  new.remaining_after := v_outstanding - new.amount;

  update public.loans
  set outstanding = new.remaining_after,
      status = case when new.remaining_after <= 0 then 'settled' else status end
  where id = new.loan_id;

  return new;
end;
$$;

create trigger loan_repayments_apply
  before insert on public.loan_repayments
  for each row
  execute function public.apply_loan_repayment ();

-- Cash/bank repayments also create a ledger income entry ("Advance
-- Recovery" per spec §4.5). Salary-deduction repayments don't get one —
-- that money never actually enters the ledger separately, it's already
-- netted into the payroll "Salaries" expense entry when the run is marked
-- paid, so a second entry here would double-count it.
create or replace function public.create_ledger_entry_for_cash_repayment ()
returns trigger
language plpgsql
security definer set search_path = public
as $$
declare
  v_category_id uuid;
  v_employee_name text;
begin
  if new.method not in ('cash', 'bank') then
    return new;
  end if;

  select id into v_category_id from public.ledger_categories where name = 'Advance Recovery';
  select full_name into v_employee_name
    from public.employees e join public.loans l on l.employee_id = e.id
    where l.id = new.loan_id;

  insert into public.ledger_entries (
    entry_date, kind, category_id, amount, party, description, payment_method, source, source_id, entered_by
  ) values (
    current_date, 'income', v_category_id, new.amount, v_employee_name,
    'Loan/advance repayment', new.method, 'loan', new.loan_id, new.recorded_by
  );

  return new;
end;
$$;

create trigger loan_repayments_create_ledger_entry
  after insert on public.loan_repayments
  for each row
  execute function public.create_ledger_entry_for_cash_repayment ();

-- Reversal path for voiding a payroll run (spec §4.4.1): deleting its
-- repayment rows restores the loan's outstanding balance and un-settles it
-- if needed. There is no client-facing DELETE policy on loan_repayments —
-- only the security-definer payroll-void RPC (Payroll migration) can do
-- this, same bypass-RLS-but-not-triggers pattern as everywhere else here.
create or replace function public.reverse_loan_repayment ()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  update public.loans
  set outstanding = outstanding + old.amount,
      status = case when status = 'settled' then 'active' else status end
  where id = old.loan_id;

  return old;
end;
$$;

create trigger loan_repayments_reverse
  after delete on public.loan_repayments
  for each row
  execute function public.reverse_loan_repayment ();

alter table public.loans enable row level security;
alter table public.loan_repayments enable row level security;

grant select, insert, update on public.loans to authenticated;
grant select, insert on public.loan_repayments to authenticated;

-- loans.read/write: super_admin and admin only per the permission matrix —
-- moderator has zero salary/loan visibility, full stop.
create policy "loans: loans.read views"
  on public.loans for select
  to authenticated
  using (public.authorize ('loans.read'));

create policy "loans: loans.write inserts"
  on public.loans for insert
  to authenticated
  with check (public.authorize ('loans.write') and approved_by = (select auth.uid ()));

create policy "loans: loans.write updates"
  on public.loans for update
  to authenticated
  using (public.authorize ('loans.write'))
  with check (public.authorize ('loans.write'));

create policy "loan_repayments: loans.read views"
  on public.loan_repayments for select
  to authenticated
  using (public.authorize ('loans.read'));

-- Direct client inserts are for manual cash/bank repayments only —
-- salary_deduction rows come exclusively from the settlement RPC.
create policy "loan_repayments: loans.write inserts cash or bank"
  on public.loan_repayments for insert
  to authenticated
  with check (
    public.authorize ('loans.write')
    and method in ('cash', 'bank')
    and recorded_by = (select auth.uid ())
  );
