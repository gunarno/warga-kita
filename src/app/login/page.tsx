'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Home, Loader2 } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';

export default function LoginPage() {
  const router = useRouter();
  const supabase = createClient();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [regMode, setRegMode] = useState<'new_house' | 'join_house'>('new_house');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [houseNumber, setHouseNumber] = useState('');
  const [kkNumber, setKkNumber] = useState('');
  const [joinCode, setJoinCode] = useState('');
  const [phone, setPhone] = useState('');
  const [occupancyStatus, setOccupancyStatus] = useState<'Pemilik' | 'Kontrak'>('Pemilik');

  const rtName = process.env.NEXT_PUBLIC_RT_NAME || 'RT 04 / RW 02 · Griya Asri';

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError('');
    setInfo('');

    try {
      if (mode === 'login') {
        const { error: err } = await supabase.auth.signInWithPassword({ email, password });
        if (err) throw err;
        router.push('/');
        router.refresh();
      } else {
        const cleanHouse = houseNumber.trim().toUpperCase();
        const cleanKK = kkNumber.trim();
        const cleanCode = joinCode.trim().toUpperCase();

        if (regMode === 'new_house' && !/^[A-Z]+-[0-9]{2}$/.test(cleanHouse)) {
          throw new Error('Format nomor rumah harus HURUF KAPITAL-2 digit angka (contoh: A-01, A-17, atau ABC-01).');
        }

        const { data: check } = await supabase.rpc('check_registration_availability', {
          p_house_number: regMode === 'new_house' ? cleanHouse : '',
          p_kk_number: regMode === 'new_house' ? cleanKK : '',
          p_join_code: regMode === 'join_house' ? cleanCode : ''
        });

        if (regMode === 'new_house' && check?.house_exists) {
          throw new Error(`Nomor rumah ${cleanHouse} sudah terdaftar. Pilih tab Gabung Rumah dan masukkan Kode Gabung dari anggota keluarga Anda.`);
        }
        if (regMode === 'new_house' && cleanKK && check?.kk_exists) {
          throw new Error('Nomor KK tersebut sudah terdaftar. Pilih tab Gabung Rumah untuk bergabung ke rumah yang sama.');
        }
        if (regMode === 'join_house' && !check?.join_code_valid) {
          throw new Error('Kode Gabung Rumah tidak ditemukan. Periksa kembali kode dari anggota keluarga Anda.');
        }

        const { error: err } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: {
              register_mode: regMode,
              join_code: joinCode.trim().toUpperCase(),
              full_name: fullName.trim(),
              house_number: houseNumber.trim().toUpperCase(),
              kk_number: kkNumber.trim(),
              phone: phone.trim(),
              occupancy_status: occupancyStatus
            }
          }
        });
        if (err) throw err;
        setInfo('Pendaftaran berhasil. Akun Anda akan aktif setelah disetujui oleh Pengurus RT (alur lapor RT).');
        setMode('login');
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Terjadi kesalahan. Silakan coba lagi.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-br from-emerald-50 via-slate-50 to-slate-100">
      <div className="w-full max-w-md bg-white rounded-3xl border border-slate-200/80 shadow-xl p-6 sm:p-8">
        <div className="flex flex-col items-center text-center mb-6">
          <div className="w-12 h-12 rounded-2xl bg-brand-700 text-white flex items-center justify-center shadow-sm mb-3">
            <Home className="w-6 h-6" />
          </div>
          <h1 className="text-xl font-extrabold text-slate-900">Warga Kita</h1>
          <p className="text-xs font-medium text-slate-500 mt-0.5">{rtName}</p>
        </div>

        <div className="grid grid-cols-2 bg-slate-100 p-1 rounded-xl mb-5">
          <button
            type="button"
            onClick={() => { setMode('login'); setError(''); }}
            className={`py-2 rounded-lg text-xs font-bold transition ${
              mode === 'login' ? 'bg-white text-brand-700 shadow-sm' : 'text-slate-500'
            }`}
          >
            Masuk
          </button>
          <button
            type="button"
            onClick={() => { setMode('register'); setError(''); }}
            className={`py-2 rounded-lg text-xs font-bold transition ${
              mode === 'register' ? 'bg-white text-brand-700 shadow-sm' : 'text-slate-500'
            }`}
          >
            Daftar Warga
          </button>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-medium text-red-700">
            {error}
          </div>
        )}
        {info && (
          <div className="mb-4 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-medium text-emerald-800">
            {info}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {mode === 'register' && (
            <>
              <div className="grid grid-cols-2 gap-1.5 bg-emerald-50/70 p-1 rounded-xl border border-emerald-100">
                <button
                  type="button"
                  onClick={() => setRegMode('new_house')}
                  className={`py-1.5 rounded-lg text-[11px] font-bold transition ${
                    regMode === 'new_house' ? 'bg-brand-700 text-white shadow-sm' : 'text-brand-800'
                  }`}
                >
                  Rumah Baru
                </button>
                <button
                  type="button"
                  onClick={() => setRegMode('join_house')}
                  className={`py-1.5 rounded-lg text-[11px] font-bold transition ${
                    regMode === 'join_house' ? 'bg-brand-700 text-white shadow-sm' : 'text-brand-800'
                  }`}
                >
                  Gabung Rumah
                </button>
              </div>

              {regMode === 'join_house' ? (
                <div className="space-y-2">
                  <label className="block text-xs font-bold text-slate-700">Kode Gabung Rumah (6 karakter)</label>
                  <input
                    required
                    value={joinCode}
                    onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                    placeholder="Contoh: A1B2C3"
                    maxLength={8}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-mono uppercase tracking-wider focus:outline-none focus:ring-2 focus:ring-brand-500/30"
                  />
                  <p className="text-[11px] text-slate-500">Minta kode ini dari pasangan/anggota keluarga yang sudah terdaftar di rumah Anda.</p>
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-3 gap-2.5">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">No. Rumah</label>
                      <input
                        required
                        value={houseNumber}
                        onChange={(e) => setHouseNumber(e.target.value.toUpperCase())}
                        pattern="^[A-Z]+-[0-9]{2}$"
                        title="Contoh: A-01, A-17, atau ABC-01"
                        placeholder="A-01"
                        className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm"
                      />
                    </div>
                    <div className="col-span-2">
                      <label className="block text-xs font-bold text-slate-700 mb-1">No. KK (Opsional)</label>
                      <input
                        value={kkNumber}
                        onChange={(e) => setKkNumber(e.target.value)}
                        placeholder="16 digit nomor KK"
                        className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">Status Hunian</label>
                      <select
                        value={occupancyStatus}
                        onChange={(e) => setOccupancyStatus(e.target.value as 'Pemilik' | 'Kontrak')}
                        className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm bg-white"
                      >
                        <option value="Pemilik">Pemilik</option>
                        <option value="Kontrak">Kontrak</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">No. HP</label>
                      <input
                        required
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="0812-xxxx-xxxx"
                        className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm"
                      />
                    </div>
                  </div>
                </>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Nama Lengkap</label>
                <input
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Nama lengkap Anda"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              {regMode === 'join_house' && (
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">No. HP</label>
                  <input
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="0812-xxxx-xxxx"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
              )}
            </>
          )}

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nama@email.com"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Kata Sandi</label>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimal 6 karakter"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 rounded-xl bg-brand-700 hover:bg-brand-800 disabled:opacity-60 text-white font-bold text-sm flex items-center justify-center gap-2 transition shadow-sm"
          >
            {loading && <Loader2 className="w-4 h-4 animate-spin" />}
            {mode === 'login' ? 'Masuk ke Warga Kita' : 'Daftar Akun Warga'}
          </button>
        </form>
      </div>
    </main>
  );
}
