-- ============================================================
-- WARGA KITA — Schema Database PostgreSQL + RLS (Supabase)
-- Jalankan file ini di Supabase Dashboard -> SQL Editor
-- ============================================================

create extension if not exists "pgcrypto";

-- 1. Profiles (Data Warga & Kepala Keluarga)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  role text not null default 'warga' check (role in ('warga', 'pengurus')),
  full_name text not null,
  house_number text not null,
  kk_number text,
  occupancy_status text not null default 'Pemilik' check (occupancy_status in ('Pemilik', 'Kontrak')),
  phone text,
  emergency_contact text,
  family_members text[] not null default '{}',
  vehicles text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Helper function cek role pengurus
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

-- Trigger otomatis buat profile saat user signup
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name, house_number, phone, occupancy_status)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)),
    coalesce(new.raw_user_meta_data->>'house_number', '-'),
    coalesce(new.raw_user_meta_data->>'phone', ''),
    coalesce(new.raw_user_meta_data->>'occupancy_status', 'Pemilik')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 2. Pembayaran Iuran Bulanan (Transfer Manual + Verifikasi)
create table if not exists public.fee_payments (
  id uuid primary key default gen_random_uuid(),
  resident_id uuid not null references public.profiles(id) on delete cascade,
  period text not null, -- format: '2026-12'
  amount integer not null default 100000,
  method text not null default 'BCA',
  note text,
  proof_path text,
  status text not null default 'Menunggu Verifikasi'
    check (status in ('Belum Bayar', 'Menunggu Verifikasi', 'Lunas', 'Ditolak')),
  verified_by uuid references public.profiles(id),
  verified_at timestamptz,
  created_at timestamptz not null default now()
);

-- 3. Buku Kas RT (Pemasukan & Pengeluaran Transparan)
create table if not exists public.transactions (
  id uuid primary key default gen_random_uuid(),
  tx_date date not null default current_date,
  type text not null check (type in ('masuk', 'keluar')),
  category text not null,
  description text not null,
  amount integer not null check (amount > 0),
  created_by uuid references public.profiles(id),
  created_at timestamptz not null default now()
);

-- 4. Pengumuman
create table if not exists public.announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  category text not null default 'Umum',
  body text not null,
  pinned boolean not null default false,
  author_name text not null default 'Pengurus RT',
  created_by uuid references public.profiles(id),
  created_at timestamptz not null default now()
);

-- 5. Agenda & Jadwal Ronda
create table if not exists public.agendas (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  agenda_date date not null,
  time_label text not null,
  location text not null,
  agenda_type text not null default 'Rapat' check (agenda_type in ('Gotong Royong', 'Rapat', 'Ronda', 'Lainnya')),
  created_by uuid references public.profiles(id),
  created_at timestamptz not null default now()
);

-- 6. Layanan Warga / Keluhan & Aspirasi
create table if not exists public.complaints (
  id uuid primary key default gen_random_uuid(),
  resident_id uuid not null references public.profiles(id) on delete cascade,
  resident_name text not null,
  house_number text not null,
  category text not null,
  location text not null,
  description text not null,
  status text not null default 'Menunggu' check (status in ('Menunggu', 'Diproses', 'Selesai')),
  reply text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 7. Notifikasi Dalam Akun (In-App)
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_id uuid references public.profiles(id) on delete cascade, -- null = broadcast ke semua warga
  title text not null,
  message text not null,
  notif_type text not null default 'info' check (notif_type in ('info', 'brand', 'warning', 'danger')),
  target_tab text not null default 'beranda',
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

-- 8. Panic Button / Sinyal Darurat (Realtime)
create table if not exists public.emergency_alerts (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid references public.profiles(id) on delete set null,
  reporter_name text not null,
  house_number text not null,
  alert_type text not null,
  note text,
  status text not null default 'aktif' check (status in ('aktif', 'aman')),
  resolved_by uuid references public.profiles(id),
  resolved_at timestamptz,
  created_at timestamptz not null default now()
);

-- ============================================================
-- ROW LEVEL SECURITY (RLS)
-- ============================================================
alter table public.profiles enable row level security;
alter table public.fee_payments enable row level security;
alter table public.transactions enable row level security;
alter table public.announcements enable row level security;
alter table public.agendas enable row level security;
alter table public.complaints enable row level security;
alter table public.notifications enable row level security;
alter table public.emergency_alerts enable row level security;

-- Profiles: semua warga login bisa lihat direktori; edit milik sendiri atau pengurus
create policy "profiles_select_auth" on public.profiles
  for select using (auth.role() = 'authenticated');
create policy "profiles_update_own_or_pengurus" on public.profiles
  for update using (auth.uid() = id or public.is_pengurus());
create policy "profiles_insert_own" on public.profiles
  for insert with check (auth.uid() = id or public.is_pengurus());

-- Fee payments: warga bisa lihat semua rekap (transparan), kirim milik sendiri, pengurus verifikasi
create policy "fee_select_auth" on public.fee_payments
  for select using (auth.role() = 'authenticated');
create policy "fee_insert_own" on public.fee_payments
  for insert with check (auth.uid() = resident_id or public.is_pengurus());
create policy "fee_update_pengurus" on public.fee_payments
  for update using (public.is_pengurus());
create policy "fee_delete_pengurus" on public.fee_payments
  for delete using (public.is_pengurus());

-- Transactions: semua warga bisa baca kas transparan; hanya pengurus yg bisa catat/edit
create policy "tx_select_auth" on public.transactions
  for select using (auth.role() = 'authenticated');
create policy "tx_write_pengurus" on public.transactions
  for all using (public.is_pengurus()) with check (public.is_pengurus());

-- Announcements & Agendas: semua warga baca; hanya pengurus kelola
create policy "ann_select_auth" on public.announcements
  for select using (auth.role() = 'authenticated');
create policy "ann_write_pengurus" on public.announcements
  for all using (public.is_pengurus()) with check (public.is_pengurus());

create policy "agenda_select_auth" on public.agendas
  for select using (auth.role() = 'authenticated');
create policy "agenda_write_pengurus" on public.agendas
  for all using (public.is_pengurus()) with check (public.is_pengurus());

-- Complaints: semua warga baca & buat laporan; pengurus update status/balasan
create policy "complaint_select_auth" on public.complaints
  for select using (auth.role() = 'authenticated');
create policy "complaint_insert_own" on public.complaints
  for insert with check (auth.uid() = resident_id);
create policy "complaint_update_pengurus" on public.complaints
  for update using (public.is_pengurus());

-- Notifications: baca broadcast (null) atau milik sendiri; buat oleh user login
create policy "notif_select_auth" on public.notifications
  for select using (auth.role() = 'authenticated' and (recipient_id is null or recipient_id = auth.uid() or public.is_pengurus()));
create policy "notif_insert_auth" on public.notifications
  for insert with check (auth.role() = 'authenticated');
create policy "notif_update_own" on public.notifications
  for update using (recipient_id = auth.uid() or recipient_id is null or public.is_pengurus());

-- Emergency alerts: semua warga login bisa lihat, kirim sinyal darurat, & tandai aman
create policy "emergency_select_auth" on public.emergency_alerts
  for select using (auth.role() = 'authenticated');
create policy "emergency_insert_auth" on public.emergency_alerts
  for insert with check (auth.role() = 'authenticated');
create policy "emergency_update_auth" on public.emergency_alerts
  for update using (auth.role() = 'authenticated');

-- ============================================================
-- REALTIME (Untuk Panic Button & Notifikasi Langsung)
-- ============================================================
alter publication supabase_realtime add table public.emergency_alerts;
alter publication supabase_realtime add table public.notifications;
