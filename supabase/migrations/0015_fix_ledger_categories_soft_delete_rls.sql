-- RK Engineering ERP — 0015: fix ledger_categories soft-delete RLS
--
-- softDeleteCategory() sets deleted_at, then PostgREST issues an implicit
-- RETURNING for the update response — even with Prefer: return=minimal, it
-- still evaluates the table's SELECT policy against the new row to build the
-- response. The old SELECT policy ("deleted_at is null") rejected the
-- just-deleted row, so every soft-delete failed with "new row violates
-- row-level security policy for table ledger_categories". Widening the
-- SELECT policy to let settings.manage users see deleted rows fixes the
-- RETURNING check; the categories list query already filters deleted_at is
-- null explicitly, so the UI is unaffected.
drop policy "ledger_categories: any authenticated user reads" on public.ledger_categories;

create policy "ledger_categories: any authenticated user reads"
  on public.ledger_categories for select
  to authenticated
  using (deleted_at is null or public.authorize ('settings.manage'));
