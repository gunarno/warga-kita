# Warga Kita — Next.js + Supabase (Siap Deploy Gratis di Vercel)

Aplikasi web mobile-first untuk mengelola 1 RT (<50 KK) dengan fitur lengkap:
- **Login & Registrasi Warga** (Supabase Auth)
- **Data Warga & Rumah** (KK, status hunian, anggota keluarga, kendaraan, kontak darurat)
- **Keuangan & Iuran Manual** (tanpa payment gateway, konfirmasi transfer + verifikasi pengurus + kas transparan)
- **Pengumuman & Agenda / Jadwal Ronda**
- **Layanan Warga** (keluhan & aspirasi dengan status dan balasan pengurus)
- **Notifikasi Dalam Akun (In-App)**
- **Panic Button (SOS) Realtime** untuk seluruh warga yang sedang login

## Langkah Setup & Deploy Gratis

### 1. Buat Project Supabase (Gratis)
1. Buka [supabase.com](https://supabase.com), login, lalu buat project baru.
2. Masuk ke menu **SQL Editor** → **New Query**.
3. Salin seluruh isi file `supabase/schema.sql`, lalu klik **Run**.
4. Masuk ke **Project Settings** → **API**, catat:
   - `Project URL` (`NEXT_PUBLIC_SUPABASE_URL`)
   - `anon public key` (`NEXT_PUBLIC_SUPABASE_ANON_KEY`)
5. *(Opsional)* Jika ingin pendaftaran langsung aktif tanpa verifikasi email, buka **Authentication** → **Providers** → **Email**, lalu matikan **Confirm email**.

### 2. Jadikan Akun Pertama sebagai Pengurus RT
Setelah Anda mendaftar di aplikasi (halaman `/login`), buka **Supabase → SQL Editor** dan jalankan:
```sql
update public.profiles
set role = 'pengurus'
where email = 'email-anda@contoh.com';
```

### 3. Jalankan Lokal (Opsional)
```bash
cp .env.local.example .env.local
# Isi NEXT_PUBLIC_SUPABASE_URL dan NEXT_PUBLIC_SUPABASE_ANON_KEY
npm install
npm run dev
```

### 4. Deploy Gratis ke Vercel
1. Upload folder project ini ke repository GitHub Anda.
2. Buka [vercel.com](https://vercel.com) → **Add New Project** → pilih repo GitHub tersebut.
3. Di bagian **Environment Variables**, tambahkan:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `NEXT_PUBLIC_RT_NAME` (contoh: `RT 04 / RW 02 · Griya Asri`)
   - `NEXT_PUBLIC_MONTHLY_FEE` (contoh: `100000`)
   - `NEXT_PUBLIC_BANK_INFO` (contoh: `BCA 123-456-7890 a.n. Kas RT 04 Griya Asri`)
4. Klik **Deploy**. Selesai!
