-- RK Engineering ERP — 0013: bookings
-- Spec: RK_ERP_MASTER_SPEC.md §4.8
--
-- "Single go" flow (spec §4.8): customer + items + advance ledger entry all
-- land in create_booking(), one transaction, so a booking is never left
-- half-created. Status transitions (including the delivered stock
-- decrement) go through update_booking_status() — the only writer of
-- non-initial booking_events rows, since it's the only place that has the
-- optional note a generic trigger couldn't see.

create table public.bookings (
  id uuid primary key default gen_random_uuid (),
  booking_no text not null unique,
  customer_id uuid not null references public.customers (id),
  status text not null default 'inquiry'
    check (status in ('inquiry', 'confirmed', 'advance_received', 'in_production', 'ready', 'delivered', 'completed', 'cancelled')),
  subsidy_scheme text check (subsidy_scheme in ('PCAP', 'AFMP', 'PMA', 'none')),
  subsidy_ref text,
  booking_date date not null default current_date,
  expected_delivery date,
  delivered_date date,
  advance_amount numeric(12, 2) not null default 0,
  total_amount numeric(12, 2) not null default 0,
  notes text,
  created_by uuid references public.profiles (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create index on public.bookings (customer_id);
create index on public.bookings (status) where deleted_at is null;

create table public.booking_items (
  id uuid primary key default gen_random_uuid (),
  booking_id uuid not null references public.bookings (id) on delete cascade,
  product_id uuid not null references public.products (id),
  quantity int not null default 1 check (quantity > 0),
  unit_price numeric(12, 2) not null check (unit_price >= 0),
  line_total numeric(12, 2) generated always as (quantity * unit_price) stored not null
);

create index on public.booking_items (booking_id);

create table public.booking_events (
  id bigint generated always as identity primary key,
  booking_id uuid not null references public.bookings (id) on delete cascade,
  from_status text,
  to_status text not null,
  note text,
  changed_by uuid not null references public.profiles (id),
  created_at timestamptz not null default now()
);

create index on public.booking_events (booking_id, created_at);

create trigger set_updated_at
  before update on public.bookings
  for each row
  execute function public.set_updated_at ();

create trigger audit_bookings
  after insert or update or delete on public.bookings
  for each row
  execute function public.audit_trigger_fn ();

create trigger audit_booking_items
  after insert or update or delete on public.booking_items
  for each row
  execute function public.audit_trigger_fn ();

alter table public.bookings enable row level security;
alter table public.booking_items enable row level security;
alter table public.booking_events enable row level security;

grant select, update on public.bookings to authenticated;
grant select on public.booking_items to authenticated;
grant select on public.booking_events to authenticated;

-- No insert policy on bookings from direct client writes — create_booking()
-- below (security definer) is the only writer, so a booking never exists
-- without its items, initial event, and (if any) advance ledger entry.
create policy "bookings: bookings.read views active rows"
  on public.bookings for select
  to authenticated
  using (public.authorize ('bookings.read') and deleted_at is null);

create policy "bookings: bookings.write updates"
  on public.bookings for update
  to authenticated
  using (public.authorize ('bookings.write'))
  with check (public.authorize ('bookings.write'));

create policy "booking_items: bookings.read views"
  on public.booking_items for select
  to authenticated
  using (public.authorize ('bookings.read'));

create policy "booking_events: bookings.read views"
  on public.booking_events for select
  to authenticated
  using (public.authorize ('bookings.read'));

create or replace function public.create_booking (
  p_customer_id uuid,
  p_subsidy_scheme text,
  p_booking_date date,
  p_advance_amount numeric,
  p_items jsonb, -- [{product_id, quantity, unit_price}, ...]
  p_subsidy_ref text default null,
  p_expected_delivery date default null,
  p_notes text default null
)
returns uuid
language plpgsql
security definer set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_booking_id uuid;
  v_booking_no text;
  v_year text := to_char(current_date, 'YYYY');
  v_next_num int;
  v_total numeric(12, 2);
  v_category_id uuid;
  v_customer_name text;
  v_item jsonb;
begin
  if not public.authorize ('bookings.write') then
    raise exception 'bookings.write permission required';
  end if;

  if p_items is null or jsonb_array_length (p_items) = 0 then
    raise exception 'A booking needs at least one item';
  end if;

  -- Serializes concurrent callers for just the number computation below —
  -- cheap insurance against two bookings racing to the same booking_no.
  perform pg_advisory_xact_lock (hashtext ('booking_no_sequence'));

  select coalesce(max(substring(booking_no from '\d+$')::int), 0) + 1
    into v_next_num
  from public.bookings
  where booking_no like 'RK-B-' || v_year || '-%';

  v_booking_no := 'RK-B-' || v_year || '-' || lpad(v_next_num::text, 4, '0');

  select sum((item ->> 'quantity')::int * (item ->> 'unit_price')::numeric)
    into v_total
  from jsonb_array_elements (p_items) as item;

  insert into public.bookings (
    booking_no, customer_id, status, subsidy_scheme, subsidy_ref, booking_date,
    expected_delivery, advance_amount, total_amount, notes, created_by
  ) values (
    v_booking_no, p_customer_id, 'inquiry', p_subsidy_scheme, p_subsidy_ref, p_booking_date,
    p_expected_delivery, coalesce(p_advance_amount, 0), coalesce(v_total, 0), p_notes, v_uid
  )
  returning id into v_booking_id;

  for v_item in select * from jsonb_array_elements (p_items)
  loop
    insert into public.booking_items (booking_id, product_id, quantity, unit_price)
    values (
      v_booking_id,
      (v_item ->> 'product_id')::uuid,
      (v_item ->> 'quantity')::int,
      (v_item ->> 'unit_price')::numeric
    );
  end loop;

  insert into public.booking_events (booking_id, from_status, to_status, changed_by)
  values (v_booking_id, null, 'inquiry', v_uid);

  if coalesce(p_advance_amount, 0) > 0 then
    select id into v_category_id from public.ledger_categories where name = 'Product Sale';
    select name into v_customer_name from public.customers where id = p_customer_id;

    insert into public.ledger_entries (
      entry_date, kind, category_id, amount, party, description, source, source_id, entered_by
    ) values (
      p_booking_date, 'income', v_category_id, p_advance_amount, v_customer_name,
      'Advance — booking ' || v_booking_no, 'booking', v_booking_id, v_uid
    );
  end if;

  return v_booking_id;
end;
$$;

-- Any additional payment against a booking (final payment, partial), always
-- ledger-linked (spec §5.8 "payments (ledger-linked)") rather than tracked
-- as a running total column, so the ledger stays the single source of truth
-- for money in.
create or replace function public.record_booking_payment (
  p_booking_id uuid, p_amount numeric, p_method text default 'cash', p_note text default null
)
returns void
language plpgsql
security definer set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_booking_no text;
  v_customer_name text;
  v_category_id uuid;
begin
  if not public.authorize ('bookings.write') then
    raise exception 'bookings.write permission required';
  end if;

  if p_amount is null or p_amount <= 0 then
    raise exception 'Payment amount must be greater than 0';
  end if;

  select b.booking_no, c.name into v_booking_no, v_customer_name
  from public.bookings b
  join public.customers c on c.id = b.customer_id
  where b.id = p_booking_id;

  if v_booking_no is null then
    raise exception 'Booking not found';
  end if;

  select id into v_category_id from public.ledger_categories where name = 'Product Sale';

  insert into public.ledger_entries (
    entry_date, kind, category_id, amount, payment_method, party, description, source, source_id, entered_by
  ) values (
    current_date, 'income', v_category_id, p_amount, p_method, v_customer_name,
    coalesce(p_note, 'Payment — booking ' || v_booking_no), 'booking', p_booking_id, v_uid
  );
end;
$$;

-- The only path for status transitions. Decrements stock transactionally on
-- -> delivered (spec §4.8); cancelling after delivery does NOT auto-restore
-- stock — that's the spec's explicit "super admin manual adjustment" case.
create or replace function public.update_booking_status (
  p_booking_id uuid, p_new_status text, p_note text default null
)
returns void
language plpgsql
security definer set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_old_status text;
begin
  if not public.authorize ('bookings.write') then
    raise exception 'bookings.write permission required';
  end if;

  select status into v_old_status from public.bookings where id = p_booking_id for update;
  if v_old_status is null then
    raise exception 'Booking not found';
  end if;

  if p_new_status = 'delivered' and v_old_status is distinct from 'delivered' then
    update public.products p
    set stock_qty = p.stock_qty - bi.quantity
    from public.booking_items bi
    where bi.booking_id = p_booking_id and p.id = bi.product_id;
  end if;

  update public.bookings
  set
    status = p_new_status,
    delivered_date = case
      when p_new_status = 'delivered' then coalesce(delivered_date, current_date)
      else delivered_date
    end
  where id = p_booking_id;

  insert into public.booking_events (booking_id, from_status, to_status, note, changed_by)
  values (p_booking_id, v_old_status, p_new_status, p_note, v_uid);
end;
$$;
