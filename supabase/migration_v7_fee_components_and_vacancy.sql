-- ============================================================
-- WARGA KITA — Migrasi v7:
-- 1. Detail Komponen Iuran (fee_components) + Snapshot Riwayat Tarif
-- 2. Rumah Kosong & Pengecualian Sampah per Rumah + Data Pemilik Asli
-- 3. Nonaktifkan Akun Warga Kontrak (account_status = 'inactive') + Reset Kode Gabung
-- Aman dijalankan pada database yang sudah aktif (tidak menghapus data lama).
-- ============================================================

-- 1. Tabel komponen iuran rutin
create table if not exists public.fee_components (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  amount integer not null default 0 check (amount >= 0),
  is_active boolean not null default true,
  is_waste boolean not null default false,
  sort_order integer not null default 0,
  updated_at timestamptz not null default now()
);

alter table public.fee_components enable row level security;

drop policy if exists "fee_components_select_auth" on public.fee_components;
create policy "fee_components_select_auth" on public.fee_components
  for select using (public.is_approved_or_pengurus());

drop policy if exists "fee_components_write_pengurus" on public.fee_components;
create policy "fee_components_write_pengurus" on public.fee_components
  for all using (public.is_pengurus()) with check (public.is_pengurus());

-- Seed 4 komponen standar bila masih kosong
insert into public.fee_components (code, name, amount, is_active, is_waste, sort_order)
select * from (values
  ('keamanan', 'Keamanan', 50000, true, false, 1),
  ('operasional', 'Operasional Lingkungan (PJU, dll.)', 15000, true, false, 2),
  ('sampah', 'Sampah', 20000, true, true, 3),
  ('kas', 'Kas RT', 15000, true, false, 4)
) as v(code, name, amount, is_active, is_waste, sort_order)
where not exists (select 1 from public.fee_components);

-- 2. Tambah kolom breakdown jsonb pada fee_rate_history
alter table public.fee_rate_history
  add column if not exists breakdown jsonb;

-- 3. Perluas tabel households (status 'Kosong', pemilik asli, pengecualian sampah)
alter table public.households
  drop constraint if exists households_occupancy_status_check;

alter table public.households
  add constraint households_occupancy_status_check
  check (occupancy_status in ('Pemilik', 'Kontrak', 'Kosong'));

alter table public.households
  add column if not exists owner_name text,
  add column if not exists owner_phone text,
  add column if not exists exclude_waste_fee boolean not null default false;

-- 4. Perluas profiles.account_status agar mendukung 'inactive'
alter table public.profiles
  drop constraint if exists profiles_account_status_check;

alter table public.profiles
  add constraint profiles_account_status_check
  check (account_status in ('pending', 'approved', 'rejected', 'inactive'));

alter table public.profiles
  add column if not exists deactivated_reason text,
  add column if not exists deactivated_at timestamptz;

-- 5. RPC Reset Kode Gabung Rumah (hanya pengurus/admin)
create or replace function public.reset_household_join_code(p_household_id uuid)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_new_code text;
begin
  if not public.is_pengurus() then
    raise exception 'Hanya pengurus atau administrator yang dapat mereset kode gabung.';
  end if;

  v_new_code := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6));

  update public.households
  set join_code = v_new_code,
      updated_at = now()
  where id = p_household_id;

  return v_new_code;
end;
$$;

-- 6. RPC Nonaktifkan Warga Kontrak / Pindah Keluar (hanya pengurus/admin)
create or replace function public.deactivate_resident(
  p_profile_id uuid,
  p_reason text default null,
  p_mark_house_vacant boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_household_id uuid;
  v_new_code text := null;
begin
  if not public.is_pengurus() then
    raise exception 'Hanya pengurus atau administrator yang dapat menonaktifkan akun warga.';
  end if;

  select household_id into v_household_id
  from public.profiles
  where id = p_profile_id;

  update public.profiles
  set account_status = 'inactive',
      deactivated_reason = nullif(trim(coalesce(p_reason, '')), ''),
      deactivated_at = now()
  where id = p_profile_id;

  if p_mark_house_vacant and v_household_id is not null then
    v_new_code := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6));
    update public.households
    set occupancy_status = 'Kosong',
        exclude_waste_fee = true,
        join_code = v_new_code,
        updated_at = now()
    where id = v_household_id;
  end if;

  return jsonb_build_object('ok', true, 'household_id', v_household_id, 'new_join_code', v_new_code);
end;
$$;
