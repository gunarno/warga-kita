'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Clock, Home, Loader2, LogOut, RefreshCw, Send, UserX, XCircle } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import type { Profile } from '@/types/database';

export default function PendingScreen({ profile }: { profile: Profile }) {
  const router = useRouter();
  const supabase = createClient();
  const rtName = process.env.NEXT_PUBLIC_RT_NAME || 'RT 04 / RW 02 · Griya Asri';

  const [status, setStatus] = useState(profile.account_status || 'pending');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const isRejected = status === 'rejected';
  const isInactive = status === 'inactive';

  async function handleLogout() {
    await supabase.auth.signOut();
    router.push('/login');
    router.refresh();
  }

  async function handleRequestReactivation(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    setSuccess('');

    const { error: err } = await supabase.rpc('request_reactivation', {
      p_note: note.trim() || null
    });

    if (err) {
      setError(err.message || 'Gagal mengirim pengajuan pengaktifan ulang.');
      setSubmitting(false);
      return;
    }

    fetch('/api/push/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: 'Pengajuan Pengaktifan Ulang',
        body: `${profile.full_name} (${profile.house_number}) mengajukan aktivasi kembali akunnya.`,
        target: 'pengurus',
        url: '/',
        tag: 'wk-reactivation'
      })
    }).catch(() => {});

    setStatus('pending');
    setSuccess('Pengajuan pengaktifan kembali sudah dikirim ke Pengurus RT.');
    setSubmitting(false);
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
                ? 'Akun ini telah dinonaktifkan oleh Pengurus RT. Jika Anda kembali menghuni lingkungan RT, silakan ajukan pengaktifan kembali di bawah.'
                : 'Akun Anda sedang menunggu verifikasi dari Pengurus RT sebelum dapat mengakses data lingkungan.'}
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
              <span className="font-semibold">Catatan Nonaktif:</span> {profile.deactivated_reason}
            </p>
          )}
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-medium text-red-700 text-left">
            {error}
          </div>
        )}
        {success && (
          <div className="mb-4 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-medium text-emerald-800 text-left">
            {success}
          </div>
        )}

        {isInactive && (
          <form onSubmit={handleRequestReactivation} className="mb-4 text-left space-y-2.5">
            <label className="block text-xs font-bold text-slate-700">
              Ajukan Pengaktifan Kembali ke Pengurus RT
            </label>
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              rows={2}
              placeholder="Catatan singkat (misal: Kontrak diperpanjang di rumah ini)"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-brand-500/30"
            />
            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 px-4 rounded-xl bg-brand-700 hover:bg-brand-800 disabled:opacity-60 text-white text-xs font-bold flex items-center justify-center gap-1.5"
            >
              {submitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
              Kirim Pengajuan Aktifkan Kembali
            </button>
          </form>
        )}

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
