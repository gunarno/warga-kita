-- ============================================================
-- WARGA KITA — Migrasi v6: Tambah Role `administrator`
-- Hak akses identik dengan `pengurus` pada seluruh RLS & fitur.
-- Aman dijalankan pada database yang sudah aktif.
-- ============================================================

-- 1. Perluas constraint role di profiles
alter table public.profiles
  drop constraint if exists profiles_role_check;

alter table public.profiles
  add constraint profiles_role_check
  check (role in ('warga', 'pengurus', 'administrator'));

-- 2. Update helper RLS agar administrator = pengurus
create or replace function public.is_pengurus()
returns boolean
language sql
security definer
stable
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid()
      and role in ('pengurus', 'administrator')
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
      and (role in ('pengurus', 'administrator') or account_status = 'approved')
  );
$$;

-- 3. Update notifikasi pendaftar baru agar terkirim ke pengurus & administrator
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

  insert into public.notifications (recipient_id, title, message, notif_type, target_tab)
  select
    p.id,
    'Warga Baru Menunggu Persetujuan',
    v_name || ' (' || v_house || ' · ' || v_mode_label || ') mendaftar dan menunggu persetujuan Pengurus RT.',
    'warning',
    'warga'
  from public.profiles p
  where p.role in ('pengurus', 'administrator');

  return new;
end;
$$;

-- Contoh mengubah akun menjadi administrator:
-- update public.profiles set role = 'administrator', account_status = 'approved' where lower(email) = 'email-admin@contoh.com';
