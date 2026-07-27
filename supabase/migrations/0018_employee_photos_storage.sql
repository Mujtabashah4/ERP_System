-- RK Engineering ERP — 0018: employee photo upload storage
-- Spec: RK_ERP_MASTER_SPEC.md §4.2 — employees.photo_url has existed since
-- the Employees migration (0005) but nothing has ever written to it: no
-- Storage bucket, no upload UI. Unlike product-images (public bucket —
-- product photos are meant to be public-facing on /p/[id]), employee
-- photos are personal data and stay private: employees.photo_url stores a
-- Storage PATH, not a public URL, and every read goes through a
-- server-generated signed URL gated by the same employees.read permission
-- as the row itself.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('employee-photos', 'employee-photos', false, 2097152, array['image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do nothing;

create policy "employee-photos: employees.write can upload"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'employee-photos' and public.authorize ('employees.write'));

create policy "employee-photos: employees.write can update"
  on storage.objects for update
  to authenticated
  using (bucket_id = 'employee-photos' and public.authorize ('employees.write'))
  with check (bucket_id = 'employee-photos' and public.authorize ('employees.write'));

create policy "employee-photos: employees.write can delete"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'employee-photos' and public.authorize ('employees.write'));

-- Private bucket: this policy is the entire read boundary. It backs both
-- the `upload(..., { upsert: true })` existence check (same gotcha as
-- product-images: an authenticated pre-check against storage.objects that
-- 403s without a select policy, even for a path that will never actually
-- conflict) and every createSignedUrl() call the app makes to display a
-- photo.
create policy "employee-photos: employees.read can view"
  on storage.objects for select
  to authenticated
  using (bucket_id = 'employee-photos' and public.authorize ('employees.read'));
