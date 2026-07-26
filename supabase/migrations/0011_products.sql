-- RK Engineering ERP — 0011: products, QR scan analytics, public product view
-- Spec: RK_ERP_MASTER_SPEC.md §4.7

create table public.products (
  id uuid primary key default gen_random_uuid (),
  sku text not null unique,
  name text not null,
  name_ur text,
  category text not null,
  short_description text,
  description text,
  specs jsonb not null default '{}'::jsonb,
  price numeric(12, 2),
  show_price_public boolean not null default false,
  subsidy_eligible boolean not null default false,
  subsidy_schemes text[] not null default '{}',
  stock_qty int not null default 0 check (stock_qty >= 0),
  low_stock_threshold int not null default 1,
  status text not null default 'active'
    check (status in ('active', 'draft', 'discontinued')),
  images text[] not null default '{}',
  qr_scan_count int not null default 0,
  created_by uuid references public.profiles (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create index on public.products (category) where deleted_at is null;
create index on public.products (status) where deleted_at is null;

create table public.product_scans (
  id bigint generated always as identity primary key,
  product_id uuid not null references public.products (id),
  scanned_at timestamptz not null default now(),
  user_agent text,
  is_internal boolean not null default false
);

create index on public.product_scans (product_id, scanned_at);

create trigger set_updated_at
  before update on public.products
  for each row
  execute function public.set_updated_at ();

create trigger audit_products
  after insert or update or delete on public.products
  for each row
  execute function public.audit_trigger_fn ();

alter table public.products enable row level security;
alter table public.product_scans enable row level security;
grant select, insert, update on public.products to authenticated;
grant select on public.product_scans to authenticated;

create policy "products: products.read views active rows"
  on public.products for select
  to authenticated
  using (public.authorize ('products.read') and deleted_at is null);

create policy "products: products.write inserts"
  on public.products for insert
  to authenticated
  with check (public.authorize ('products.write'));

create policy "products: products.write updates"
  on public.products for update
  to authenticated
  using (public.authorize ('products.write'))
  with check (public.authorize ('products.write'));

create policy "product_scans: products.read views"
  on public.product_scans for select
  to authenticated
  using (public.authorize ('products.read'));

-- No insert policy on product_scans for direct client writes (anon or
-- authenticated) — log_product_scan() below is the only writer, so a scan
-- always also bumps products.qr_scan_count atomically in the same call.
create or replace function public.log_product_scan (
  p_product_id uuid, p_user_agent text default null, p_is_internal boolean default false
)
returns void
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.product_scans (product_id, user_agent, is_internal)
  values (p_product_id, p_user_agent, p_is_internal);

  update public.products
  set qr_scan_count = qr_scan_count + 1
  where id = p_product_id;
end;
$$;

revoke all on function public.log_product_scan from public;
grant execute on function public.log_product_scan to anon, authenticated;

-- Public, read-only surface for /p/[id] (spec §4.7): views run with the
-- privileges of their owner by default (no `security_invoker`), so this
-- deliberately bypasses the RLS policies above rather than needing an
-- anon-facing policy on the base table — the WHERE clause and column list
-- here are the entire security boundary, so keep both narrow.
create view public.public_products
with (security_invoker = false) as
select
  id, sku, name, name_ur, category, short_description, description, specs,
  case when show_price_public then price else null end as price,
  subsidy_eligible, subsidy_schemes, images
from public.products
where status = 'active' and deleted_at is null;

grant select on public.public_products to anon, authenticated;

-- Storage: product images. Public bucket — object URLs are served straight
-- off the CDN with no RLS check, which is fine since only already-public
-- product photos live here; write access is still gated below.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('product-images', 'product-images', true, 5242880, array['image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do nothing;

create policy "product-images: products.write can upload"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'product-images' and public.authorize ('products.write'));

create policy "product-images: products.write can update"
  on storage.objects for update
  to authenticated
  using (bucket_id = 'product-images' and public.authorize ('products.write'))
  with check (bucket_id = 'product-images' and public.authorize ('products.write'));

create policy "product-images: products.write can delete"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'product-images' and public.authorize ('products.write'));

-- Public read happens straight off the CDN via the public-bucket flag with
-- no RLS check at all — but `upload(..., { upsert: true })` still runs an
-- authenticated existence check against storage.objects first, which does
-- go through RLS. Without this, every upsert 403s even for a brand-new
-- path that will never actually conflict.
create policy "product-images: authenticated can list/read"
  on storage.objects for select
  to authenticated
  using (bucket_id = 'product-images');
