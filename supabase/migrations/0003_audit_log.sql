-- RK Engineering ERP — 0003: audit log + generic audit trigger
-- Spec: RK_ERP_MASTER_SPEC.md §4.9
--
-- The transparency backbone: every INSERT/UPDATE/DELETE on an audited table
-- writes a row here via public.audit_trigger_fn(), a single generic trigger
-- function attached per-table (not per-column logic scattered everywhere).
--
-- Attach list per spec §4.9: employees, attendance, salary_runs,
-- salary_adjustments, loans, loan_repayments, ledger_entries,
-- ledger_categories, products, customers, bookings, booking_items,
-- profiles, org_settings. Only `profiles` exists as of this migration;
-- later migrations (Phase 1+) attach the same trigger to each new table as
-- it's created — see the `create trigger ... execute function
-- public.audit_trigger_fn()` pattern below and repeat it verbatim.

create table public.audit_logs (
  id bigint generated always as identity primary key,
  table_name text not null,
  record_id uuid,
  action text not null check (action in ('INSERT', 'UPDATE', 'DELETE')),
  changed_by uuid references public.profiles (id),
  old_data jsonb,
  new_data jsonb,
  changed_fields text[],
  created_at timestamptz not null default now()
);

create index on public.audit_logs (table_name, record_id);
create index on public.audit_logs (created_at);

create or replace function public.audit_trigger_fn ()
returns trigger
language plpgsql
security definer set search_path = public
as $$
declare
  v_old_data jsonb;
  v_new_data jsonb;
  v_record_id uuid;
  v_changed_fields text[];
begin
  if (tg_op = 'DELETE') then
    v_old_data := to_jsonb(old);
  elsif (tg_op = 'INSERT') then
    v_new_data := to_jsonb(new);
  elsif (tg_op = 'UPDATE') then
    v_old_data := to_jsonb(old);
    v_new_data := to_jsonb(new);

    select coalesce(array_agg(key), '{}')
      into v_changed_fields
    from jsonb_each(v_new_data) as new_kv (key, value)
    where new_kv.value is distinct from (v_old_data -> new_kv.key);
  end if;

  -- Every audited table has a uuid `id` PK per spec convention, except the
  -- org_settings singleton (int, always 1). Degrade to a null record_id
  -- rather than fail the write when a table doesn't fit that shape.
  begin
    v_record_id := (coalesce(v_new_data, v_old_data) ->> 'id')::uuid;
  exception
    when invalid_text_representation then
      v_record_id := null;
  end;

  insert into public.audit_logs (
    table_name, record_id, action, changed_by, old_data, new_data, changed_fields
  ) values (
    tg_table_name, v_record_id, tg_op, auth.uid (), v_old_data, v_new_data, v_changed_fields
  );

  return coalesce(new, old);
end;
$$;

create trigger audit_profiles
  after insert or update or delete on public.profiles
  for each row
  execute function public.audit_trigger_fn ();

alter table public.audit_logs enable row level security;
grant select on public.audit_logs to authenticated;

-- audit.read is the only permission that touches this table; there is no
-- audit.write in the enum on purpose. Rows are written exclusively by the
-- security-definer trigger function above, never by direct client insert.
create policy "audit_logs: readable with audit.read permission"
  on public.audit_logs for select
  to authenticated
  using (public.authorize ('audit.read'));
