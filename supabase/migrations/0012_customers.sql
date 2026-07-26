-- RK Engineering ERP — 0012: customers
-- Spec: RK_ERP_MASTER_SPEC.md §4.8

create table public.customers (
  id uuid primary key default gen_random_uuid (),
  name text not null,
  phone text,
  cnic text,
  city text,
  district text,
  address text,
  customer_type text not null default 'farmer'
    check (customer_type in ('farmer', 'dealer', 'government', 'other')),
  notes text,
  created_by uuid references public.profiles (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create index on public.customers (name) where deleted_at is null;

create trigger set_updated_at
  before update on public.customers
  for each row
  execute function public.set_updated_at ();

create trigger audit_customers
  after insert or update or delete on public.customers
  for each row
  execute function public.audit_trigger_fn ();

alter table public.customers enable row level security;
grant select, insert, update on public.customers to authenticated;

create policy "customers: customers.read views active rows"
  on public.customers for select
  to authenticated
  using (public.authorize ('customers.read') and deleted_at is null);

create policy "customers: customers.write inserts"
  on public.customers for insert
  to authenticated
  with check (public.authorize ('customers.write'));

create policy "customers: customers.write updates"
  on public.customers for update
  to authenticated
  using (public.authorize ('customers.write'))
  with check (public.authorize ('customers.write'));
