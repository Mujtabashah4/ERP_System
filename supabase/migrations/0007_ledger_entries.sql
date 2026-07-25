-- RK Engineering ERP — 0007: ledger_entries
-- Spec: RK_ERP_MASTER_SPEC.md §4.6
--
-- Schema only (full ledger UI — entry form, day/week/month/year views,
-- analytics — is Phase 2). Pulled ahead of Ledger because Loans and
-- Payroll's settlement cascade both write system-generated entries here
-- (source='loan'/'payroll') via security-definer RPCs that run as the
-- migration-owner role and so bypass RLS entirely — only *direct client*
-- writes are constrained by the policies below.

create table public.ledger_entries (
  id uuid primary key default gen_random_uuid (),
  entry_date date not null,
  kind text not null check (kind in ('expense', 'income')),
  category_id uuid not null references public.ledger_categories (id),
  amount numeric(12, 2) not null check (amount > 0),
  payment_method text not null default 'cash'
    check (payment_method in ('cash', 'bank', 'jazzcash', 'easypaisa', 'cheque', 'credit')),
  party text,
  description text,
  reference_no text,
  attachment_url text,
  source text not null default 'manual'
    check (source in ('manual', 'payroll', 'loan', 'booking')),
  source_id uuid,
  is_voided boolean not null default false,
  void_reason text,
  voided_by uuid references public.profiles (id),
  entered_by uuid not null references public.profiles (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index on public.ledger_entries (entry_date);
create index on public.ledger_entries (category_id, entry_date);
create index on public.ledger_entries (kind, entry_date) where is_voided = false;

create trigger set_updated_at
  before update on public.ledger_entries
  for each row
  execute function public.set_updated_at ();

create trigger audit_ledger_entries
  after insert or update or delete on public.ledger_entries
  for each row
  execute function public.audit_trigger_fn ();

-- Delta-sensitive rules RLS can't express on its own (it sees either the
-- old row or the new row, never both at once): voiding always needs
-- ledger.delete regardless of age, and editing a manual entry past 48h
-- needs ledger.delete too. Entries created via RPC (source != 'manual')
-- are written by the migration-owner role, which bypasses RLS but NOT
-- triggers — so this still runs, and still passes, because authorize()
-- reads the *calling user's* JWT (e.g. the super_admin who ran
-- settle_salary), not the function owner.
create or replace function public.enforce_ledger_entry_edit_rules ()
returns trigger
language plpgsql
as $$
begin
  if (new.is_voided and not old.is_voided) then
    if not public.authorize ('ledger.delete') then
      raise exception 'Voiding a ledger entry requires the ledger.delete permission';
    end if;
    return new;
  end if;

  if (old.created_at < now() - interval '48 hours') and not public.authorize ('ledger.delete') then
    raise exception 'Editing a ledger entry older than 48 hours requires the ledger.delete permission';
  end if;

  return new;
end;
$$;

create trigger ledger_entries_edit_rules
  before update on public.ledger_entries
  for each row
  execute function public.enforce_ledger_entry_edit_rules ();

alter table public.ledger_entries enable row level security;
grant select, insert, update on public.ledger_entries to authenticated;

create policy "ledger_entries: ledger.read views"
  on public.ledger_entries for select
  to authenticated
  using (public.authorize ('ledger.read'));

create policy "ledger_entries: ledger.write inserts manual entries"
  on public.ledger_entries for insert
  to authenticated
  with check (public.authorize ('ledger.write') and source = 'manual' and entered_by = (select auth.uid ()));

-- System-generated entries (source != 'manual') are read-only to direct
-- client writes — only the security-definer RPCs that create them (and
-- bypass RLS as the migration-owner role) can change them.
create policy "ledger_entries: ledger.write updates manual entries"
  on public.ledger_entries for update
  to authenticated
  using (public.authorize ('ledger.write') and source = 'manual')
  with check (public.authorize ('ledger.write') and source = 'manual');
