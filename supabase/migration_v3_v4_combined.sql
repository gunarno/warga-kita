-- ============================================================
-- WARGA KITA — Migrasi Gabungan v3 + v4
-- v3: Arsitektur `households` (1 rumah = 1 KK = 1 tagihan) + Kode Gabung 6 karakter + Anti-dobel
-- v4: Alur Lapor & Persetujuan Pengurus RT (`account_status`: pending/approved/rejected) + RLS Ketat
-- Aman dijalankan pada database yang sudah memiliki data lama (mis. ngertos@gmail.com).
-- ============================================================

create extension if not exists "pgcrypto";

-- 1. Tabel households (Rumah / KK)
create table if not exists public.households (
  id uuid primary key default gen_random_uuid(),
  house_number text not null,
  kk_number text,
  head_name text not null,
  occupancy_status text not null default 'Pemilik' check (occupancy_status in ('Pemilik', 'Kontrak')),
  phone text,
  emergency_contact text,
  family_members text[] not null default '{}',
  vehicles text[] not null default '{}',
  join_code text not null default upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6)),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists idx_households_unique_house
  on public.households (upper(trim(house_number)));

create unique index if not exists idx_households_unique_kk
  on public.households (trim(kk_number))
  where kk_number is not null and trim(kk_number) <> '';

create unique index if not exists idx_households_unique_join_code
  on public.households (upper(trim(join_code)));

-- 2. Tambah kolom baru di profiles & fee_payments
alter table public.profiles
  add column if not exists household_id uuid references public.households(id) on delete set null,
  add column if not exists account_status text not null default 'pending' check (account_status in ('pending', 'approved', 'rejected')),
  add column if not exists rejection_reason text,
  add column if not exists approved_by uuid references public.profiles(id) on delete set null,
  add column if not exists approved_at timestamptz;

alter table public.fee_payments
  add column if not exists household_id uuid references public.households(id) on delete cascade;

-- 3. Backfill semua akun lama -> approved + masukkan ke households
update public.profiles
set account_status = 'approved',
    approved_at = coalesce(approved_at, now())
where account_status = 'pending'
  and created_at <= now();

insert into public.households (house_number, kk_number, head_name, occupancy_status, phone, emergency_contact, family_members, vehicles)
select distinct on (upper(trim(p.house_number)))
  upper(trim(p.house_number)),
  nullif(trim(p.kk_number), ''),
  p.full_name,
  p.occupancy_status,
  p.phone,
  p.emergency_contact,
  p.family_members,
  p.vehicles
from public.profiles p
where p.house_number is not null and trim(p.house_number) <> '' and trim(p.house_number) <> '-'
order by upper(trim(p.house_number)), p.created_at asc
on conflict do nothing;

update public.profiles p
set household_id = h.id
from public.households h
where p.household_id is null
  and upper(trim(p.house_number)) = upper(trim(h.house_number));

update public.fee_payments fp
set household_id = p.household_id
from public.profiles p
where fp.household_id is null
  and fp.resident_id = p.id;

-- Pastikan akun pengurus lama tetap approved
update public.profiles
set account_status = 'approved',
    approved_at = coalesce(approved_at, now())
where role = 'pengurus';

-- 4. Helper functions
create or replace function public.is_pengurus()
returns boolean
language sql
security definer
stable
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'pengurus'
  );
$$;

create or replace function public.is_approved_or_pengurus()
returns boolean
language sql
security definer
stable
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid()
      and (role = 'pengurus' or account_status = 'approved')
  );
$$;

-- RPC tolak pendaftar (hanya pengurus) + bersihkan household kosong jika ada
create or replace function public.reject_pending_resident(p_profile_id uuid, p_reason text default null)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_household_id uuid;
  v_other_count integer;
begin
  if not public.is_pengurus() then
    raise exception 'Hanya pengurus RT yang dapat menolak pendaftaran.';
  end if;

  select household_id into v_household_id
  from public.profiles
  where id = p_profile_id;

  update public.profiles
  set account_status = 'rejected',
      rejection_reason = nullif(trim(coalesce(p_reason, '')), ''),
      household_id = null,
      approved_by = auth.uid(),
      approved_at = now()
  where id = p_profile_id;

  if v_household_id is not null then
    select count(*) into v_other_count
    from public.profiles
    where household_id = v_household_id;

    if v_other_count = 0 then
      delete from public.households where id = v_household_id;
    end if;
  end if;
end;
$$;

-- 5. RLS Ketat: akun pending/rejected HANYA boleh melihat profilnya sendiri
alter table public.households enable row level security;

drop policy if exists "households_select_auth" on public.households;
create policy "households_select_auth" on public.households
  for select using (public.is_approved_or_pengurus());

drop policy if exists "households_insert_auth" on public.households;
create policy "households_insert_auth" on public.households
  for insert with check (public.is_approved_or_pengurus());

drop policy if exists "households_update_member_or_pengurus" on public.households;
create policy "households_update_member_or_pengurus" on public.households
  for update using (
    public.is_pengurus()
    or (
      public.is_approved_or_pengurus()
      and exists (
        select 1 from public.profiles p
        where p.id = auth.uid() and p.household_id = households.id
      )
    )
  );

drop policy if exists "profiles_select_auth" on public.profiles;
create policy "profiles_select_auth" on public.profiles
  for select using (id = auth.uid() or public.is_approved_or_pengurus());

drop policy if exists "profiles_update_own_or_pengurus" on public.profiles;
create policy "profiles_update_own_or_pengurus" on public.profiles
  for update using (auth.uid() = id or public.is_pengurus());

drop policy if exists "fee_select_auth" on public.fee_payments;
create policy "fee_select_auth" on public.fee_payments
  for select using (public.is_approved_or_pengurus());

drop policy if exists "fee_insert_own" on public.fee_payments;
create policy "fee_insert_own" on public.fee_payments
  for insert with check (public.is_approved_or_pengurus() and (auth.uid() = resident_id or public.is_pengurus()));

drop policy if exists "tx_select_auth" on public.transactions;
create policy "tx_select_auth" on public.transactions
  for select using (public.is_approved_or_pengurus());

drop policy if exists "ann_select_auth" on public.announcements;
create policy "ann_select_auth" on public.announcements
  for select using (public.is_approved_or_pengurus());

drop policy if exists "agenda_select_auth" on public.agendas;
create policy "agenda_select_auth" on public.agendas
  for select using (public.is_approved_or_pengurus());

drop policy if exists "complaint_select_auth" on public.complaints;
create policy "complaint_select_auth" on public.complaints
  for select using (public.is_approved_or_pengurus());

drop policy if exists "complaint_insert_own" on public.complaints;
create policy "complaint_insert_own" on public.complaints
  for insert with check (public.is_approved_or_pengurus() and auth.uid() = resident_id);

drop policy if exists "notif_select_auth" on public.notifications;
create policy "notif_select_auth" on public.notifications
  for select using (
    public.is_approved_or_pengurus()
    and (recipient_id is null or recipient_id = auth.uid() or public.is_pengurus())
  );

drop policy if exists "notif_insert_auth" on public.notifications;
create policy "notif_insert_auth" on public.notifications
  for insert with check (public.is_approved_or_pengurus());

drop policy if exists "emergency_select_auth" on public.emergency_alerts;
create policy "emergency_select_auth" on public.emergency_alerts
  for select using (public.is_approved_or_pengurus());

drop policy if exists "emergency_insert_auth" on public.emergency_alerts;
create policy "emergency_insert_auth" on public.emergency_alerts
  for insert with check (public.is_approved_or_pengurus());

drop policy if exists "emergency_update_auth" on public.emergency_alerts;
create policy "emergency_update_auth" on public.emergency_alerts
  for update using (public.is_approved_or_pengurus());

-- Pastikan fee_rate_history juga aman (jika migrasi v2 sudah ada)
do $$
begin
  if exists (select 1 from pg_tables where schemaname = 'public' and tablename = 'fee_rate_history') then
    execute 'drop policy if exists "fee_rate_select_auth" on public.fee_rate_history';
    execute 'create policy "fee_rate_select_auth" on public.fee_rate_history for select using (public.is_approved_or_pengurus())';
  end if;
end $$;

-- 6. Trigger signup: validasi anti-dobel + status pending + notif ke pengurus
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_mode text := coalesce(new.raw_user_meta_data->>'register_mode', 'new_house');
  v_join_code text := upper(trim(coalesce(new.raw_user_meta_data->>'join_code', '')));
  v_house text := upper(trim(coalesce(new.raw_user_meta_data->>'house_number', '-')));
  v_kk text := nullif(trim(coalesce(new.raw_user_meta_data->>'kk_number', '')), '');
  v_name text := coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1));
  v_phone text := coalesce(new.raw_user_meta_data->>'phone', '');
  v_occ text := coalesce(new.raw_user_meta_data->>'occupancy_status', 'Pemilik');
  v_household_id uuid;
  v_mode_label text;
begin
  if v_mode = 'join_house' and v_join_code <> '' then
    select id, upper(trim(house_number)) into v_household_id, v_house
    from public.households
    where upper(trim(join_code)) = v_join_code
    limit 1;

    if v_household_id is null then
      raise exception 'Kode Gabung Rumah tidak ditemukan. Periksa kembali kode dari keluarga Anda.';
    end if;
    v_mode_label := 'Gabung Rumah';
  else
    if v_house <> '' and v_house <> '-' then
      if exists (select 1 from public.households where upper(trim(house_number)) = v_house) then
        raise exception 'Nomor rumah % sudah terdaftar. Pilih tab Gabung Rumah dan masukkan Kode Gabung dari anggota keluarga Anda.', v_house;
      end if;
    end if;

    if v_kk is not null then
      if exists (select 1 from public.households where trim(kk_number) = v_kk) then
        raise exception 'Nomor KK tersebut sudah terdaftar. Pilih tab Gabung Rumah untuk bergabung ke rumah yang sama.';
      end if;
    end if;

    insert into public.households (house_number, kk_number, head_name, occupancy_status, phone)
    values (v_house, v_kk, v_name, v_occ, v_phone)
    returning id into v_household_id;
    v_mode_label := 'Rumah Baru';
  end if;

  insert into public.profiles (
    id, email, full_name, house_number, kk_number, phone, occupancy_status, household_id, account_status
  )
  values (
    new.id, new.email, v_name, v_house, v_kk, v_phone, v_occ, v_household_id, 'pending'
  )
  on conflict (id) do update
    set household_id = excluded.household_id,
        house_number = excluded.house_number;

  -- Kirim notifikasi ke pengurus RT untuk verifikasi lapor warga baru
  insert into public.notifications (recipient_id, title, message, notif_type, target_tab)
  select
    p.id,
    'Warga Baru Menunggu Persetujuan',
    v_name || ' (' || v_house || ' · ' || v_mode_label || ') mendaftar dan menunggu persetujuan Pengurus RT.',
    'warning',
    'warga'
  from public.profiles p
  where p.role = 'pengurus';

  return new;
end;
$$;
