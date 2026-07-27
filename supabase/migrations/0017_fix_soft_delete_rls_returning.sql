-- RK Engineering ERP — 0017: fix soft-delete RLS on employees/products/
-- bookings/customers (same bug as 0015_fix_ledger_categories_soft_delete_rls)
--
-- Every soft-delete UPDATE (set deleted_at) on these four tables 42501s for
-- every role, including super_admin: PostgREST's implicit RETURNING re-
-- checks the table's SELECT policy against the NEW row, and each of these
-- policies was a hard `deleted_at is null` with no override — so the row
-- that's about to become invisible fails the very check needed to return
-- it. Confirmed via a live RLS-matrix test reproducing the exact failure of
-- the shipped softDeleteProduct() action (lib/actions/products.ts) for
-- every role. Same fix as 0015: widen each SELECT policy so the role that's
-- actually allowed to delete can also see the row it just soft-deleted; the
-- app's own list queries already filter deleted_at explicitly, so nothing
-- becomes newly visible in any UI.
drop policy "employees: employees.read views active rows" on public.employees;

create policy "employees: employees.read views active rows"
  on public.employees for select
  to authenticated
  using (public.authorize ('employees.read') and (deleted_at is null or public.authorize ('employees.delete')));

drop policy "products: products.read views active rows" on public.products;

create policy "products: products.read views active rows"
  on public.products for select
  to authenticated
  using (public.authorize ('products.read') and (deleted_at is null or public.authorize ('products.delete')));

drop policy "bookings: bookings.read views active rows" on public.bookings;

create policy "bookings: bookings.read views active rows"
  on public.bookings for select
  to authenticated
  using (public.authorize ('bookings.read') and (deleted_at is null or public.authorize ('bookings.delete')));

-- customers has no delete permission in the app_permission enum — write is
-- the closest available override (matches how customers are actually
-- mutated; no soft-delete action exists yet, but the policy shouldn't be a
-- landmine for whoever adds one).
drop policy "customers: customers.read views active rows" on public.customers;

create policy "customers: customers.read views active rows"
  on public.customers for select
  to authenticated
  using (public.authorize ('customers.read') and (deleted_at is null or public.authorize ('customers.write')));
