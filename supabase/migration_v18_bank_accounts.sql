-- Warga Kita v18: Multi-Rekening Bank RT (Kelola langsung dari Aplikasi)
-- Jalankan di Supabase SQL Editor

create table if not exists public.bank_accounts (
  id uuid primary key default gen_random_uuid(),
  bank_name text not null,
  account_number text not null,
  account_holder text not null,
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.bank_accounts enable row level security;

drop policy if exists "bank_accounts_select_approved" on public.bank_accounts;
create policy "bank_accounts_select_approved"
  on public.bank_accounts
  for select
  to authenticated
  using (public.is_approved_or_pengurus());

drop policy if exists "bank_accounts_insert_pengurus" on public.bank_accounts;
create policy "bank_accounts_insert_pengurus"
  on public.bank_accounts
  for insert
  to authenticated
  with check (public.is_pengurus());

drop policy if exists "bank_accounts_update_pengurus" on public.bank_accounts;
create policy "bank_accounts_update_pengurus"
  on public.bank_accounts
  for update
  to authenticated
  using (public.is_pengurus())
  with check (public.is_pengurus());

drop policy if exists "bank_accounts_delete_pengurus" on public.bank_accounts;
create policy "bank_accounts_delete_pengurus"
  on public.bank_accounts
  for delete
  to authenticated
  using (public.is_pengurus());
