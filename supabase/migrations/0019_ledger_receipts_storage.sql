-- RK Engineering ERP — 0019: ledger entry receipt photo storage
-- Spec: RK_ERP_MASTER_SPEC.md §4.6 line 430 "attachment_url text, -- receipt
-- photo (Storage, private)" and line 661 "optional party/description/photo".
-- ledger_entries.attachment_url has existed since 0007 but nothing has ever
-- written to it. Same private-bucket-plus-signed-URL shape as
-- employee-photos (0018): the column stores a Storage PATH, not a public
-- URL, and every read goes through a server-generated signed URL gated by
-- the same ledger.read permission as the row.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('ledger-receipts', 'ledger-receipts', false, 2097152, array['image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do nothing;

create policy "ledger-receipts: ledger.write can upload"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'ledger-receipts' and public.authorize ('ledger.write'));

create policy "ledger-receipts: ledger.write can update"
  on storage.objects for update
  to authenticated
  using (bucket_id = 'ledger-receipts' and public.authorize ('ledger.write'))
  with check (bucket_id = 'ledger-receipts' and public.authorize ('ledger.write'));

create policy "ledger-receipts: ledger.write can delete"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'ledger-receipts' and public.authorize ('ledger.write'));

-- Private bucket: this policy is the entire read boundary, backing both the
-- `upload(..., { upsert: true })` existence check and every
-- createSignedUrl() call the app makes to display a receipt.
create policy "ledger-receipts: ledger.read can view"
  on storage.objects for select
  to authenticated
  using (bucket_id = 'ledger-receipts' and public.authorize ('ledger.read'));
