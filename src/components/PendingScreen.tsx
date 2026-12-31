'use client';

import { useRouter } from 'next/navigation';
import { Clock, Home, LogOut, RefreshCw, UserX, XCircle } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import type { Profile } from '@/types/database';

export default function PendingScreen({ profile }: { profile: Profile }) {
  const router = useRouter();
  const supabase = createClient();
  const rtName = process.env.NEXT_PUBLIC_RT_NAME || 'RT 04 / RW 02 · Griya Asri';
  const isRejected = profile.account_status === 'rejected';
  const isInactive = profile.account_status === 'inactive';

  async function handleLogout() {
    await supabase.auth.signOut();
    router.push('/login');
    router.refresh();
  }

  return (
    <main className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-br from-emerald-50 via-slate-50 to-slate-100">
      <div className="w-full max-w-md bg-white rounded-3xl border border-slate-200/80 shadow-xl p-6 sm:p-8 text-center">
        <div className="flex flex-col items-center mb-5">
          <div className={`w-14 h-14 rounded-2xl flex items-center justify-center mb-3 ${
            isRejected ? 'bg-red-100 text-red-600' : isInactive ? 'bg-slate-200 text-slate-700' : 'bg-amber-100 text-amber-600'
          }`}>
            {isRejected ? <XCircle className="w-8 h-8" /> : isInactive ? <UserX className="w-8 h-8" /> : <Clock className="w-8 h-8" />}
          </div>
          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-500 mb-1">
            <Home className="w-3 h-3" /> Warga Kita · {rtName}
          </span>
          <h1 className="text-lg font-extrabold text-slate-900">
            {isRejected
              ? 'Pendaftaran Belum Disetujui'
              : isInactive
                ? 'Akun Sudah Dinonaktifkan'
                : 'Menunggu Persetujuan Pengurus RT'}
          </h1>
          <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
            {isRejected
              ? 'Mohon maaf, Pengurus RT belum dapat menyetujui akses akun ini.'
              : isInactive
                ? 'Akun ini telah dinonaktifkan oleh Pengurus RT (misalnya karena sudah pindah keluar atau selesai masa kontrak). Hubungi Pengurus RT jika ada kekeliruan.'
                : 'Seperti alur lapor RT, akun warga baru perlu diverifikasi terlebih dahulu oleh Pengurus RT sebelum dapat mengakses data lingkungan.'}
          </p>
        </div>

        <div className="bg-slate-50 rounded-2xl p-4 border border-slate-200/70 text-left text-xs space-y-1.5 mb-5">
          <p><span className="text-slate-500">Nama:</span> <strong className="text-slate-900">{profile.full_name}</strong></p>
          <p><span className="text-slate-500">No. Rumah:</span> <strong className="text-slate-900">{profile.house_number}</strong></p>
          <p><span className="text-slate-500">Email:</span> <strong className="text-slate-900">{profile.email || '-'}</strong></p>
          <p>
            <span className="text-slate-500">Status:</span>{' '}
            <strong className={isRejected ? 'text-red-600' : isInactive ? 'text-slate-700' : 'text-amber-700'}>
              {isRejected ? 'Ditolak' : isInactive ? 'Nonaktif' : 'Menunggu Verifikasi'}
            </strong>
          </p>
          {isRejected && profile.rejection_reason && (
            <p className="pt-1.5 border-t border-slate-200 text-red-700">
              <span className="font-semibold">Alasan:</span> {profile.rejection_reason}
            </p>
          )}
          {isInactive && profile.deactivated_reason && (
            <p className="pt-1.5 border-t border-slate-200 text-slate-700">
              <span className="font-semibold">Catatan:</span> {profile.deactivated_reason}
            </p>
          )}
        </div>

        <div className="flex gap-2.5">
          {!isInactive && (
            <button
              type="button"
              onClick={() => router.refresh()}
              className="flex-1 py-2.5 px-4 rounded-xl bg-brand-700 hover:bg-brand-800 text-white text-xs font-bold flex items-center justify-center gap-1.5"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Cek Status
            </button>
          )}
          <button
            type="button"
            onClick={handleLogout}
            className="flex-1 py-2.5 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold flex items-center justify-center gap-1.5"
          >
            <LogOut className="w-3.5 h-3.5" /> Keluar
          </button>
        </div>
      </div>
    </main>
  );
}
