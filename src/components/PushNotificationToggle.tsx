'use client';

import { useEffect, useState } from 'react';
import { Bell, BellOff, Loader2 } from 'lucide-react';
import {
  getCurrentPushSubscription,
  isPushSupported,
  subscribeToPush,
  unsubscribeFromPush
} from '@/lib/pushClient';

interface Props {
  onToast?: (msg: string, tone?: 'warning' | 'danger' | 'success' | 'dark') => void;
}

export function PushNotificationToggle({ onToast }: Props) {
  const [supported, setSupported] = useState(true);
  const [enabled, setEnabled] = useState(false);
  const [permission, setPermission] = useState<NotificationPermission>('default');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let mounted = true;
    async function init() {
      if (!isPushSupported()) {
        if (mounted) {
          setSupported(false);
          setLoading(false);
        }
        return;
      }
      if (mounted) {
        setPermission(Notification.permission);
      }
      try {
        const sub = await getCurrentPushSubscription();
        if (mounted) {
          setEnabled(Boolean(sub));
        }
      } catch {
        // ignore
      } finally {
        if (mounted) setLoading(false);
      }
    }
    init();
    return () => {
      mounted = false;
    };
  }, []);

  async function handleToggle() {
    setBusy(true);
    try {
      if (enabled) {
        await unsubscribeFromPush();
        setEnabled(false);
        onToast?.('Notifikasi HP dimatikan di perangkat ini.', 'dark');
      } else {
        await subscribeToPush();
        setEnabled(true);
        setPermission('granted');
        onToast?.('Notifikasi HP aktif! Anda tetap mendapat info walau aplikasi ditutup.', 'success');
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Gagal mengubah pengaturan notifikasi.';
      if (typeof Notification !== 'undefined') {
        setPermission(Notification.permission);
      }
      onToast?.(msg, 'danger');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="pt-3 mt-2 border-t border-slate-200 space-y-2">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
            {enabled ? (
              <Bell className="w-3.5 h-3.5 text-brand-700" />
            ) : (
              <BellOff className="w-3.5 h-3.5 text-slate-400" />
            )}
            Notifikasi Push HP
          </p>
          <p className="text-[11px] text-slate-500">
            {!supported
              ? 'Di iPhone, pasang dulu ke Layar Utama (Share → Add to Home Screen) lalu buka dari ikon aplikasi.'
              : enabled
              ? 'Aktif di perangkat ini (tetap masuk saat aplikasi ditutup).'
              : permission === 'denied'
              ? 'Diblokir browser. Izinkan notifikasi di pengaturan HP Anda.'
              : 'Terima peringatan SOS, pengumuman, dan info iuran saat aplikasi ditutup.'}
          </p>
        </div>
        {supported && (
          <button
            type="button"
            disabled={loading || busy || permission === 'denied'}
            onClick={handleToggle}
            className={`shrink-0 px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1 disabled:opacity-50 ${
              enabled
                ? 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                : 'bg-brand-700 hover:bg-brand-800 text-white'
            }`}
          >
            {busy || loading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : enabled ? (
              'Matikan'
            ) : (
              'Aktifkan'
            )}
          </button>
        )}
      </div>
    </div>
  );
}
