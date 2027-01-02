-- Warga Kita v14: Lampiran Bukti Transfer (Private Bucket Supabase Storage)
-- Jalankan di Supabase SQL Editor

-- Pastikan kolom proof_path ada di fee_payments
alter table public.fee_payments
  add column if not exists proof_path text;

-- Buat private bucket 'payment-proofs' (tidak publik, maks 5 MB per file)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'payment-proofs',
  'payment-proofs',
  false,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set
  public = false,
  file_size_limit = 5242880,
  allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp'];

-- Policy UPLOAD: warga login hanya bisa upload ke folder UID miliknya sendiri
drop policy if exists "payment_proofs_insert_own" on storage.objects;
create policy "payment_proofs_insert_own"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'payment-proofs'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- Policy LIHAT: hanya pemilik file atau pengurus/administrator
drop policy if exists "payment_proofs_select_owner_or_pengurus" on storage.objects;
create policy "payment_proofs_select_owner_or_pengurus"
  on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'payment-proofs'
    and (
      (storage.foldername(name))[1] = auth.uid()::text
      or public.is_pengurus()
    )
  );

-- Policy HAPUS: hanya pengurus/administrator atau pemilik file
drop policy if exists "payment_proofs_delete_owner_or_pengurus" on storage.objects;
create policy "payment_proofs_delete_owner_or_pengurus"
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'payment-proofs'
    and (
      (storage.foldername(name))[1] = auth.uid()::text
      or public.is_pengurus()
    )
  );
