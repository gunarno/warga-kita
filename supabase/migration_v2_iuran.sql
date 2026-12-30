-- ============================================================
-- WARGA KITA — Migrasi v2: Riwayat Perubahan Tarif Iuran
-- Jalankan di Supabase Dashboard -> SQL Editor (aman untuk data lama)
-- ============================================================

create table if not exists public.fee_rate_history (
  id uuid primary key default gen_random_uuid(),
  effective_from text not null, -- format: 'YYYY-MM'
  amount integer not null check (amount > 0),
  previous_amount integer,
  reason text not null,
  changed_by uuid references public.profiles(id) on delete set null,
  changed_by_name text not null default 'Pengurus RT',
  created_at timestamptz not null default now()
);

alter table public.fee_rate_history enable row level security;

drop policy if exists "fee_rate_select_auth" on public.fee_rate_history;
create policy "fee_rate_select_auth" on public.fee_rate_history
  for select using (auth.role() = 'authenticated');

drop policy if exists "fee_rate_insert_pengurus" on public.fee_rate_history;
create policy "fee_rate_insert_pengurus" on public.fee_rate_history
  for insert with check (public.is_pengurus());

-- Tarif awal jika tabel masih kosong
insert into public.fee_rate_history (effective_from, amount, previous_amount, reason, changed_by_name)
select '2026-12', 100000, null, 'Tarif awal iuran rutin bulanan RT', 'Pengurus RT'
where not exists (select 1 from public.fee_rate_history);
