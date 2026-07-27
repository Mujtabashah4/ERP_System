-- RK Engineering ERP — 0021: encrypted DB backup storage
-- Spec: RK_ERP_MASTER_SPEC.md §12.4 "weekly GitHub Actions: pg_dump ->
-- encrypted artifact + copy to a private Storage bucket; retain 8 weeks +
-- 12 month-ends." scripts/backup.mjs (run by .github/workflows/backup.yml)
-- writes here via the service-role client, so it bypasses RLS entirely —
-- the select policy below is for the Settings -> Data tab's "last backup
-- timestamp" read (settings.manage, same gate as the rest of that tab; a
-- full encrypted DB dump is materially more sensitive than a receipt photo
-- or a payslip, so this is the tightest-scoped bucket in the app).

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'db-backups', 'db-backups', false, 209715200,
  array['application/octet-stream', 'application/json']
)
on conflict (id) do nothing;

create policy "db-backups: settings.manage can view"
  on storage.objects for select
  to authenticated
  using (bucket_id = 'db-backups' and public.authorize ('settings.manage'));
