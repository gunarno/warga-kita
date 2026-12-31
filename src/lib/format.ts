import type { FeeComponent, FeeRateHistory, Household } from '@/types/database';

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

export function formatPeriod(period: string): string {
  try {
    const [y, m] = period.split('-').map(Number);
    const d = new Date(y, (m || 1) - 1, 1);
    return d.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });
  } catch {
    return period;
  }
}

export function currentPeriodLabel(): string {
  return formatPeriod(currentPeriod());
}

export function shiftPeriod(period: string, deltaMonths: number): string {
  const [y, m] = period.split('-').map(Number);
  const d = new Date(y, (m || 1) - 1 + deltaMonths, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function listPeriodsBetween(start: string, end: string): string[] {
  if (!start || !end || start > end) return [];
  const result: string[] = [];
  let cur = start;
  let guard = 0;
  while (cur <= end && guard < 120) {
    result.push(cur);
    cur = shiftPeriod(cur, 1);
    guard++;
  }
  return result;
}

export function getFeeForPeriod(
  period: string,
  history: FeeRateHistory[],
  fallbackAmount: number
): number {
  if (!history || history.length === 0) return fallbackAmount;
  const sorted = [...history].sort((a, b) => {
    if (a.effective_from !== b.effective_from) {
      return b.effective_from.localeCompare(a.effective_from);
    }
    return b.created_at.localeCompare(a.created_at);
  });
  const matched = sorted.find((h) => h.effective_from <= period);
  if (matched) return Number(matched.amount) || fallbackAmount;
  return Number(sorted[sorted.length - 1]?.amount) || fallbackAmount;
}

export function getComponentsForPeriod(
  period: string,
  history: FeeRateHistory[],
  currentComponents: FeeComponent[]
): FeeComponent[] {
  const sorted = [...(history || [])].sort((a, b) => {
    if (a.effective_from !== b.effective_from) {
      return b.effective_from.localeCompare(a.effective_from);
    }
    return b.created_at.localeCompare(a.created_at);
  });
  const matched = sorted.find((h) => h.effective_from <= period && Array.isArray(h.breakdown) && h.breakdown.length > 0);
  if (matched && matched.breakdown) return matched.breakdown;
  return currentComponents || [];
}

export function calculateHouseholdFee(
  period: string,
  history: FeeRateHistory[],
  currentComponents: FeeComponent[],
  household: Household | null | undefined,
  fallbackAmount: number
): { total: number; items: FeeComponent[]; wasteExcluded: boolean } {
  const comps = getComponentsForPeriod(period, history, currentComponents).filter((c) => c.is_active);
  const wasteExcluded = Boolean(household?.exclude_waste_fee) || household?.occupancy_status === 'Kosong';

  if (comps.length === 0) {
    return {
      total: getFeeForPeriod(period, history, fallbackAmount),
      items: [],
      wasteExcluded
    };
  }

  const applicable = comps.filter((c) => !(wasteExcluded && c.is_waste));
  const total = applicable.reduce((sum, c) => sum + (Number(c.amount) || 0), 0);
  return { total, items: applicable, wasteExcluded };
}
