-- RK Engineering ERP — 0020: audit log retention archive storage
-- Spec: RK_ERP_MASTER_SPEC.md §4.9 line 585 "Retention: monthly job archives
-- logs older than 18 months to a JSON file in Storage, then deletes rows
-- (protects the 500 MB DB budget)."
--
-- The retention job itself (app/api/audit-retention/route.ts) runs as the
-- service-role client (same CRON_SECRET-guarded pattern as
-- app/api/keep-alive), so it bypasses RLS entirely and doesn't strictly
-- need a policy here to function. The select policy below exists for a
-- possible future "download an old archive" affordance in Settings, gated
-- on the same audit.read permission as the live audit log.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('audit-archives', 'audit-archives', false, 52428800, array['application/json'])
on conflict (id) do nothing;

create policy "audit-archives: audit.read can view"
  on storage.objects for select
  to authenticated
  using (bucket_id = 'audit-archives' and public.authorize ('audit.read'));
