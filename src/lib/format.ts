export function formatRp(num: number): string {
  return 'Rp ' + (Number(num) || 0).toLocaleString('id-ID');
}

export function formatDate(iso: string): string {
  try {
    const d = iso.length === 10 ? new Date(iso + 'T00:00:00') : new Date(iso);
    return d.toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric'
    });
  } catch {
    return iso;
  }
}

export function formatTime(iso: string): string {
  try {
    return (
      new Date(iso).toLocaleTimeString('id-ID', {
        hour: '2-digit',
        minute: '2-digit'
      }) + ' WIB'
    );
  } catch {
    return '';
  }
}

export function maskKK(kk: string | null): string {
  if (!kk || kk.length < 10) return kk || '-';
  return kk.slice(0, 6) + '••••••' + kk.slice(-4);
}

export function currentPeriod(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export function currentPeriodLabel(): string {
  return new Date().toLocaleDateString('id-ID', {
    month: 'long',
    year: 'numeric'
  });
}
