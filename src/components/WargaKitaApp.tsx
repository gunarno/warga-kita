'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Home,
  Users,
  Wallet,
  Megaphone,
  MessageSquareWarning,
  Siren,
  Bell,
  Search,
  Plus,
  X,
  LogOut,
  ShieldCheck,
  User,
  Copy,
  Pin,
  Clock,
  MapPin,
  Phone,
  Car,
  ArrowDownLeft,
  ArrowUpRight,
  CheckCircle2,
  Wrench,
  CalendarDays,
  ShieldAlert,
  Flame,
  HeartPulse,
  CloudRain,
  ChevronLeft,
  ChevronRight,
  History,
  Settings2,
  AlertCircle,
  Image as ImageIcon,
  Upload,
  Landmark
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { PushNotificationToggle } from '@/components/PushNotificationToggle';
import { sendPushNotification } from '@/lib/pushClient';
import { compressImageToJpeg, formatKb } from '@/lib/imageCompress';
import {
  formatDate,
  formatPeriod,
  formatRp,
  formatTime,
  getFeeForPeriod,
  listPeriodsBetween,
  calculateHouseholdFee,
  getComponentsForPeriod,
  maskKK,
  shiftPeriod
} from '@/lib/format';
import type {
  Agenda,
  Announcement,
  Complaint,
  ComplaintStatus,
  EmergencyAlert,
  FeeComponent,
  BankAccount,
  FeePayment,
  FeeRateHistory,
  Household,
  NotificationItem,
  Profile,
  Transaction
} from '@/types/database';

type TabId = 'beranda' | 'warga' | 'keuangan' | 'info' | 'layanan';

interface Props {
  initialUser: Profile;
  initialResidents: Profile[];
  initialHouseholds: Household[];
  initialPayments: FeePayment[];
  initialRateHistory: FeeRateHistory[];
  initialFeeComponents: FeeComponent[];
  initialTransactions: Transaction[];
  initialAnnouncements: Announcement[];
  initialAgendas: Agenda[];
  initialComplaints: Complaint[];
  initialNotifications: NotificationItem[];
  initialEmergency: EmergencyAlert | null;
  period: string;
}

const NAV_ITEMS: { id: TabId; label: string; icon: typeof Home }[] = [
  { id: 'beranda', label: 'Beranda', icon: Home },
  { id: 'warga', label: 'Warga', icon: Users },
  { id: 'keuangan', label: 'Keuangan', icon: Wallet },
  { id: 'info', label: 'Info', icon: Megaphone },
  { id: 'layanan', label: 'Layanan', icon: MessageSquareWarning }
];

export default function WargaKitaApp({
  initialUser,
  initialResidents,
  initialHouseholds,
  initialPayments,
  initialRateHistory,
  initialFeeComponents,
  initialTransactions,
  initialAnnouncements,
  initialAgendas,
  initialComplaints,
  initialNotifications,
  initialEmergency,
  period
}: Props) {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);
  const rtName = process.env.NEXT_PUBLIC_RT_NAME || 'RT 04 / RW 02 · Griya Asri';
  const fallbackFee = Number(process.env.NEXT_PUBLIC_MONTHLY_FEE || 100000);
  const bankInfo = process.env.NEXT_PUBLIC_BANK_INFO || 'BCA 123-456-7890 a.n. Kas RT 04 Griya Asri';

  const [me, setMe] = useState<Profile>(initialUser);
  const [residents, setResidents] = useState<Profile[]>(initialResidents);
  const [households, setHouseholds] = useState<Household[]>(initialHouseholds);
  const [payments, setPayments] = useState<FeePayment[]>(initialPayments);
  const [rateHistory, setRateHistory] = useState<FeeRateHistory[]>(initialRateHistory);
  const [feeComponents, setFeeComponents] = useState<FeeComponent[]>(initialFeeComponents);
  const [draftComponents, setDraftComponents] = useState<FeeComponent[]>(initialFeeComponents);
  const [transactions, setTransactions] = useState<Transaction[]>(initialTransactions);
  const [announcements, setAnnouncements] = useState<Announcement[]>(initialAnnouncements);
  const [agendas, setAgendas] = useState<Agenda[]>(initialAgendas);
  const [complaints, setComplaints] = useState<Complaint[]>(initialComplaints);
  const [notifications, setNotifications] = useState<NotificationItem[]>(initialNotifications);
  const [activeEmergency, setActiveEmergency] = useState<EmergencyAlert | null>(initialEmergency);

  const [activeTab, setActiveTab] = useState<TabId>('beranda');
  const [selectedPeriod, setSelectedPeriod] = useState<string>(period);
  const [keuanganSubTab, setKeuanganSubTab] = useState<'iuran' | 'kas'>('iuran');
  const [infoSubTab, setInfoSubTab] = useState<'pengumuman' | 'agenda'>('pengumuman');
  const [wargaFilter, setWargaFilter] = useState<'semua' | 'Pemilik' | 'Kontrak' | 'Kosong' | 'Pengurus'>('semua');
  const [wargaSearch, setWargaSearch] = useState('');
  const [layananFilter, setLayananFilter] = useState<'semua' | ComplaintStatus>('semua');
  const [selectedPayPeriods, setSelectedPayPeriods] = useState<string[]>([period]);
  const [extraPayPeriods, setExtraPayPeriods] = useState<string[]>([]);
  const [bankAccounts, setBankAccounts] = useState<BankAccount[]>([]);
  const [editingBank, setEditingBank] = useState<BankAccount | null>(null);
  const [bankSaving, setBankSaving] = useState(false);
  const [proofFile, setProofFile] = useState<File | null>(null);
  const [proofUploading, setProofUploading] = useState(false);
  const [proofViewUrl, setProofViewUrl] = useState<string | null>(null);
  const [proofViewLoading, setProofViewLoading] = useState(false);
  const [proofViewError, setProofViewError] = useState('');
  const [tempPassword, setTempPassword] = useState('');
  const [newOwnPassword, setNewOwnPassword] = useState('');
  const [resetLoading, setResetLoading] = useState(false);

  const [toast, setToast] = useState<{ msg: string; tone: 'dark' | 'success' | 'danger' | 'warning' } | null>(null);
  const [modal, setModal] = useState<
    | null
    | { type: 'sos' }
    | { type: 'notif' }
    | { type: 'wargaDetail'; resident: Profile }
    | { type: 'householdDetail'; household: Household }
    | { type: 'editProfile' }
    | { type: 'payConfirm' }
    | { type: 'viewProof'; payment: FeePayment; label: string }
    | { type: 'manageBanks' }
    | { type: 'updateRate' }
    | { type: 'rateHistory' }
    | { type: 'addTx' }
    | { type: 'addInfo' }
    | { type: 'addComplaint' }
    | { type: 'replyComplaint'; complaint: Complaint }
    | { type: 'rejectResident'; resident: Profile }
    | { type: 'deactivateResident'; resident: Profile; household: Household }
    | { type: 'editResident'; resident: Profile; household: Household }
    | { type: 'resetPassword'; resident: Profile }
  >(null);

  useEffect(() => {
    let active = true;
    async function loadBanks() {
      const { data, error } = await supabase
        .from('bank_accounts')
        .select('*')
        .order('sort_order', { ascending: true })
        .order('created_at', { ascending: true });
      if (!error && data && active) {
        setBankAccounts(data as BankAccount[]);
      }
    }
    loadBanks();
    return () => {
      active = false;
    };
  }, [supabase]);

  const activeBankAccounts = useMemo(
    () => bankAccounts.filter((b) => b.is_active),
    [bankAccounts]
  );

  const isPengurus = me.role === 'pengurus' || me.role === 'administrator';
  const roleLabel = me.role === 'administrator' ? 'Administrator' : me.role === 'pengurus' ? 'Pengurus' : 'Warga';
  const myHousehold = useMemo(
    () => households.find((h) => h.id === me.household_id || h.house_number.toUpperCase() === me.house_number.toUpperCase()) || null,
    [households, me.household_id, me.house_number]
  );

  function showToast(msg: string, tone: 'dark' | 'success' | 'danger' | 'warning' = 'dark') {
    setToast({ msg, tone });
    setTimeout(() => setToast(null), 3000);
  }

  // Subscribe ke Supabase Realtime untuk Panic Button & Notifikasi in-app
  useEffect(() => {
    const channel = supabase
      .channel('warga-kita-realtime')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'emergency_alerts' },
        (payload) => {
          const row = payload.new as EmergencyAlert;
          if (!row) return;
          if (row.status === 'aktif') {
            setActiveEmergency(row);
            showToast(`DARURAT: ${row.alert_type} di Rumah ${row.house_number}!`, 'danger');
          } else {
            setActiveEmergency((prev) => (prev?.id === row.id ? null : prev));
          }
        }
      )
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'notifications' },
        (payload) => {
          const row = payload.new as NotificationItem;
          if (!row) return;
          if (row.recipient_id === null || row.recipient_id === me.id || isPengurus) {
            setNotifications((prev) => [row, ...prev]);
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [supabase, me.id, isPengurus]);

  const financeSummary = useMemo(() => {
    const masuk = transactions.filter((t) => t.type === 'masuk').reduce((s, t) => s + Number(t.amount || 0), 0);
    const keluar = transactions.filter((t) => t.type === 'keluar').reduce((s, t) => s + Number(t.amount || 0), 0);
    return { masuk, keluar, saldo: masuk - keluar };
  }, [transactions]);

  // Mulai periode tagihan diambil dari effective_from paling awal pada riwayat tarif (atau bulan berjalan)
  const billingStartPeriod = useMemo(() => {
    if (rateHistory.length === 0) return period;
    const sorted = [...rateHistory].sort((a, b) => a.effective_from.localeCompare(b.effective_from));
    return sorted[0].effective_from;
  }, [rateHistory, period]);

  const activePeriodsUpToNow = useMemo(
    () => listPeriodsBetween(billingStartPeriod, period),
    [billingStartPeriod, period]
  );

  const selectedPeriodComponents = useMemo(
    () => getComponentsForPeriod(selectedPeriod, rateHistory, feeComponents),
    [selectedPeriod, rateHistory, feeComponents]
  );

  const selectedPeriodFee = useMemo(() => {
    const act = selectedPeriodComponents.filter((c) => c.is_active);
    if (act.length > 0) return act.reduce((s, c) => s + (Number(c.amount) || 0), 0);
    return getFeeForPeriod(selectedPeriod, rateHistory, fallbackFee);
  }, [selectedPeriodComponents, selectedPeriod, rateHistory, fallbackFee]);

  const currentMonthFee = useMemo(
    () => getFeeForPeriod(period, rateHistory, fallbackFee),
    [period, rateHistory, fallbackFee]
  );

  // Lookup pembayaran terbaru per (household_id || resident_id, period)
  const paymentLookup = useMemo(() => {
    const map = new Map<string, FeePayment>();
    for (const p of payments) {
      const rKey = `${p.resident_id}:${p.period}`;
      if (!map.has(rKey)) map.set(rKey, p);
      if (p.household_id) {
        const hKey = `h:${p.household_id}:${p.period}`;
        if (!map.has(hKey)) map.set(hKey, p);
      }
    }
    return map;
  }, [payments]);

  // Hitung tunggakan per rumah (menghormati komponen sampah & status rumah kosong)
  const arrearsByHousehold = useMemo(() => {
    const map = new Map<string, { periods: string[]; total: number }>();
    for (const h of households) {
      const unpaid: string[] = [];
      let total = 0;
      for (const per of activePeriodsUpToNow) {
        const pay = paymentLookup.get(`h:${h.id}:${per}`);
        if (pay?.status !== 'Lunas') {
          unpaid.push(per);
          total += calculateHouseholdFee(per, rateHistory, feeComponents, h, fallbackFee).total;
        }
      }
      map.set(h.id, { periods: unpaid, total });
    }
    return map;
  }, [households, activePeriodsUpToNow, paymentLookup, rateHistory, feeComponents, fallbackFee]);

  const arrearsByResident = useMemo(() => {
    const map = new Map<string, { periods: string[]; total: number }>();
    for (const r of residents) {
      const h = households.find((x) => x.id === r.household_id || x.house_number.toUpperCase() === r.house_number.toUpperCase()) || null;
      if (h) {
        map.set(r.id, arrearsByHousehold.get(h.id) || { periods: [], total: 0 });
      } else {
        const unpaid: string[] = [];
        let total = 0;
        for (const per of activePeriodsUpToNow) {
          const pay = paymentLookup.get(`${r.id}:${per}`);
          if (pay?.status !== 'Lunas') {
            unpaid.push(per);
            total += calculateHouseholdFee(per, rateHistory, feeComponents, null, fallbackFee).total;
          }
        }
        map.set(r.id, { periods: unpaid, total });
      }
    }
    return map;
  }, [residents, households, arrearsByHousehold, activePeriodsUpToNow, paymentLookup, rateHistory, feeComponents, fallbackFee]);

  const pendingVerificationGroups = useMemo(() => {
    const pending = payments.filter((p) => p.status === 'Menunggu Verifikasi');
    const map = new Map<string, FeePayment[]>();
    for (const pay of pending) {
      const key = pay.proof_path
        ? `${pay.resident_id}|proof:${pay.proof_path}`
        : `${pay.resident_id}|${pay.method}|${pay.note || ''}|${(pay.created_at || '').slice(0, 16)}`;
      const arr = map.get(key) || [];
      arr.push(pay);
      map.set(key, arr);
    }
    return Array.from(map.entries()).map(([key, items]) => {
      const sorted = [...items].sort((a, b) => a.period.localeCompare(b.period));
      const first = sorted[0];
      const resident = residents.find((r) => r.id === first.resident_id) || null;
      const household =
        households.find(
          (h) =>
            h.id === first.household_id ||
            (resident && (h.id === resident.household_id || h.house_number.toUpperCase() === resident.house_number.toUpperCase()))
        ) || null;
      return {
        key,
        resident,
        household,
        items: sorted,
        totalAmount: sorted.reduce((sum, x) => sum + Number(x.amount || 0), 0),
        method: first.method,
        note: first.note,
        proofPayment: sorted.find((x) => x.proof_path) || null
      };
    });
  }, [payments, residents, households]);

  const totalPendingVerif = useMemo(() => {
    return pendingVerificationGroups.length;
  }, [pendingVerificationGroups]);

  const feeCountsSelected = useMemo(() => {
    let lunas = 0;
    let verif = 0;
    let belum = 0;
    for (const r of residents) {
      const p = paymentLookup.get(`${r.id}:${selectedPeriod}`);
      if (p?.status === 'Lunas') lunas++;
      else if (p?.status === 'Menunggu Verifikasi') verif++;
      else belum++;
    }
    return { lunas, verif, belum };
  }, [residents, paymentLookup, selectedPeriod]);

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  async function pushNotification(
    title: string,
    message: string,
    target_tab: TabId,
    notif_type: 'info' | 'brand' | 'warning' | 'danger' = 'info',
    recipient_id: string | null = null
  ) {
    await supabase.from('notifications').insert({
      recipient_id,
      title,
      message,
      target_tab,
      notif_type
    });

    const isPengurusOnly =
      !recipient_id &&
      (title === 'Konfirmasi Iuran Masuk' || title === 'Laporan Warga Baru');

    sendPushNotification({
      title,
      body: message,
      target: recipient_id ? 'user' : isPengurusOnly ? 'pengurus' : 'all',
      recipientId: recipient_id,
      url: '/',
      tag: `wk-${target_tab}-${notif_type}`,
      urgent: notif_type === 'danger'
    });
  }

  async function handleLogout() {
    await supabase.auth.signOut();
    router.push('/login');
    router.refresh();
  }

  async function handleTriggerSos(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const alert_type = String(fd.get('sosType'));
    const house_number = String(fd.get('sosHouse') || me.house_number).trim();
    const note = String(fd.get('sosNote') || '').trim();

    const { data, error } = await supabase
      .from('emergency_alerts')
      .insert({
        reporter_id: me.id,
        reporter_name: me.full_name,
        house_number,
        alert_type,
        note: note || null,
        status: 'aktif'
      })
      .select()
      .single();

    if (error) {
      showToast('Gagal mengirim sinyal darurat.', 'danger');
      return;
    }

    setActiveEmergency(data as EmergencyAlert);
    await pushNotification(
      `DARURAT: ${alert_type}`,
      `Sinyal dari Rumah ${house_number} (${me.full_name}).${note ? ' ' + note : ''}`,
      'beranda',
      'danger',
      null
    );
    setModal(null);
    showToast('Sinyal darurat dikirim ke seluruh warga!', 'danger');
  }

  async function handleResolveEmergency() {
    if (!activeEmergency) return;
    await supabase
      .from('emergency_alerts')
      .update({ status: 'aman', resolved_by: me.id, resolved_at: new Date().toISOString() })
      .eq('id', activeEmergency.id);
    await pushNotification(
      'Situasi Aman',
      `Status darurat ${activeEmergency.alert_type} di Rumah ${activeEmergency.house_number} telah diselesaikan.`,
      'beranda',
      'brand',
      null
    );
    setActiveEmergency(null);
    showToast('Status darurat ditandai aman', 'success');
  }

  function openPayConfirmModal() {
    const myArrears = arrearsByResident.get(me.id)?.periods || [];
    const candidates = myArrears.filter((per) => !isPeriodLockedForMe(per));
    if (candidates.length > 0) {
      setSelectedPayPeriods(candidates);
    } else if (!isPeriodLockedForMe(selectedPeriod)) {
      setSelectedPayPeriods([selectedPeriod]);
    } else {
      setSelectedPayPeriods([]);
    }
    setExtraPayPeriods([]);
    setProofFile(null);
    setModal({ type: 'payConfirm' });
  }

  async function handlePayConfirm(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (selectedPayPeriods.length === 0) {
      showToast('Pilih minimal 1 bulan pembayaran.', 'warning');
      return;
    }
    const lockedSelected = selectedPayPeriods.filter((per) => isPeriodLockedForMe(per));
    if (lockedSelected.length > 0) {
      showToast(
        `Bulan ${lockedSelected.map((p) => formatPeriod(p)).join(', ')} sudah Lunas atau masih menunggu verifikasi pengurus.`,
        'warning'
      );
      setSelectedPayPeriods((prev) => prev.filter((per) => !isPeriodLockedForMe(per)));
      return;
    }
    const fd = new FormData(e.currentTarget);
    const method = String(fd.get('method'));
    const note = String(fd.get('note') || '').trim();

    setProofUploading(true);
    let uploadedProofPath: string | null = null;

    try {
      if (proofFile) {
        if (proofFile.size > 5 * 1024 * 1024) {
          showToast('Ukuran file terlalu besar (maks. 5 MB sebelum kompresi).', 'warning');
          setProofUploading(false);
          return;
        }
        const compressed = await compressImageToJpeg(proofFile, 1200, 0.72);
        const safePeriod = selectedPayPeriods.join('_');
        const path = `${me.id}/${safePeriod}_${Date.now()}.jpg`;
        const { error: uploadErr } = await supabase.storage
          .from('payment-proofs')
          .upload(path, compressed.blob, {
            contentType: 'image/jpeg',
            upsert: false
          });
        if (uploadErr) {
          showToast(`Gagal mengunggah bukti transfer: ${uploadErr.message}`, 'danger');
          setProofUploading(false);
          return;
        }
        uploadedProofPath = path;
      }

      const rows = selectedPayPeriods.map((per) => ({
        resident_id: me.id,
        household_id: myHousehold?.id || null,
        period: per,
        amount: calculateHouseholdFee(per, rateHistory, feeComponents, myHousehold, fallbackFee).total,
        method,
        note: selectedPayPeriods.length > 1 ? `${note} (Rapel ${selectedPayPeriods.length} bln)` : note,
        proof_path: uploadedProofPath,
        status: 'Menunggu Verifikasi'
      }));

      // Cek ulang ke database agar tidak terjadi duplikat dari tab/HP lain
      let dupQuery = supabase
        .from('fee_payments')
        .select('period, status')
        .in('period', selectedPayPeriods)
        .in('status', ['Menunggu Verifikasi', 'Lunas']);
      dupQuery = myHousehold
        ? dupQuery.or(`resident_id.eq.${me.id},household_id.eq.${myHousehold.id}`)
        : dupQuery.eq('resident_id', me.id);
      const { data: existingDups } = await dupQuery;
      if (existingDups && existingDups.length > 0) {
        const dupLabels = Array.from(new Set(existingDups.map((d) => formatPeriod(d.period)))).join(', ');
        showToast(
          `Konfirmasi dibatalkan: ${dupLabels} sudah Lunas atau masih menunggu verifikasi.`,
          'warning'
        );
        if (uploadedProofPath) {
          await supabase.storage.from('payment-proofs').remove([uploadedProofPath]);
        }
        return;
      }

      const { data, error } = await supabase.from('fee_payments').insert(rows).select();
      if (error) {
        if (uploadedProofPath) {
          await supabase.storage.from('payment-proofs').remove([uploadedProofPath]);
        }
        showToast('Gagal mengirim konfirmasi.', 'danger');
        return;
      }

      const inserted = (data || []) as FeePayment[];
      setPayments((prev) => [...inserted, ...prev]);

      const labelList = selectedPayPeriods.map((p) => formatPeriod(p)).join(', ');
      await pushNotification(
        'Konfirmasi Iuran Masuk',
        `${me.full_name} (${me.house_number}) konfirmasi ${selectedPayPeriods.length} bulan (${labelList}) via ${method}${uploadedProofPath ? ' + bukti transfer' : ''}.`,
        'keuangan',
        'warning',
        null
      );
      setProofFile(null);
      setModal(null);
      showToast(`Konfirmasi ${selectedPayPeriods.length} bulan dikirim ke bendahara`, 'success');
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Gagal memproses lampiran bukti transfer.', 'danger');
    } finally {
      setProofUploading(false);
    }
  }

  async function handleOpenProofModal(payment: FeePayment, label: string) {
    if (!payment.proof_path) return;
    setProofViewUrl(null);
    setProofViewError('');
    setProofViewLoading(true);
    setModal({ type: 'viewProof', payment, label });

    const { data, error } = await supabase.storage
      .from('payment-proofs')
      .createSignedUrl(payment.proof_path, 300);

    if (error || !data?.signedUrl) {
      setProofViewError('Gagal memuat bukti transfer. Pastikan izin akses aktif.');
    } else {
      setProofViewUrl(data.signedUrl);
    }
    setProofViewLoading(false);
  }

  async function handleVerifyPaymentGroup(resident: Profile, groupPayments: FeePayment[], approve: boolean) {
    const ids = groupPayments.map((x) => x.id);
    if (ids.length === 0) return;

    const newStatus = approve ? 'Lunas' : 'Ditolak';
    const { error } = await supabase
      .from('fee_payments')
      .update({ status: newStatus, verified_by: me.id, verified_at: new Date().toISOString() })
      .in('id', ids);
    if (error) return showToast('Gagal memproses verifikasi.', 'danger');

    const idSet = new Set(ids);
    setPayments((prev) => prev.map((p) => (idSet.has(p.id) ? { ...p, status: newStatus } : p)));

    const sorted = [...groupPayments].sort((a, b) => a.period.localeCompare(b.period));
    const periodLabels = sorted.map((x) => formatPeriod(x.period)).join(', ');
    const totalAmount = sorted.reduce((sum, x) => sum + Number(x.amount || 0), 0);

    if (approve) {
      const { data: tx } = await supabase
        .from('transactions')
        .insert({
          tx_date: new Date().toISOString().slice(0, 10),
          type: 'masuk',
          category: 'Iuran Warga',
          description: `Iuran ${periodLabels} — ${resident.full_name} (${resident.house_number})`,
          amount: totalAmount,
          created_by: me.id
        })
        .select()
        .single();
      if (tx) setTransactions((prev) => [tx as Transaction, ...prev]);
      await pushNotification(
        'Iuran Diverifikasi',
        `Pembayaran iuran ${periodLabels} (${resident.house_number}, ${formatRp(totalAmount)}) LUNAS.`,
        'keuangan',
        'brand',
        resident.id
      );
      showToast(`Iuran ${resident.house_number} (${sorted.length} bln · ${formatRp(totalAmount)}) diterima`, 'success');
    } else {
      await pushNotification(
        'Verifikasi Ditolak',
        `Mohon periksa kembali konfirmasi iuran ${periodLabels} (${resident.house_number}).`,
        'keuangan',
        'warning',
        resident.id
      );
      showToast(`Verifikasi ${resident.house_number} (${sorted.length} bln) ditolak`, 'warning');
    }
  }

  async function handleVerifyPayment(resident: Profile, payment: FeePayment, approve: boolean) {
    const matchedGroup = pendingVerificationGroups.find((g) =>
      g.items.some((x) => x.id === payment.id)
    );
    await handleVerifyPaymentGroup(resident, matchedGroup ? matchedGroup.items : [payment], approve);
  }

  async function handleUpdateFeeRate(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const effective_from = String(fd.get('effective_from')).trim();
    const reason = String(fd.get('reason')).trim();

    const cleaned: FeeComponent[] = draftComponents
      .filter((c) => c.name.trim() !== '')
      .map((c, idx) => ({
        code: (c.code || c.name).toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || `komponen_${idx + 1}`,
        name: c.name.trim(),
        amount: Math.max(0, Number(c.amount) || 0),
        is_active: Boolean(c.is_active),
        is_waste: Boolean(c.is_waste),
        sort_order: idx + 1
      }));

    const amount = cleaned.filter((c) => c.is_active).reduce((s, c) => s + c.amount, 0);
    const prevAmount = getFeeForPeriod(effective_from, rateHistory, fallbackFee);

    if (amount <= 0 || !effective_from || !reason) {
      showToast('Pastikan total komponen aktif > 0, bulan efektif, dan alasan terisi.', 'warning');
      return;
    }

    // Simpan komponen terbaru ke tabel fee_components
    const { error: compErr } = await supabase
      .from('fee_components')
      .upsert(cleaned, { onConflict: 'code' });

    if (compErr) {
      showToast('Gagal menyimpan detail komponen. Pastikan migrasi SQL v7 sudah dijalankan.', 'danger');
      return;
    }

    // Catat snapshot lengkap di riwayat perubahan tarif
    const { data, error } = await supabase
      .from('fee_rate_history')
      .insert({
        effective_from,
        amount,
        previous_amount: prevAmount,
        reason,
        breakdown: cleaned,
        changed_by: me.id,
        changed_by_name: me.full_name
      })
      .select()
      .single();

    if (error) {
      showToast('Gagal mencatat riwayat tarif. Pastikan migrasi SQL v7 sudah dijalankan.', 'danger');
      return;
    }

    setFeeComponents(cleaned);
    setRateHistory((prev) =>
      [data as FeeRateHistory, ...prev].sort((a, b) => {
        if (a.effective_from !== b.effective_from) return b.effective_from.localeCompare(a.effective_from);
        return b.created_at.localeCompare(a.created_at);
      })
    );

    const summaryText = cleaned
      .filter((c) => c.is_active)
      .map((c) => `${c.name} ${formatRp(c.amount)}`)
      .join(', ');

    await pushNotification(
      'Perubahan Rincian Iuran RT',
      `Mulai ${formatPeriod(effective_from)}, total iuran berubah dari ${formatRp(prevAmount)} menjadi ${formatRp(amount)} (${summaryText}). Alasan: ${reason}.`,
      'keuangan',
      'info',
      null
    );

    setModal(null);
    showToast(`Rincian tarif iuran diperbarui mulai ${formatPeriod(effective_from)}`, 'success');
  }

  async function handleAddTx(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const { data, error } = await supabase
      .from('transactions')
      .insert({
        tx_date: new Date().toISOString().slice(0, 10),
        type: String(fd.get('type')),
        category: String(fd.get('category')).trim(),
        description: String(fd.get('desc')).trim(),
        amount: Number(fd.get('amount')),
        created_by: me.id
      })
      .select()
      .single();
    if (error) return showToast('Gagal mencatat transaksi.', 'danger');
    setTransactions((prev) => [data as Transaction, ...prev]);
    setModal(null);
    showToast('Transaksi kas tercatat', 'success');
  }

  async function handleAddInfo(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    if (infoSubTab === 'pengumuman') {
      const title = String(fd.get('title')).trim();
      const { data, error } = await supabase
        .from('announcements')
        .insert({
          title,
          category: String(fd.get('category')),
          body: String(fd.get('body')).trim(),
          pinned: Boolean(fd.get('pinned')),
          author_name: me.full_name,
          created_by: me.id
        })
        .select()
        .single();
      if (error) return showToast('Gagal membuat pengumuman.', 'danger');
      setAnnouncements((prev) => [data as Announcement, ...prev]);
      await pushNotification('Pengumuman Baru', title, 'info', 'brand', null);
      showToast('Pengumuman diterbitkan', 'success');
    } else {
      const title = String(fd.get('title')).trim();
      const { data, error } = await supabase
        .from('agendas')
        .insert({
          title,
          agenda_date: String(fd.get('date')),
          time_label: String(fd.get('time')).trim(),
          location: String(fd.get('location')).trim(),
          agenda_type: String(fd.get('type')),
          created_by: me.id
        })
        .select()
        .single();
      if (error) return showToast('Gagal menambah agenda.', 'danger');
      setAgendas((prev) => [...prev, data as Agenda].sort((a, b) => a.agenda_date.localeCompare(b.agenda_date)));
      await pushNotification('Agenda Baru', `${title} pada ${formatDate(String(fd.get('date')))}.`, 'info', 'brand', null);
      showToast('Agenda ditambahkan', 'success');
    }
    setModal(null);
  }

  async function handleAddComplaint(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const location = String(fd.get('location')).trim();
    const { data, error } = await supabase
      .from('complaints')
      .insert({
        resident_id: me.id,
        resident_name: me.full_name,
        house_number: me.house_number,
        category: String(fd.get('category')),
        location,
        description: String(fd.get('desc')).trim(),
        status: 'Menunggu'
      })
      .select()
      .single();
    if (error) return showToast('Gagal mengirim laporan.', 'danger');
    setComplaints((prev) => [data as Complaint, ...prev]);
    await pushNotification('Laporan Warga Baru', `${me.full_name} (${me.house_number}) melaporkan ${String(fd.get('category'))} di ${location}.`, 'layanan', 'warning', null);
    setModal(null);
    showToast('Laporan berhasil dikirim', 'success');
  }

  async function handleUpdateComplaintStatus(c: Complaint, status: ComplaintStatus) {
    const { error } = await supabase.from('complaints').update({ status }).eq('id', c.id);
    if (error) return showToast('Gagal memperbarui status.', 'danger');
    setComplaints((prev) => prev.map((x) => (x.id === c.id ? { ...x, status } : x)));
    await pushNotification('Status Laporan Diperbarui', `Laporan di ${c.location} kini ${status}.`, 'layanan', 'brand', c.resident_id);
    showToast(`Status diubah ke ${status}`, 'success');
  }

  async function handleReplyComplaint(e: React.FormEvent<HTMLFormElement>, c: Complaint) {
    e.preventDefault();
    const reply = String(new FormData(e.currentTarget).get('reply')).trim();
    const { error } = await supabase.from('complaints').update({ reply }).eq('id', c.id);
    if (error) return showToast('Gagal menyimpan balasan.', 'danger');
    setComplaints((prev) => prev.map((x) => (x.id === c.id ? { ...x, reply } : x)));
    await pushNotification('Tanggapan Pengurus', `Laporan Anda di ${c.location} telah ditanggapi.`, 'layanan', 'brand', c.resident_id);
    setModal(null);
    showToast('Tanggapan disimpan', 'success');
  }

  async function handleUpdateProfile(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const updated = {
      full_name: String(fd.get('full_name')).trim(),
      house_number: String(fd.get('house_number')).trim().toUpperCase(),
      kk_number: String(fd.get('kk_number') || '').trim() || null,
      phone: String(fd.get('phone') || '').trim() || null,
      emergency_contact: String(fd.get('emergency_contact') || '').trim() || null,
      family_members: String(fd.get('family_members') || '').split(',').map((s) => s.trim()).filter(Boolean),
      vehicles: String(fd.get('vehicles') || '').split(',').map((s) => s.trim()).filter(Boolean)
    };
    const { data, error } = await supabase.from('profiles').update(updated).eq('id', me.id).select().single();
    if (error) return showToast('Gagal memperbarui profil.', 'danger');
    const p = data as Profile;
    setMe(p);
    setResidents((prev) => prev.map((r) => (r.id === p.id ? p : r)));
    setModal(null);
    showToast('Profil warga diperbarui', 'success');
  }

  async function handleChangeOwnPassword(e: React.FormEvent) {
    e.preventDefault();
    if (newOwnPassword.length < 6) {
      showToast('Password baru minimal 6 karakter.', 'warning');
      return;
    }
    setResetLoading(true);
    const { error } = await supabase.auth.updateUser({ password: newOwnPassword });
    setResetLoading(false);
    if (error) {
      showToast(error.message || 'Gagal mengganti password.', 'danger');
      return;
    }
    setNewOwnPassword('');
    showToast('Password akun Anda berhasil diperbarui!', 'success');
  }

  async function handleAdminUpdateResident(e: React.FormEvent<HTMLFormElement>, r: Profile, h: Household) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const payload: Record<string, unknown> = {
      full_name: String(fd.get('full_name')).trim(),
      phone: String(fd.get('phone') || '').trim() || null,
      kk_number: String(fd.get('kk_number') || '').trim() || null,
      emergency_contact: String(fd.get('emergency_contact') || '').trim() || null,
      family_members: String(fd.get('family_members') || '').split(',').map((s) => s.trim()).filter(Boolean),
      vehicles: String(fd.get('vehicles') || '').split(',').map((s) => s.trim()).filter(Boolean)
    };
    if (me.role === 'administrator') {
      const nextRole = String(fd.get('role') || r.role);
      if (['warga', 'pengurus', 'administrator'].includes(nextRole)) {
        payload.role = nextRole;
      }
    }

    const { data, error } = await supabase
      .from('profiles')
      .update(payload)
      .eq('id', r.id)
      .select()
      .single();

    if (error) {
      showToast(error.message || 'Gagal memperbarui profil warga.', 'danger');
      return;
    }

    const updated = data as Profile;
    setResidents((prev) => prev.map((x) => (x.id === updated.id ? updated : x)));
    if (updated.id === me.id) setMe(updated);
    setModal({ type: 'householdDetail', household: h });
    showToast(`Profil ${updated.full_name} diperbarui`, 'success');
  }

  async function handleAdminResetPassword(e: React.FormEvent, r: Profile) {
    e.preventDefault();
    if (tempPassword.length < 6) {
      showToast('Password sementara minimal 6 karakter.', 'warning');
      return;
    }
    setResetLoading(true);
    try {
      const res = await fetch('/api/admin/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: r.id, newPassword: tempPassword })
      });
      const json = await res.json();
      if (!res.ok) {
        showToast(json?.error || 'Gagal mereset password.', 'danger');
        setResetLoading(false);
        return;
      }
      navigator.clipboard?.writeText(tempPassword);
      showToast(`Password ${r.full_name} direset & disalin ke clipboard!`, 'success');
      setTempPassword('');
      setModal(null);
    } catch {
      showToast('Gagal menghubungi server reset password.', 'danger');
    } finally {
      setResetLoading(false);
    }
  }

  function generateTempPassword() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
    let out = '';
    for (let i = 0; i < 8; i++) {
      out += chars[Math.floor(Math.random() * chars.length)];
    }
    setTempPassword(out);
  }

  async function markAllRead() {
    const unreadIds = notifications.filter((n) => !n.is_read).map((n) => n.id);
    if (unreadIds.length) {
      await supabase.from('notifications').update({ is_read: true }).in('id', unreadIds);
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    }
  }

  const pendingResidents = useMemo(
    () => residents.filter((r) => r.account_status === 'pending'),
    [residents]
  );

  const approvedResidents = useMemo(
    () => residents.filter((r) => r.account_status !== 'pending' && r.account_status !== 'rejected' && r.account_status !== 'inactive'),
    [residents]
  );

  async function handleApproveResident(r: Profile) {
    const { error } = await supabase
      .from('profiles')
      .update({
        account_status: 'approved',
        rejection_reason: null,
        deactivated_reason: null,
        deactivated_at: null,
        reactivation_note: null,
        reactivation_requested_at: null,
        approved_by: me.id,
        approved_at: new Date().toISOString()
      })
      .eq('id', r.id);

    if (error) {
      showToast('Gagal menyetujui akun warga.', 'danger');
      return;
    }

    setResidents((prev) =>
      prev.map((x) => (x.id === r.id ? { ...x, account_status: 'approved', rejection_reason: null } : x))
    );
    if (r.household_id) {
      setHouseholds((prev) =>
        prev.map((h) => {
          if (h.id !== r.household_id) return h;
          const cur = h.family_members || [];
          if (cur.includes(r.full_name)) return h;
          return { ...h, family_members: [...cur, r.full_name] };
        })
      );
    }
    await pushNotification(
      'Akun Warga Disetujui',
      `Selamat datang ${r.full_name} (${r.house_number}), akses Warga Kita Anda sudah aktif.`,
      'beranda',
      'brand',
      r.id
    );
    showToast(`${r.full_name} (${r.house_number}) disetujui`, 'success');
  }

  async function handleRejectResident(e: React.FormEvent<HTMLFormElement>, r: Profile) {
    e.preventDefault();
    const reason = String(new FormData(e.currentTarget).get('reason') || '').trim();
    const { error } = await supabase.rpc('reject_pending_resident', {
      p_profile_id: r.id,
      p_reason: reason || null
    });

    if (error) {
      showToast('Gagal menolak pendaftaran. Pastikan migrasi v3+v4 sudah dijalankan.', 'danger');
      return;
    }

    setResidents((prev) =>
      prev.map((x) => (x.id === r.id ? { ...x, account_status: 'rejected', rejection_reason: reason || null } : x))
    );
    setModal(null);
    showToast(`Pendaftaran ${r.full_name} ditolak`, 'warning');
  }

  async function handleUpdateHousehold(e: React.FormEvent<HTMLFormElement>, h: Household) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const head_name = String(fd.get('head_name')).trim() || h.head_name;
    const family_members = String(fd.get('family_members') || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const kk_number = String(fd.get('kk_number') || '').trim() || null;
    const occupancy_status = String(fd.get('occupancy_status') || h.occupancy_status) as 'Pemilik' | 'Kontrak' | 'Kosong';
    const owner_name = String(fd.get('owner_name') || '').trim() || null;
    const owner_phone = String(fd.get('owner_phone') || '').trim() || null;
    const exclude_waste_fee = occupancy_status === 'Kosong' ? true : Boolean(fd.get('exclude_waste_fee'));

    const { data, error } = await supabase
      .from('households')
      .update({
        head_name,
        family_members,
        kk_number,
        occupancy_status,
        owner_name,
        owner_phone,
        exclude_waste_fee,
        updated_at: new Date().toISOString()
      })
      .eq('id', h.id)
      .select()
      .single();

    if (error) {
      showToast('Gagal memperbarui data rumah.', 'danger');
      return;
    }

    const updated = data as Household;
    setHouseholds((prev) => prev.map((x) => (x.id === updated.id ? updated : x)));
    setModal({ type: 'householdDetail', household: updated });
    showToast(`Data Rumah ${updated.house_number} diperbarui`, 'success');
  }

  async function handleDeactivateResident(e: React.FormEvent<HTMLFormElement>, r: Profile, h: Household) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const reason = String(fd.get('reason') || '').trim();
    const markVacant = Boolean(fd.get('mark_vacant'));

    const { data, error } = await supabase.rpc('deactivate_resident', {
      p_profile_id: r.id,
      p_reason: reason || null,
      p_mark_house_vacant: markVacant
    });

    if (error) {
      showToast('Gagal menonaktifkan warga. Pastikan migrasi SQL v7 sudah dijalankan.', 'danger');
      return;
    }

    setResidents((prev) =>
      prev.map((x) => (x.id === r.id ? { ...x, account_status: 'inactive', deactivated_reason: reason || null } : x))
    );
    if (markVacant) {
      const newCode = (data as { new_join_code?: string })?.new_join_code || h.join_code;
      setHouseholds((prev) =>
        prev.map((x) => (x.id === h.id ? { ...x, occupancy_status: 'Kosong', exclude_waste_fee: true, join_code: newCode } : x))
      );
    }
    setModal(null);
    showToast(markVacant ? `${r.full_name} dinonaktifkan & Rumah ${h.house_number} ditandai Kosong` : `${r.full_name} dinonaktifkan`, 'success');
  }

  async function handleSaveBankAccount(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const bank_name = String(fd.get('bank_name') || '').trim();
    const account_number = String(fd.get('account_number') || '').trim();
    const account_holder = String(fd.get('account_holder') || '').trim();
    if (!bank_name || !account_number || !account_holder) {
      showToast('Lengkapi nama bank, nomor rekening, dan atas nama.', 'warning');
      return;
    }
    setBankSaving(true);
    try {
      if (editingBank) {
        const { data, error } = await supabase
          .from('bank_accounts')
          .update({
            bank_name,
            account_number,
            account_holder,
            updated_at: new Date().toISOString()
          })
          .eq('id', editingBank.id)
          .select()
          .single();
        if (error) {
          showToast(`Gagal mengubah rekening: ${error.message}`, 'danger');
          return;
        }
        setBankAccounts((prev) => prev.map((b) => (b.id === editingBank.id ? (data as BankAccount) : b)));
        setEditingBank(null);
        showToast(`Rekening ${bank_name} diperbarui`, 'success');
      } else {
        const { data, error } = await supabase
          .from('bank_accounts')
          .insert({
            bank_name,
            account_number,
            account_holder,
            is_active: true,
            sort_order: bankAccounts.length + 1
          })
          .select()
          .single();
        if (error) {
          showToast(`Gagal menambah rekening: ${error.message}`, 'danger');
          return;
        }
        setBankAccounts((prev) => [...prev, data as BankAccount]);
        e.currentTarget.reset();
        showToast(`Rekening ${bank_name} ditambahkan`, 'success');
      }
    } finally {
      setBankSaving(false);
    }
  }

  async function handleToggleBankActive(b: BankAccount) {
    const { error } = await supabase
      .from('bank_accounts')
      .update({ is_active: !b.is_active, updated_at: new Date().toISOString() })
      .eq('id', b.id);
    if (error) {
      showToast('Gagal mengubah status rekening.', 'danger');
      return;
    }
    setBankAccounts((prev) => prev.map((x) => (x.id === b.id ? { ...x, is_active: !b.is_active } : x)));
    showToast(`${b.bank_name} ${!b.is_active ? 'diaktifkan' : 'dinonaktifkan'}`, 'success');
  }

  async function handleDeleteBankAccount(b: BankAccount) {
    const { error } = await supabase.from('bank_accounts').delete().eq('id', b.id);
    if (error) {
      showToast('Gagal menghapus rekening.', 'danger');
      return;
    }
    setBankAccounts((prev) => prev.filter((x) => x.id !== b.id));
    if (editingBank?.id === b.id) setEditingBank(null);
    showToast(`Rekening ${b.bank_name} dihapus`, 'success');
  }

  async function handleResetJoinCode(h: Household) {
    const { data, error } = await supabase.rpc('reset_household_join_code', {
      p_household_id: h.id
    });
    if (error || !data) {
      showToast('Gagal mereset Kode Gabung Rumah.', 'danger');
      return;
    }
    const newCode = String(data);
    setHouseholds((prev) => prev.map((x) => (x.id === h.id ? { ...x, join_code: newCode } : x)));
    setModal({ type: 'householdDetail', household: { ...h, join_code: newCode } });
    showToast(`Kode Gabung Rumah ${h.house_number} diperbarui: ${newCode}`, 'success');
  }

  const filteredHouseholds = households.filter((h) => {
    const q = wargaSearch.trim().toLowerCase();
    const linked = approvedResidents.filter((r) => r.household_id === h.id || r.house_number.toUpperCase() === h.house_number.toUpperCase());
    const okStatus =
      wargaFilter === 'semua'
        ? true
        : wargaFilter === 'Pengurus'
        ? isPengurus && linked.some((r) => r.role === 'pengurus' || r.role === 'administrator')
        : h.occupancy_status === wargaFilter;
    const okQuery =
      !q ||
      h.house_number.toLowerCase().includes(q) ||
      h.head_name.toLowerCase().includes(q) ||
      h.family_members.some((m) => m.toLowerCase().includes(q)) ||
      h.vehicles.some((v) => v.toLowerCase().includes(q)) ||
      linked.some((r) => r.full_name.toLowerCase().includes(q));
    return okStatus && okQuery;
  });

  const filteredResidents = approvedResidents.filter((r) => {
    const q = wargaSearch.trim().toLowerCase();
    const okStatus =
      wargaFilter === 'semua'
        ? true
        : wargaFilter === 'Pengurus'
        ? isPengurus && (r.role === 'pengurus' || r.role === 'administrator')
        : r.occupancy_status === wargaFilter;
    const okQuery =
      !q ||
      r.full_name.toLowerCase().includes(q) ||
      r.house_number.toLowerCase().includes(q) ||
      r.vehicles.some((v) => v.toLowerCase().includes(q));
    return okStatus && okQuery;
  });

  const filteredComplaints = complaints.filter((c) => layananFilter === 'semua' || c.status === layananFilter);
  const myPaymentThisMonth = paymentLookup.get(`${me.id}:${period}`);
  const myArrears = arrearsByResident.get(me.id) || { periods: [], total: 0 };
  const pctLunas = residents.length ? Math.round((feeCountsSelected.lunas / residents.length) * 100) : 0;

  const getMyPaymentForPeriod = (per: string): FeePayment | undefined => {
    if (myHousehold) {
      const hp = paymentLookup.get(`h:${myHousehold.id}:${per}`);
      if (hp) return hp;
    }
    return paymentLookup.get(`${me.id}:${per}`);
  };

  const isPeriodLockedForMe = (per: string): boolean => {
    const st = getMyPaymentForPeriod(per)?.status;
    return st === 'Lunas' || st === 'Menunggu Verifikasi';
  };

  const myPendingPeriods = useMemo(() => {
    const set = new Set<string>();
    for (const pay of payments) {
      if (pay.status !== 'Menunggu Verifikasi') continue;
      const isMine = pay.resident_id === me.id || (myHousehold && pay.household_id === myHousehold.id);
      if (isMine) set.add(pay.period);
    }
    return Array.from(set).sort();
  }, [payments, me.id, myHousehold]);

  // Periode yang bisa dicentang saat konfirmasi transfer rapel / bayar di muka
  // Bulan yang sudah Lunas atau masih Menunggu Verifikasi otomatis disembunyikan
  const payablePeriodOptions = useMemo(() => {
    const set = new Set<string>([
      ...activePeriodsUpToNow,
      selectedPeriod,
      shiftPeriod(period, 1),
      ...extraPayPeriods
    ]);
    return Array.from(set).sort().filter((per) => {
      const st = getMyPaymentForPeriod(per)?.status;
      return st !== 'Lunas' && st !== 'Menunggu Verifikasi';
    });
  }, [activePeriodsUpToNow, selectedPeriod, period, extraPayPeriods, paymentLookup, me.id, myHousehold]);

  const nextPayPeriodToAdd = useMemo(() => {
    const all = [...payablePeriodOptions, ...myPendingPeriods, ...extraPayPeriods].sort();
    let candidate = shiftPeriod(all.length > 0 ? all[all.length - 1] : period, 1);
    for (let i = 0; i < 24; i++) {
      if (!isPeriodLockedForMe(candidate)) break;
      candidate = shiftPeriod(candidate, 1);
    }
    return candidate;
  }, [payablePeriodOptions, myPendingPeriods, extraPayPeriods, period, paymentLookup, me.id, myHousehold]);

  function handleAddNextPayPeriod() {
    if (extraPayPeriods.length >= 24) {
      showToast('Maksimal 24 bulan tambahan sekaligus.', 'warning');
      return;
    }
    const nextPer = nextPayPeriodToAdd;
    setExtraPayPeriods((prev) => (prev.includes(nextPer) ? prev : [...prev, nextPer].sort()));
    setSelectedPayPeriods((prev) => (prev.includes(nextPer) ? prev : [...prev, nextPer].sort()));
  }

  const totalSelectedPayAmount = useMemo(
    () => selectedPayPeriods.reduce((s, per) => s + calculateHouseholdFee(per, rateHistory, feeComponents, myHousehold, fallbackFee).total, 0),
    [selectedPayPeriods, rateHistory, feeComponents, myHousehold, fallbackFee]
  );

  return (
    <div className="flex min-h-screen bg-slate-100/80">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-white border-r border-slate-200 z-30">
        <div className="flex items-center gap-3 px-6 h-16 border-b border-slate-100">
          <div className="w-9 h-9 rounded-xl bg-brand-700 text-white flex items-center justify-center shadow-sm">
            <Home className="w-5 h-5" />
          </div>
          <div>
            <p className="font-bold text-slate-900 leading-tight">Warga Kita</p>
            <p className="text-[11px] font-medium text-slate-500">{rtName}</p>
          </div>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                onClick={() => setActiveTab(id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition ${
                  active ? 'bg-brand-50 text-brand-700' : 'text-slate-600 hover:bg-slate-50'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{label}</span>
                {id === 'keuangan' && isPengurus && totalPendingVerif > 0 && (
                  <span className="ml-auto text-[10px] px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-700 font-bold">
                    {totalPendingVerif}
                  </span>
                )}
                {id === 'warga' && isPengurus && pendingResidents.length > 0 && (
                  <span className="ml-auto text-[10px] px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-700 font-bold">
                    {pendingResidents.length}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-100 space-y-3">
          <button
            onClick={() => setModal({ type: 'sos' })}
            className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-red-600 hover:bg-red-700 text-white font-semibold text-sm shadow-sm sos-pulse"
          >
            <Siren className="w-4 h-4" />
            <span>Panic Button (SOS)</span>
          </button>

          <div className="bg-slate-50 rounded-xl p-3 border border-slate-200/70">
            <p className="text-xs font-bold text-slate-900 truncate">{me.full_name}</p>
            <p className="text-[11px] text-slate-500 truncate">Rumah {me.house_number} · {roleLabel}</p>
            <div className="flex gap-2 mt-2">
              <button
                onClick={() => setModal({ type: 'editProfile' })}
                className="flex-1 text-[11px] font-semibold py-1.5 rounded-lg bg-white border border-slate-200 text-slate-700"
              >
                Profil Saya
              </button>
              <button
                onClick={handleLogout}
                className="px-2.5 text-[11px] font-semibold py-1.5 rounded-lg bg-white border border-slate-200 text-red-600 flex items-center gap-1"
              >
                <LogOut className="w-3 h-3" /> Keluar
              </button>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 flex flex-col lg:pl-64 min-w-0">
        <header className="sticky top-0 z-20 bg-white/95 backdrop-blur border-b border-slate-200">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="lg:hidden w-8 h-8 rounded-xl bg-brand-700 text-white flex items-center justify-center shrink-0">
                <Home className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h1 className="font-bold text-slate-900 text-base leading-tight truncate">Warga Kita</h1>
                <p className="text-[11px] text-slate-500 truncate">{rtName}</p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                onClick={() => setModal({ type: 'sos' })}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-red-600 hover:bg-red-700 text-white text-xs font-bold shadow-sm"
              >
                <Siren className="w-3.5 h-3.5" />
                <span>SOS</span>
              </button>
              <button
                onClick={() => setModal({ type: 'notif' })}
                aria-label="Notifikasi"
                className="relative w-9 h-9 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-700"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-red-600 text-white text-[10px] font-bold flex items-center justify-center border-2 border-white">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </button>
              <button
                onClick={() => setModal({ type: 'editProfile' })}
                aria-label="Profil Saya"
                className="lg:hidden w-9 h-9 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-700"
              >
                <User className="w-4 h-4" />
              </button>
            </div>
          </div>
        </header>

        {/* Active Emergency Banner */}
        {activeEmergency && (
          <div className="bg-red-600 text-white border-b border-red-700">
            <div className="max-w-4xl mx-auto px-4 sm:px-6 py-3 flex items-start sm:items-center justify-between gap-3">
              <div className="flex items-start gap-2.5 min-w-0">
                <span className="w-8 h-8 rounded-full bg-white/20 flex items-center justify-center shrink-0 animate-pulse">
                  <Siren className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <p className="font-bold text-sm leading-snug">
                    DARURAT {activeEmergency.alert_type.toUpperCase()} — Rumah {activeEmergency.house_number}
                  </p>
                  <p className="text-xs text-red-100">
                    {activeEmergency.reporter_name} · {formatTime(activeEmergency.created_at)}
                    {activeEmergency.note ? ` · ${activeEmergency.note}` : ''}
                  </p>
                </div>
              </div>
              <button
                onClick={handleResolveEmergency}
                className="shrink-0 px-3 py-1.5 rounded-lg bg-white text-red-700 hover:bg-red-50 text-xs font-bold"
              >
                Tandai Aman
              </button>
            </div>
          </div>
        )}

        <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 py-5 pb-24 lg:pb-10">
          {activeTab === 'beranda' && (
            <div className="space-y-5">
              <div className="bg-gradient-to-br from-brand-800 via-brand-700 to-emerald-600 rounded-2xl p-5 text-white shadow-sm">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold bg-white/15 px-2.5 py-1 rounded-full mb-2.5">
                  {isPengurus ? <ShieldCheck className="w-3 h-3" /> : <User className="w-3 h-3" />}
                  {isPengurus ? roleLabel : `Rumah ${me.house_number} · ${me.full_name}`}
                </span>
                <h2 className="text-xl font-bold leading-snug">Halo, {me.full_name.split(' ')[0]}!</h2>
                <p className="text-xs text-emerald-100 mt-1">
                  {isPengurus
                    ? `${totalPendingVerif} konfirmasi iuran menunggu verifikasi · Tarif aktif: ${formatRp(currentMonthFee)}/bln.`
                    : myArrears.periods.length > 0
                      ? `Tunggakan Anda: ${myArrears.periods.length} bulan (${formatRp(myArrears.total)}).`
                      : `Iuran ${formatPeriod(period)} sudah Lunas (${myPaymentThisMonth?.status || 'Lunas'}).`}
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-4">
                  <button onClick={() => { setActiveTab('keuangan'); setKeuanganSubTab('iuran'); }} className="bg-white/15 hover:bg-white/25 rounded-xl py-2.5 px-3 flex items-center gap-2 text-xs font-semibold">
                    <Wallet className="w-4 h-4" /> Iuran
                  </button>
                  <button onClick={() => { setActiveTab('layanan'); setModal({ type: 'addComplaint' }); }} className="bg-white/15 hover:bg-white/25 rounded-xl py-2.5 px-3 flex items-center gap-2 text-xs font-semibold">
                    <Plus className="w-4 h-4" /> Laporan
                  </button>
                  <button onClick={() => setActiveTab('warga')} className="bg-white/15 hover:bg-white/25 rounded-xl py-2.5 px-3 flex items-center gap-2 text-xs font-semibold">
                    <Users className="w-4 h-4" /> Data Warga
                  </button>
                  <button onClick={() => setModal({ type: 'sos' })} className="bg-red-600 hover:bg-red-500 rounded-xl py-2.5 px-3 flex items-center gap-2 text-xs font-bold shadow-sm">
                    <Siren className="w-4 h-4" /> Panic Button
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-sm col-span-2 sm:col-span-1">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-medium text-slate-500">Saldo Kas RT</span>
                    <Wallet className="w-4 h-4 text-brand-700" />
                  </div>
                  <p className="text-lg font-extrabold text-slate-900">{formatRp(financeSummary.saldo)}</p>
                </div>
                <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-sm">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-medium text-slate-500">Iuran {formatPeriod(selectedPeriod).split(' ')[0]}</span>
                    <CheckCircle2 className="w-4 h-4 text-blue-600" />
                  </div>
                  <p className="text-lg font-extrabold text-slate-900">{feeCountsSelected.lunas}/{residents.length} KK</p>
                  <div className="mt-1.5 h-1.5 rounded-full bg-slate-100 overflow-hidden">
                    <div className="h-full bg-brand-600 rounded-full" style={{ width: `${pctLunas}%` }} />
                  </div>
                </div>
                <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-sm">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-medium text-slate-500">Laporan Aktif</span>
                    <Wrench className="w-4 h-4 text-amber-600" />
                  </div>
                  <p className="text-lg font-extrabold text-slate-900">
                    {complaints.filter((c) => c.status !== 'Selesai').length} Laporan
                  </p>
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <section className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-sm">
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="font-bold text-sm flex items-center gap-1.5"><Megaphone className="w-4 h-4 text-brand-700" /> Pengumuman Terbaru</h3>
                    <button onClick={() => setActiveTab('info')} className="text-xs font-semibold text-brand-700">Lihat semua</button>
                  </div>
                  {announcements[0] ? (
                    <div className="bg-slate-50 rounded-xl p-3.5 border border-slate-100">
                      <p className="font-semibold text-sm text-slate-900">{announcements[0].title}</p>
                      <p className="text-xs text-slate-600 mt-1 line-clamp-3">{announcements[0].body}</p>
                    </div>
                  ) : <p className="text-xs text-slate-500">Belum ada pengumuman.</p>}
                </section>

                <section className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-sm">
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="font-bold text-sm flex items-center gap-1.5"><CalendarDays className="w-4 h-4 text-brand-700" /> Agenda Terdekat</h3>
                    <button onClick={() => { setActiveTab('info'); setInfoSubTab('agenda'); }} className="text-xs font-semibold text-brand-700">Jadwal</button>
                  </div>
                  {agendas.length > 0 ? (
                    <div className="space-y-2">
                      {agendas.slice(0, 2).map((g) => (
                        <div key={g.id} className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                          <p className="text-sm font-semibold text-slate-900">{g.title}</p>
                          <p className="text-[11px] text-slate-500 mt-0.5">{formatDate(g.agenda_date)} · {g.time_label}</p>
                        </div>
                      ))}
                    </div>
                  ) : <p className="text-xs text-slate-500">Belum ada agenda.</p>}
                </section>
              </div>
            </div>
          )}

          {activeTab === 'warga' && (
            <div className="space-y-4">
              {isPengurus && pendingResidents.length > 0 && (
                <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="font-bold text-sm text-amber-900 flex items-center gap-1.5">
                      <AlertCircle className="w-4 h-4 text-amber-600" />
                      Menunggu Persetujuan Pengurus RT ({pendingResidents.length})
                    </h3>
                  </div>
                  <div className="space-y-2.5">
                    {pendingResidents.map((r) => (
                      <div key={r.id} className="bg-white rounded-xl p-3.5 border border-amber-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex items-center flex-wrap gap-1.5">
                            <p className="font-bold text-sm text-slate-900 truncate">{r.full_name} · Rumah {r.house_number}</p>
                            {r.reactivation_requested_at && (
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
                                Pengaktifan Ulang
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-slate-500 truncate">{r.email || '-'} · {r.phone || '-'} · {r.occupancy_status}</p>
                          {r.reactivation_note && (
                            <p className="text-[11px] text-indigo-700 mt-0.5">Catatan: {r.reactivation_note}</p>
                          )}
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            onClick={() => handleApproveResident(r)}
                            className="px-3 py-1.5 rounded-lg bg-brand-700 hover:bg-brand-800 text-white text-xs font-bold"
                          >
                            Setujui
                          </button>
                          <button
                            onClick={() => setModal({ type: 'rejectResident', resident: r })}
                            className="px-3 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 text-xs font-bold"
                          >
                            Tolak
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    value={wargaSearch}
                    onChange={(e) => setWargaSearch(e.target.value)}
                    placeholder="Cari nama, no. rumah, atau kendaraan..."
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white border border-slate-200 text-sm"
                  />
                </div>
                <button
                  onClick={() => setModal({ type: 'editProfile' })}
                  className="px-3.5 py-2.5 rounded-xl bg-brand-700 text-white text-xs font-semibold whitespace-nowrap"
                >
                  Edit Profil Saya
                </button>
              </div>

              <div className="flex gap-2 overflow-x-auto no-scrollbar">
                {(['semua', 'Pemilik', 'Kontrak', 'Kosong'] as const).map((f) => (
                  <button
                    key={f}
                    onClick={() => setWargaFilter(f)}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap ${
                      wargaFilter === f ? 'bg-slate-900 text-white' : 'bg-white text-slate-600 border border-slate-200'
                    }`}
                  >
                    {f === 'semua' ? 'Semua Hunian' : f}
                  </button>
                ))}
                {isPengurus && (
                  <button
                    onClick={() => setWargaFilter('Pengurus')}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap flex items-center gap-1 ${
                      wargaFilter === 'Pengurus' ? 'bg-indigo-700 text-white' : 'bg-indigo-50 text-indigo-700 border border-indigo-200'
                    }`}
                  >
                    <ShieldCheck className="w-3.5 h-3.5" />
                    Pengurus & Admin
                  </button>
                )}
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                {filteredHouseholds.map((h) => {
                  const linked = approvedResidents.filter(
                    (r) => r.household_id === h.id || r.house_number.toUpperCase() === h.house_number.toUpperCase()
                  );
                  const memberCount = new Set([
                    h.head_name,
                    ...(h.family_members || []),
                    ...linked.map((r) => r.full_name)
                  ].filter(Boolean)).size;
                  return (
                    <button
                      key={h.id}
                      onClick={() => setModal({ type: 'householdDetail', household: h })}
                      className="text-left bg-white hover:border-brand-300 rounded-2xl p-4 border border-slate-200/80 shadow-sm flex items-start gap-3.5"
                    >
                      <div className="w-12 h-12 rounded-xl bg-brand-50 text-brand-800 font-extrabold text-sm flex items-center justify-center shrink-0">
                        {h.house_number}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <p className="font-bold text-sm text-slate-900 truncate">{h.head_name}</p>
                          <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${h.occupancy_status === 'Pemilik' ? 'bg-brand-50 text-brand-700' : 'bg-amber-50 text-amber-700'}`}>
                            {h.occupancy_status}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                          <p className="text-[11px] text-brand-700 font-semibold">Kepala Keluarga</p>
                          {isPengurus && linked.some((r) => r.role === 'administrator') && (
                            <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-800">
                              Administrator
                            </span>
                          )}
                          {isPengurus && linked.some((r) => r.role === 'pengurus') && (
                            <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-sky-100 text-sky-800">
                              Pengurus
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {memberCount} anggota keluarga · {linked.length} akun terhubung
                        </p>
                        <p className="text-[11px] text-slate-500 mt-1 flex items-center gap-1">
                          <Phone className="w-3 h-3" /> {h.phone || linked[0]?.phone || '-'}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {activeTab === 'keuangan' && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 bg-slate-200/70 p-1 rounded-xl">
                <button
                  onClick={() => setKeuanganSubTab('iuran')}
                  className={`py-2 rounded-lg text-xs font-bold ${keuanganSubTab === 'iuran' ? 'bg-white text-brand-700 shadow-sm' : 'text-slate-600'}`}
                >
                  Iuran & Tunggakan
                </button>
                <button
                  onClick={() => setKeuanganSubTab('kas')}
                  className={`py-2 rounded-lg text-xs font-bold ${keuanganSubTab === 'kas' ? 'bg-white text-brand-700 shadow-sm' : 'text-slate-600'}`}
                >
                  Laporan Kas RT
                </button>
              </div>

              {keuanganSubTab === 'iuran' ? (
                <>
                  {/* Pengaturan Rekening, Tarif & Riwayat Perubahan */}
                  <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-sm space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <div className="flex-1 min-w-0 space-y-2">
                        <p className="text-[11px] font-semibold text-slate-500 uppercase">Transfer Manual</p>
                        {activeBankAccounts.length > 0 ? (
                          <div className="grid sm:grid-cols-2 gap-2">
                            {activeBankAccounts.map((b) => (
                              <div key={b.id} className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 flex items-center justify-between gap-2">
                                <div className="min-w-0">
                                  <p className="text-xs font-extrabold text-slate-900 truncate">{b.bank_name}</p>
                                  <p className="text-xs font-mono font-bold text-brand-700 truncate">{b.account_number}</p>
                                  <p className="text-[10px] text-slate-500 truncate">a.n. {b.account_holder}</p>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => {
                                    navigator.clipboard?.writeText(b.account_number);
                                    showToast(`No. rekening ${b.bank_name} disalin!`, 'success');
                                  }}
                                  className="shrink-0 px-2.5 py-1.5 rounded-lg bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 text-[10px] font-bold flex items-center gap-1"
                                >
                                  <Copy className="w-3 h-3" /> Salin
                                </button>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <div className="flex items-center justify-between gap-2">
                            <p className="font-bold text-slate-900 text-sm">{bankInfo}</p>
                            <button
                              type="button"
                              onClick={() => {
                                navigator.clipboard?.writeText(bankInfo);
                                showToast('Info rekening disalin!', 'success');
                              }}
                              className="shrink-0 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-semibold flex items-center gap-1"
                            >
                              <Copy className="w-3 h-3" /> Salin
                            </button>
                          </div>
                        )}
                        <p className="text-xs text-slate-600">
                          Tarif standar {formatPeriod(selectedPeriod)}: <strong className="text-brand-700">{formatRp(selectedPeriodFee)}</strong> / bln / KK
                        </p>
                        {selectedPeriodComponents.filter((c) => c.is_active).length > 0 && (
                          <div className="flex flex-wrap gap-1.5">
                            {selectedPeriodComponents.filter((c) => c.is_active).map((c) => (
                              <span key={c.code} className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">
                                {c.name}: {formatRp(c.amount)}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                      <div className="flex flex-wrap gap-2 shrink-0">
                        <button
                          onClick={() => setModal({ type: 'rateHistory' })}
                          className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold flex items-center gap-1"
                        >
                          <History className="w-3.5 h-3.5" /> Riwayat Tarif
                        </button>
                        {isPengurus && (
                          <>
                            <button
                              onClick={() => { setEditingBank(null); setModal({ type: 'manageBanks' }); }}
                              className="px-3 py-2 rounded-xl bg-sky-50 hover:bg-sky-100 text-sky-800 border border-sky-200 text-xs font-semibold flex items-center gap-1"
                            >
                              <Landmark className="w-3.5 h-3.5" /> Kelola Rekening
                            </button>
                            <button
                              onClick={() => { setDraftComponents(feeComponents.length > 0 ? feeComponents.map((c) => ({ ...c })) : [{ code: 'keamanan', name: 'Keamanan', amount: 50000, is_active: true, is_waste: false, sort_order: 1 }, { code: 'operasional', name: 'Operasional Lingkungan', amount: 15000, is_active: true, is_waste: false, sort_order: 2 }, { code: 'sampah', name: 'Sampah', amount: 20000, is_active: true, is_waste: true, sort_order: 3 }, { code: 'kas', name: 'Kas RT', amount: 15000, is_active: true, is_waste: false, sort_order: 4 }]); setModal({ type: 'updateRate' }); }}
                              className="px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold flex items-center gap-1"
                            >
                              <Settings2 className="w-3.5 h-3.5" /> Ubah Tarif
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Ringkasan Tunggakan Saya (untuk Warga) */}
                  {myArrears.periods.length > 0 && (
                    <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-start gap-2.5">
                        <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                        <div>
                          <p className="font-bold text-sm text-amber-900">
                            Anda memiliki {myArrears.periods.length} bulan belum lunas ({formatRp(myArrears.total)})
                          </p>
                          <p className="text-xs text-amber-800 mt-0.5">
                            Periode: {myArrears.periods.map((p) => formatPeriod(p)).join(', ')}
                          </p>
                        </div>
                      </div>
                      <button
                        onClick={openPayConfirmModal}
                        className="shrink-0 px-4 py-2 rounded-xl bg-brand-700 hover:bg-brand-800 text-white text-xs font-bold"
                      >
                        Bayar / Rapel Iuran
                      </button>
                    </div>
                  )}

                  {/* Antrean Verifikasi Lintas Bulan (Gabung Rapel -> 1 Baris Uang Masuk) */}
                  {isPengurus && pendingVerificationGroups.length > 0 && (
                    <div className="bg-amber-50/90 border border-amber-200 rounded-2xl p-4 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-extrabold text-amber-900">
                          Antrean Verifikasi Transfer ({pendingVerificationGroups.length})
                        </p>
                        <span className="text-[10px] font-semibold text-amber-700">
                          Rapel otomatis digabung jadi 1 Uang Masuk
                        </span>
                      </div>
                      <div className="space-y-2">
                        {pendingVerificationGroups.map((g) => {
                          const houseLabel = g.household?.house_number || g.resident?.house_number || '-';
                          const nameLabel = g.resident?.full_name || g.household?.head_name || 'Warga';
                          const periodsText = g.items.map((x) => formatPeriod(x.period)).join(', ');
                          return (
                            <div
                              key={g.key}
                              className="bg-white rounded-xl p-3 border border-amber-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                            >
                              <div className="min-w-0">
                                <p className="text-xs font-bold text-slate-900">
                                  Rumah {houseLabel} · {nameLabel}
                                  {g.items.length > 1 && (
                                    <span className="ml-1.5 text-[10px] font-bold px-1.5 py-0.5 rounded bg-brand-50 text-brand-700">
                                      Rapel {g.items.length} bln
                                    </span>
                                  )}
                                </p>
                                <p className="text-[11px] text-slate-600 mt-0.5">
                                  {periodsText} · <strong>{formatRp(g.totalAmount)}</strong> ({g.method})
                                </p>
                                {g.note && <p className="text-[10px] text-slate-400 truncate">{g.note}</p>}
                              </div>
                              <div className="flex items-center gap-1.5 shrink-0 justify-end">
                                {g.proofPayment && (
                                  <button
                                    onClick={() => handleOpenProofModal(g.proofPayment!, `Rumah ${houseLabel} · ${periodsText}`)}
                                    className="px-2.5 py-1.5 rounded-lg bg-sky-50 hover:bg-sky-100 text-sky-700 border border-sky-200 text-[11px] font-semibold flex items-center gap-1"
                                  >
                                    <ImageIcon className="w-3 h-3" /> Bukti
                                  </button>
                                )}
                                {g.resident && (
                                  <>
                                    <button
                                      onClick={() => handleVerifyPaymentGroup(g.resident!, g.items, true)}
                                      className="px-3 py-1.5 rounded-lg bg-brand-700 hover:bg-brand-800 text-white text-[11px] font-bold"
                                    >
                                      Terima{g.items.length > 1 ? ` (${g.items.length} bln)` : ''}
                                    </button>
                                    <button
                                      onClick={() => handleVerifyPaymentGroup(g.resident!, g.items, false)}
                                      className="px-2.5 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 text-[11px] font-semibold"
                                    >
                                      Tolak
                                    </button>
                                  </>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Pemilih Bulan / Periode */}
                  <div className="bg-white rounded-2xl px-4 py-3 border border-slate-200/80 shadow-sm flex items-center justify-between gap-2">
                    <button
                      onClick={() => setSelectedPeriod((p) => shiftPeriod(p, -1))}
                      className="w-9 h-9 rounded-xl bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-700"
                      aria-label="Bulan sebelumnya"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <div className="text-center">
                      <p className="font-bold text-sm text-slate-900">{formatPeriod(selectedPeriod)}</p>
                      <p className="text-[11px] text-slate-500">
                        {feeCountsSelected.lunas} lunas · {feeCountsSelected.verif} cek · {feeCountsSelected.belum} belum
                      </p>
                    </div>
                    <button
                      onClick={() => setSelectedPeriod((p) => shiftPeriod(p, 1))}
                      className="w-9 h-9 rounded-xl bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-700"
                      aria-label="Bulan berikutnya"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Daftar Iuran Seluruh Rumah (1 baris per rumah) */}
                  <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm divide-y divide-slate-100 overflow-hidden">
                    {households.map((h) => {
                      const p = paymentLookup.get(`h:${h.id}:${selectedPeriod}`);
                      const rep = residents.find((r) => r.id === p?.resident_id) || residents.find((r) => r.household_id === h.id) || null;
                      const status = p?.status || 'Belum Bayar';
                      const arr = arrearsByHousehold.get(h.id) || { periods: [], total: 0 };
                      const calc = calculateHouseholdFee(selectedPeriod, rateHistory, feeComponents, h, fallbackFee);
                      return (
                        <div key={h.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-800 font-bold text-xs flex items-center justify-center shrink-0">
                              {h.house_number}
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center flex-wrap gap-1.5">
                                <p className="font-semibold text-sm text-slate-900 truncate">{h.occupancy_status === 'Kosong' && h.owner_name ? `Pemilik: ${h.owner_name}` : h.head_name}</p>
                                {h.occupancy_status === 'Kosong' && (
                                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-200 text-slate-700">Kosong</span>
                                )}
                                {calc.wasteExcluded && (
                                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-blue-50 text-blue-700">Tanpa sampah</span>
                                )}
                              </div>
                              <p className="text-[11px] text-slate-500 truncate">
                                Tagihan: <strong>{formatRp(calc.total)}</strong>/bln
                                {p ? ` · ${p.method} (${formatRp(p.amount)})` : ''}
                              </p>
                              {arr.periods.length > 0 && (
                                <p className="text-[11px] font-semibold text-red-600 mt-0.5">
                                  Tunggak {arr.periods.length} bln · {formatRp(arr.total)}
                                </p>
                              )}
                            </div>
                          </div>
                          <div className="flex items-center gap-2 shrink-0 justify-end">
                            <span className={`text-[11px] font-bold px-2.5 py-1 rounded-full border ${
                              status === 'Lunas' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' :
                              status === 'Menunggu Verifikasi' ? 'bg-amber-50 text-amber-700 border-amber-200' :
                              'bg-red-50 text-red-700 border-red-200'
                            }`}>{status}</span>
                            {p?.proof_path && (isPengurus || p.resident_id === me.id) && (
                              <button
                                onClick={() => handleOpenProofModal(p, `Rumah ${h.house_number} · ${formatPeriod(p.period)}`)}
                                className="px-2.5 py-1 rounded-lg bg-sky-50 hover:bg-sky-100 text-sky-700 border border-sky-200 text-[11px] font-semibold flex items-center gap-1"
                              >
                                <ImageIcon className="w-3 h-3" /> Bukti
                              </button>
                            )}
                            {isPengurus && p && rep && status === 'Menunggu Verifikasi' && (
                              <>
                                <button onClick={() => handleVerifyPayment(rep, p, true)} className="px-2.5 py-1 rounded-lg bg-brand-700 text-white text-[11px] font-semibold">Terima</button>
                                <button onClick={() => handleVerifyPayment(rep, p, false)} className="px-2.5 py-1 rounded-lg bg-red-50 text-red-700 text-[11px] font-semibold">Tolak</button>
                              </>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </>
              ) : (
                <>
                  <div className="grid grid-cols-3 gap-2.5">
                    <div className="bg-white rounded-xl p-3.5 border border-slate-200/80">
                      <p className="text-[11px] text-slate-500">Masuk</p>
                      <p className="text-sm font-extrabold text-emerald-700">{formatRp(financeSummary.masuk)}</p>
                    </div>
                    <div className="bg-white rounded-xl p-3.5 border border-slate-200/80">
                      <p className="text-[11px] text-slate-500">Keluar</p>
                      <p className="text-sm font-extrabold text-red-600">{formatRp(financeSummary.keluar)}</p>
                    </div>
                    <div className="bg-brand-700 text-white rounded-xl p-3.5">
                      <p className="text-[11px] text-emerald-100">Saldo</p>
                      <p className="text-sm font-extrabold">{formatRp(financeSummary.saldo)}</p>
                    </div>
                  </div>
                  <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
                    <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
                      <h3 className="font-bold text-sm">Riwayat Transaksi Kas</h3>
                      {isPengurus && (
                        <button onClick={() => setModal({ type: 'addTx' })} className="px-3 py-1.5 rounded-lg bg-brand-700 text-white text-xs font-semibold flex items-center gap-1">
                          <Plus className="w-3.5 h-3.5" /> Catat Kas
                        </button>
                      )}
                    </div>
                    <div className="divide-y divide-slate-100">
                      {transactions.map((t) => (
                        <div key={t.id} className="p-4 flex items-center justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${t.type === 'masuk' ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-600'}`}>
                              {t.type === 'masuk' ? <ArrowDownLeft className="w-4 h-4" /> : <ArrowUpRight className="w-4 h-4" />}
                            </div>
                            <div className="min-w-0">
                              <p className="font-semibold text-sm text-slate-900 truncate">{t.description}</p>
                              <p className="text-[11px] text-slate-500">{formatDate(t.tx_date)} · {t.category}</p>
                            </div>
                          </div>
                          <span className={`font-bold text-sm shrink-0 ${t.type === 'masuk' ? 'text-emerald-700' : 'text-red-600'}`}>
                            {t.type === 'masuk' ? '+' : '-'}{formatRp(t.amount)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </>
              )}
            </div>
          )}

          {activeTab === 'info' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="grid grid-cols-2 bg-slate-200/70 p-1 rounded-xl flex-1 max-w-xs">
                  <button onClick={() => setInfoSubTab('pengumuman')} className={`py-2 rounded-lg text-xs font-bold ${infoSubTab === 'pengumuman' ? 'bg-white text-brand-700 shadow-sm' : 'text-slate-600'}`}>
                    Pengumuman
                  </button>
                  <button onClick={() => setInfoSubTab('agenda')} className={`py-2 rounded-lg text-xs font-bold ${infoSubTab === 'agenda' ? 'bg-white text-brand-700 shadow-sm' : 'text-slate-600'}`}>
                    Agenda & Ronda
                  </button>
                </div>
                {isPengurus && (
                  <button onClick={() => setModal({ type: 'addInfo' })} className="px-3.5 py-2.5 rounded-xl bg-brand-700 text-white text-xs font-semibold flex items-center gap-1">
                    <Plus className="w-4 h-4" /> {infoSubTab === 'pengumuman' ? 'Buat' : 'Tambah'}
                  </button>
                )}
              </div>

              {infoSubTab === 'pengumuman' ? (
                <div className="space-y-3">
                  {announcements.map((a) => (
                    <article key={a.id} className={`bg-white rounded-2xl p-4 border shadow-sm ${a.pinned ? 'border-brand-300' : 'border-slate-200/80'}`}>
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <div className="flex items-center gap-2">
                          {a.pinned && <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-brand-700 text-white"><Pin className="w-2.5 h-2.5" /> Disematkan</span>}
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">{a.category}</span>
                        </div>
                        <span className="text-[11px] text-slate-400">{formatDate(a.created_at)}</span>
                      </div>
                      <h3 className="font-bold text-slate-900">{a.title}</h3>
                      <p className="text-sm text-slate-600 mt-1">{a.body}</p>
                    </article>
                  ))}
                </div>
              ) : (
                <div className="space-y-3">
                  {agendas.map((g) => (
                    <div key={g.id} className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-sm">
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-brand-50 text-brand-700">{g.agenda_type}</span>
                      <h3 className="font-bold text-slate-900 mt-1.5">{g.title}</h3>
                      <p className="text-xs text-slate-500 mt-1 flex items-center gap-1"><Clock className="w-3.5 h-3.5" /> {formatDate(g.agenda_date)} · {g.time_label}</p>
                      <p className="text-xs text-slate-500 mt-0.5 flex items-center gap-1"><MapPin className="w-3.5 h-3.5" /> {g.location}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'layanan' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
                  {(['semua', 'Menunggu', 'Diproses', 'Selesai'] as const).map((f) => (
                    <button
                      key={f}
                      onClick={() => setLayananFilter(f)}
                      className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap ${
                        layananFilter === f ? 'bg-slate-900 text-white' : 'bg-white text-slate-600 border border-slate-200'
                      }`}
                    >
                      {f === 'semua' ? 'Semua' : f}
                    </button>
                  ))}
                </div>
                <button onClick={() => setModal({ type: 'addComplaint' })} className="shrink-0 px-3.5 py-2 rounded-xl bg-brand-700 text-white text-xs font-semibold flex items-center gap-1">
                  <Plus className="w-4 h-4" /> Buat Laporan
                </button>
              </div>

              <div className="space-y-3">
                {filteredComplaints.map((c) => (
                  <div key={c.id} className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-sm">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">{c.category}</span>
                        <h3 className="font-bold text-sm text-slate-900 mt-1">{c.location}</h3>
                      </div>
                      <span className="text-[10px] font-bold px-2.5 py-1 rounded-full border border-slate-200 bg-slate-50">{c.status}</span>
                    </div>
                    <p className="text-sm text-slate-600 mt-1.5">{c.description}</p>
                    <p className="text-[11px] text-slate-400 mt-1.5">Pelapor: {c.resident_name} (Rumah {c.house_number})</p>
                    {c.reply && (
                      <div className="mt-2.5 p-3 rounded-xl bg-brand-50 text-xs text-brand-900 border border-brand-100">
                        <strong>Tanggapan Pengurus:</strong> {c.reply}
                      </div>
                    )}
                    {isPengurus && (
                      <div className="mt-3 pt-3 border-t border-slate-100 flex flex-wrap gap-2">
                        <button onClick={() => handleUpdateComplaintStatus(c, 'Diproses')} className="px-3 py-1 rounded-lg text-[11px] font-semibold bg-blue-50 text-blue-700">Diproses</button>
                        <button onClick={() => handleUpdateComplaintStatus(c, 'Selesai')} className="px-3 py-1 rounded-lg text-[11px] font-semibold bg-emerald-50 text-emerald-700">Selesai</button>
                        <button onClick={() => setModal({ type: 'replyComplaint', complaint: c })} className="px-3 py-1 rounded-lg text-[11px] font-semibold bg-slate-100 text-slate-700">Balas</button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </main>

        {/* Mobile Bottom Navigation */}
        <nav className="lg:hidden fixed bottom-0 inset-x-0 bg-white/95 backdrop-blur border-t border-slate-200 z-30">
          <div className="grid grid-cols-5 h-16 max-w-lg mx-auto">
            {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  onClick={() => setActiveTab(id)}
                  className={`flex flex-col items-center justify-center gap-0.5 ${active ? 'text-brand-700' : 'text-slate-400'}`}
                >
                  <div className={`px-3 py-1 rounded-full ${active ? 'bg-brand-50' : ''}`}>
                    <Icon className="w-5 h-5" />
                  </div>
                  <span className="text-[10px] font-semibold">{label}</span>
                </button>
              );
            })}
          </div>
        </nav>
      </div>

      {/* Modal Root */}
      {modal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center">
          <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-[2px]" onClick={() => setModal(null)} />
          <div className="relative z-10 w-full sm:max-w-lg max-h-[90vh] bg-white rounded-t-2xl sm:rounded-2xl shadow-2xl flex flex-col overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
              <h2 className="font-bold text-slate-900 text-base">
                {modal.type === 'sos' && 'Panic Button — Sinyal Darurat'}
                {modal.type === 'notif' && 'Notifikasi'}
                {modal.type === 'wargaDetail' && `Detail Rumah ${modal.resident.house_number}`}
                {modal.type === 'householdDetail' && `Rumah ${modal.household.house_number} — ${modal.household.head_name}`}
                {modal.type === 'editProfile' && 'Profil Warga Saya'}
                {modal.type === 'payConfirm' && 'Konfirmasi Transfer Iuran (Rapel)'}
                {modal.type === 'viewProof' && 'Bukti Transfer Iuran'}
                {modal.type === 'manageBanks' && 'Kelola Rekening Bank RT'}
                {modal.type === 'updateRate' && 'Ubah Tarif Iuran Bulanan'}
                {modal.type === 'rateHistory' && 'Riwayat Perubahan Tarif Iuran'}
                {modal.type === 'addTx' && 'Catat Transaksi Kas RT'}
                {modal.type === 'addInfo' && (infoSubTab === 'pengumuman' ? 'Buat Pengumuman' : 'Tambah Agenda')}
                {modal.type === 'addComplaint' && 'Buat Laporan Warga'}
                {modal.type === 'replyComplaint' && 'Balas Laporan Warga'}
                {modal.type === 'rejectResident' && 'Tolak Pendaftaran Warga'}
                {modal.type === 'deactivateResident' && 'Nonaktifkan Warga / Pindah Keluar'}
                {modal.type === 'editResident' && `Edit Profil — ${modal.resident.full_name}`}
                {modal.type === 'resetPassword' && `Reset Password — ${modal.resident.full_name}`}
              </h2>
              <button onClick={() => setModal(null)} className="w-8 h-8 rounded-full hover:bg-slate-100 flex items-center justify-center">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4">
              {modal.type === 'sos' && (
                <form onSubmit={handleTriggerSos} className="space-y-4">
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      { id: 'Keamanan / Maling', icon: ShieldAlert },
                      { id: 'Kebakaran', icon: Flame },
                      { id: 'Medis / Ambulans', icon: HeartPulse },
                      { id: 'Bencana / Banjir', icon: CloudRain }
                    ].map(({ id, icon: Icon }, i) => (
                      <label key={id} className="cursor-pointer">
                        <input type="radio" name="sosType" value={id} defaultChecked={i === 0} className="peer sr-only" />
                        <div className="p-3 rounded-xl border border-slate-200 peer-checked:border-red-600 peer-checked:bg-red-50 peer-checked:text-red-700 flex items-center gap-2 text-xs font-semibold">
                          <Icon className="w-4 h-4 shrink-0" />
                          <span>{id}</span>
                        </div>
                      </label>
                    ))}
                  </div>
                  <input name="sosHouse" defaultValue={me.house_number} required placeholder="Nomor rumah" className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm" />
                  <input name="sosNote" placeholder="Catatan singkat (opsional)" className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm" />
                  <button type="submit" className="w-full py-3 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold text-sm">
                    Kirim Sinyal Darurat Sekarang
                  </button>
                </form>
              )}

              {modal.type === 'notif' && (
                <div className="space-y-3">
                  <div className="flex justify-between items-center">
                    <span className="text-xs text-slate-500">{unreadCount} belum dibaca</span>
                    <button onClick={markAllRead} className="text-xs font-semibold text-brand-700">Tandai semua dibaca</button>
                  </div>
                  {notifications.length === 0 ? (
                    <p className="text-sm text-slate-500 text-center py-6">Tidak ada notifikasi.</p>
                  ) : notifications.map((n) => (
                    <button
                      key={n.id}
                      onClick={() => { setActiveTab((n.target_tab as TabId) || 'beranda'); setModal(null); }}
                      className={`w-full text-left p-3.5 rounded-xl border ${n.is_read ? 'bg-white border-slate-100' : 'bg-brand-50/60 border-brand-200'}`}
                    >
                      <p className={`text-xs font-bold ${n.notif_type === 'danger' ? 'text-red-700' : 'text-slate-900'}`}>{n.title}</p>
                      <p className="text-xs text-slate-600 mt-0.5">{n.message}</p>
                    </button>
                  ))}
                </div>
              )}

              {modal.type === 'householdDetail' && (() => {
                const h = modal.household;
                const linked = approvedResidents.filter(
                  (r) => r.household_id === h.id || r.house_number.toUpperCase() === h.house_number.toUpperCase()
                );
                const allMembers = Array.from(new Set([
                  ...(h.family_members || []),
                  ...linked.map((r) => r.full_name)
                ].filter(Boolean)));
                const canSeeJoinCode = isPengurus || myHousehold?.id === h.id;
                return (
                  <div className="space-y-3 text-sm">
                    <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
                      <div>
                        <p className="text-[11px] font-semibold text-brand-700 uppercase">Kepala Keluarga</p>
                        <p className="font-bold text-base text-slate-900">{h.head_name}</p>
                      </div>
                      <span className={`text-[10px] font-bold px-2.5 py-1 rounded-full ${h.occupancy_status === 'Pemilik' ? 'bg-brand-50 text-brand-700' : 'bg-amber-50 text-amber-700'}`}>
                        {h.occupancy_status}
                      </span>
                    </div>

                    {canSeeJoinCode && h.join_code && (
                      <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3 flex items-center justify-between gap-2">
                        <div>
                          <p className="text-[10px] font-semibold text-emerald-800 uppercase">Kode Gabung Rumah</p>
                          <p className="font-mono font-extrabold text-brand-800 tracking-wider">{h.join_code}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard?.writeText(h.join_code);
                            showToast('Kode Gabung Rumah disalin!', 'success');
                          }}
                          className="px-2.5 py-1 rounded-lg bg-brand-700 text-white text-[11px] font-bold"
                        >
                          Salin
                        </button>
                        {isPengurus && (
                          <button
                            type="button"
                            onClick={() => handleResetJoinCode(h)}
                            className="px-2.5 py-1 rounded-lg bg-white border border-emerald-300 text-emerald-800 text-[11px] font-bold"
                          >
                            Reset
                          </button>
                        )}
                      </div>
                    )}

                    <div className="bg-slate-50 rounded-xl p-3">
                      <p className="text-[11px] text-slate-500">Nomor KK</p>
                      <p className="font-mono font-semibold">{isPengurus ? (h.kk_number || '-') : maskKK(h.kk_number)}</p>
                    </div>

                    <div className="bg-slate-50 rounded-xl p-3">
                      <p className="text-[11px] text-slate-500 mb-1.5">Akun Warga Terhubung ({linked.length})</p>
                      {linked.length === 0 ? (
                        <p className="text-xs text-slate-400">Belum ada akun login terhubung.</p>
                      ) : (
                        <ul className="space-y-1 text-xs">
                          {linked.map((acc) => (
                            <li key={acc.id} className="flex items-center justify-between gap-2">
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5 min-w-0">
                                  <span className="font-semibold text-slate-800 truncate">{acc.full_name}</span>
                                  {isPengurus && acc.role === 'administrator' && (
                                    <span className="shrink-0 text-[9px] font-bold px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-800">
                                      Administrator
                                    </span>
                                  )}
                                  {isPengurus && acc.role === 'pengurus' && (
                                    <span className="shrink-0 text-[9px] font-bold px-1.5 py-0.5 rounded bg-sky-100 text-sky-800">
                                      Pengurus
                                    </span>
                                  )}
                                </div>
                                <span className="text-[10px] text-slate-500">{acc.email || acc.phone || ''}</span>
                              </div>
                              {isPengurus && (
                                <div className="flex items-center gap-1 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() => setModal({ type: 'editResident', resident: acc, household: h })}
                                    className="px-2 py-1 rounded-lg bg-slate-200 hover:bg-slate-300 text-slate-800 text-[10px] font-bold"
                                  >
                                    Edit
                                  </button>
                                  {(me.role === 'administrator' || acc.role !== 'administrator') && (
                                    <button
                                      type="button"
                                      onClick={() => { setTempPassword(''); setModal({ type: 'resetPassword', resident: acc }); }}
                                      className="px-2 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-[10px] font-bold"
                                    >
                                      Reset PW
                                    </button>
                                  )}
                                  {acc.id !== me.id && acc.role !== 'administrator' && (
                                    <button
                                      type="button"
                                      onClick={() => setModal({ type: 'deactivateResident', resident: acc, household: h })}
                                      className="px-2 py-1 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 text-[10px] font-bold"
                                    >
                                      Nonaktif
                                    </button>
                                  )}
                                </div>
                              )}
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>

                    <div className="bg-slate-50 rounded-xl p-3">
                      <p className="text-[11px] text-slate-500 mb-1">Anggota Keluarga ({allMembers.length})</p>
                      <p className="text-xs text-slate-700">{allMembers.length ? allMembers.join(', ') : 'Belum diisi'}</p>
                    </div>

                    <div className="bg-slate-50 rounded-xl p-3">
                      <p className="text-[11px] text-slate-500 mb-1 flex items-center gap-1"><Car className="w-3.5 h-3.5" /> Kendaraan</p>
                      <p className="text-xs text-slate-700">{h.vehicles.length ? h.vehicles.join(', ') : 'Belum diisi'}</p>
                    </div>

                    {isPengurus && (
                      <form onSubmit={(e) => handleUpdateHousehold(e, h)} className="pt-3 border-t border-slate-200 space-y-2.5">
                        <p className="text-xs font-bold text-slate-800">Kelola Keluarga (Khusus Pengurus RT)</p>
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-600 mb-1">Kepala Keluarga</label>
                          <input name="head_name" defaultValue={h.head_name} required className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs" />
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label className="block text-[11px] font-semibold text-slate-600 mb-1">Status Hunian</label>
                            <select name="occupancy_status" defaultValue={h.occupancy_status} className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white">
                              <option value="Pemilik">Pemilik</option>
                              <option value="Kontrak">Kontrak</option>
                              <option value="Kosong">Kosong</option>
                            </select>
                          </div>
                          <div>
                            <label className="block text-[11px] font-semibold text-slate-600 mb-1">Nomor KK</label>
                            <input name="kk_number" defaultValue={h.kk_number || ''} className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs" />
                          </div>
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label className="block text-[11px] font-semibold text-slate-600 mb-1">Nama Pemilik Asli (Kontrak/Kosong)</label>
                            <input name="owner_name" defaultValue={h.owner_name || ''} placeholder="Opsional" className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs" />
                          </div>
                          <div>
                            <label className="block text-[11px] font-semibold text-slate-600 mb-1">No. HP Pemilik Asli</label>
                            <input name="owner_phone" defaultValue={h.owner_phone || ''} placeholder="0812-xxxx" className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs" />
                          </div>
                        </div>
                        <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                          <input type="checkbox" name="exclude_waste_fee" defaultChecked={Boolean(h.exclude_waste_fee) || h.occupancy_status === 'Kosong'} />
                          Kecualikan iuran Sampah (kelola sendiri / rumah kosong)
                        </label>
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-600 mb-1">Daftar Anggota Keluarga (pisahkan koma)</label>
                          <textarea name="family_members" rows={2} defaultValue={allMembers.join(', ')} className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs" />
                        </div>
                        <button type="submit" className="w-full py-2 rounded-xl bg-brand-700 hover:bg-brand-800 text-white text-xs font-bold">
                          Simpan Perubahan Rumah
                        </button>
                      </form>
                    )}
                  </div>
                );
              })()}

              {modal.type === 'wargaDetail' && (
                <div className="space-y-3 text-sm">
                  <p className="font-bold text-base">{modal.resident.full_name} ({modal.resident.house_number})</p>
                  <div className="bg-slate-50 rounded-xl p-3">
                    <p className="text-[11px] text-slate-500">Nomor KK</p>
                    <p className="font-mono font-semibold">{isPengurus ? (modal.resident.kk_number || '-') : maskKK(modal.resident.kk_number)}</p>
                  </div>
                  <div className="bg-slate-50 rounded-xl p-3">
                    <p className="text-[11px] text-slate-500">No. HP / WhatsApp</p>
                    <p className="font-semibold">{modal.resident.phone || '-'}</p>
                  </div>
                  <div className="bg-slate-50 rounded-xl p-3">
                    <p className="text-[11px] text-slate-500 mb-1">Anggota Keluarga</p>
                    <p className="text-xs">{modal.resident.family_members.length ? modal.resident.family_members.join(', ') : 'Belum diisi'}</p>
                  </div>
                  <div className="bg-slate-50 rounded-xl p-3">
                    <p className="text-[11px] text-slate-500 mb-1 flex items-center gap-1"><Car className="w-3.5 h-3.5" /> Kendaraan</p>
                    <p className="text-xs">{modal.resident.vehicles.length ? modal.resident.vehicles.join(', ') : 'Belum diisi'}</p>
                  </div>
                  <div className="bg-red-50 rounded-xl p-3 border border-red-100">
                    <p className="text-[11px] text-red-700">Kontak Darurat</p>
                    <p className="font-semibold text-xs text-red-900">{modal.resident.emergency_contact || '-'}</p>
                  </div>
                </div>
              )}

              {modal.type === 'editProfile' && (
                <form onSubmit={handleUpdateProfile} className="space-y-3">
                  {myHousehold?.join_code && (
                    <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3 flex items-center justify-between gap-2">
                      <div>
                        <p className="text-[11px] font-semibold text-emerald-800">Kode Gabung Rumah {myHousehold.house_number}</p>
                        <p className="text-base font-mono font-extrabold text-brand-800 tracking-wider">{myHousehold.join_code}</p>
                        <p className="text-[10px] text-emerald-700">Bagikan kode ini ke pasangan/keluarga agar bisa daftar akun sendiri di rumah yang sama.</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(myHousehold.join_code);
                          showToast('Kode Gabung Rumah disalin!', 'success');
                        }}
                        className="shrink-0 px-3 py-1.5 rounded-lg bg-brand-700 text-white text-[11px] font-bold"
                      >
                        Salin
                      </button>
                    </div>
                  )}
                  <div className="grid grid-cols-3 gap-2">
                    <input name="house_number" defaultValue={me.house_number} required placeholder="No. Rumah" className="px-3 py-2 rounded-xl border border-slate-200 text-sm" />
                    <input name="full_name" defaultValue={me.full_name} required placeholder="Nama Lengkap" className="col-span-2 px-3 py-2 rounded-xl border border-slate-200 text-sm" />
                  </div>
                  <input name="kk_number" defaultValue={me.kk_number || ''} placeholder="Nomor KK (16 digit)" className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm" />
                  <input name="phone" defaultValue={me.phone || ''} placeholder="No. HP / WhatsApp" className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm" />
                  <input name="emergency_contact" defaultValue={me.emergency_contact || ''} placeholder="Kontak Darurat (Nama · No. HP)" className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm" />
                  <input name="family_members" defaultValue={me.family_members.join(', ')} placeholder="Anggota keluarga (pisahkan koma)" className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm" />
                  <input name="vehicles" defaultValue={me.vehicles.join(', ')} placeholder="Kendaraan & plat nomor (pisahkan koma)" className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm" />
                  <button type="submit" className="w-full py-2.5 rounded-xl bg-brand-700 text-white font-bold text-sm">Simpan Profil</button>
                  <PushNotificationToggle onToast={showToast} />
                  <div className="pt-3 mt-2 border-t border-slate-200 space-y-2">
                    <p className="text-xs font-bold text-slate-800">Ubah Password Akun Saya</p>
                    <div className="flex gap-2">
                      <input
                        type="password"
                        value={newOwnPassword}
                        onChange={(e) => setNewOwnPassword(e.target.value)}
                        placeholder="Password baru (min. 6 karakter)"
                        className="flex-1 px-3 py-2 rounded-xl border border-slate-200 text-xs"
                      />
                      <button
                        type="button"
                        disabled={resetLoading || newOwnPassword.length < 6}
                        onClick={(e) => handleChangeOwnPassword(e as unknown as React.FormEvent)}
                        className="px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-xs font-bold whitespace-nowrap"
                      >
                        Ganti
                      </button>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="w-full py-2.5 rounded-xl bg-red-50 hover:bg-red-100 text-red-700 font-bold text-sm flex items-center justify-center gap-1.5 border border-red-200"
                  >
                    <LogOut className="w-4 h-4" /> Keluar dari Akun
                  </button>
                </form>
              )}

              {modal.type === 'payConfirm' && (
                <form onSubmit={handlePayConfirm} className="space-y-3">
                  {myPendingPeriods.length > 0 && (
                    <div className="bg-amber-50 border border-amber-200 rounded-xl p-2.5 text-[11px] text-amber-800">
                      Bulan <strong>{myPendingPeriods.map((x) => formatPeriod(x)).join(', ')}</strong> sedang <strong>menunggu verifikasi pengurus</strong> sehingga tidak bisa dikonfirmasi ulang sampai diproses.
                    </div>
                  )}
                  <div>
                    <p className="text-xs font-bold text-slate-700 mb-2">Pilih Bulan yang Dibayar:</p>
                    <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                      {payablePeriodOptions.map((per) => {
                        const checked = selectedPayPeriods.includes(per);
                        const amt = calculateHouseholdFee(per, rateHistory, feeComponents, myHousehold, fallbackFee).total;
                        return (
                          <label key={per} className={`flex items-center justify-between p-2.5 rounded-xl border cursor-pointer text-xs ${checked ? 'bg-brand-50 border-brand-300' : 'bg-white border-slate-200'}`}>
                            <span className="flex items-center gap-2 font-semibold">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={(e) => {
                                  if (e.target.checked) setSelectedPayPeriods((prev) => [...prev, per].sort());
                                  else setSelectedPayPeriods((prev) => prev.filter((x) => x !== per));
                                }}
                              />
                              {formatPeriod(per)}
                            </span>
                            <span className="font-bold text-slate-800">{formatRp(amt)}</span>
                          </label>
                        );
                      })}
                    </div>
                    <button
                      type="button"
                      onClick={handleAddNextPayPeriod}
                      className="mt-2 w-full py-2 rounded-xl border border-dashed border-brand-300 bg-brand-50/50 hover:bg-brand-50 text-brand-700 text-xs font-bold flex items-center justify-center gap-1"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Tambah Bulan Berikutnya ({formatPeriod(nextPayPeriodToAdd)})
                    </button>
                  </div>
                  <div className="bg-slate-50 rounded-xl p-3 flex items-center justify-between text-xs">
                    <span className="text-slate-600">Total Transfer ({selectedPayPeriods.length} bln)</span>
                    <span className="font-extrabold text-brand-700 text-sm">{formatRp(totalSelectedPayAmount)}</span>
                  </div>
                  <select name="method" className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white">
                    {activeBankAccounts.length > 0 ? (
                      activeBankAccounts.map((b) => (
                        <option key={b.id} value={`${b.bank_name} (${b.account_number})`}>
                          Transfer {b.bank_name} · {b.account_number}
                        </option>
                      ))
                    ) : (
                      <>
                        <option value="BCA">Transfer BCA</option>
                        <option value="BRI">Transfer BRI</option>
                        <option value="Mandiri">Transfer Mandiri</option>
                      </>
                    )}
                    <option value="Tunai">Tunai ke Bendahara</option>
                  </select>
                  <input name="note" required defaultValue={`a.n. ${me.full_name}`} placeholder="Nama pengirim / catatan" className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm" />
                  <div className="space-y-1.5">
                    <label className="text-[11px] font-bold text-slate-700 block">
                      Lampiran Bukti Transfer <span className="font-normal text-slate-400">(opsional, otomatis dikompresi)</span>
                    </label>
                    <label className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl border border-dashed border-slate-300 bg-slate-50 hover:bg-slate-100 cursor-pointer text-xs text-slate-600">
                      <span className="flex items-center gap-2 truncate">
                        <Upload className="w-4 h-4 text-brand-700 shrink-0" />
                        <span className="truncate">
                          {proofFile ? `${proofFile.name} (${formatKb(proofFile.size)})` : 'Pilih foto / screenshot transfer (JPG/PNG/WebP)'}
                        </span>
                      </span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0] || null;
                          setProofFile(f);
                        }}
                      />
                    </label>
                    {proofFile && (
                      <button
                        type="button"
                        onClick={() => setProofFile(null)}
                        className="text-[11px] font-semibold text-red-600 hover:underline"
                      >
                        Hapus lampiran
                      </button>
                    )}
                  </div>
                  <button
                    type="submit"
                    disabled={proofUploading || selectedPayPeriods.length === 0}
                    className="w-full py-2.5 rounded-xl bg-brand-700 hover:bg-brand-800 disabled:opacity-60 text-white font-bold text-sm"
                  >
                    {proofUploading ? 'Mengompresi & Mengirim...' : 'Kirim Konfirmasi Pembayaran'}
                  </button>
                </form>
              )}

              {modal.type === 'viewProof' && (
                <div className="space-y-3">
                  <div className="bg-slate-50 rounded-xl p-3 text-xs space-y-0.5">
                    <p className="font-bold text-slate-900">{modal.label}</p>
                    <p className="text-slate-600">
                      {modal.payment.method} · <strong>{formatRp(modal.payment.amount)}</strong> · Status: <strong>{modal.payment.status}</strong>
                    </p>
                    {modal.payment.note && <p className="text-slate-500">Catatan: {modal.payment.note}</p>}
                  </div>
                  {proofViewLoading ? (
                    <div className="py-12 text-center text-xs text-slate-500">Memuat bukti transfer...</div>
                  ) : proofViewError ? (
                    <div className="py-8 text-center text-xs text-red-600 bg-red-50 rounded-xl p-3">{proofViewError}</div>
                  ) : proofViewUrl ? (
                    <div className="space-y-2">
                      <img
                        src={proofViewUrl}
                        alt="Bukti Transfer Iuran"
                        className="w-full max-h-[60vh] object-contain rounded-xl border border-slate-200 bg-slate-50"
                      />
                      <a
                        href={proofViewUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="block w-full text-center py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold"
                      >
                        Buka Ukuran Penuh
                      </a>
                    </div>
                  ) : null}
                </div>
              )}

              {modal.type === 'manageBanks' && (
                <div className="space-y-4">
                  <form key={editingBank?.id || 'new-bank'} onSubmit={handleSaveBankAccount} className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-2.5">
                    <p className="text-xs font-bold text-slate-800">
                      {editingBank ? `Edit Rekening ${editingBank.bank_name}` : 'Tambah Rekening Baru'}
                    </p>
                    <input
                      name="bank_name"
                      required
                      defaultValue={editingBank?.bank_name || ''}
                      placeholder="Nama Bank (misal: BCA, BRI, Bank Jatim)"
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm"
                    />
                    <input
                      name="account_number"
                      required
                      defaultValue={editingBank?.account_number || ''}
                      placeholder="Nomor Rekening"
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm font-mono"
                    />
                    <input
                      name="account_holder"
                      required
                      defaultValue={editingBank?.account_holder || ''}
                      placeholder="Atas Nama (misal: Kas RT 04)"
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm"
                    />
                    <div className="flex gap-2">
                      <button
                        type="submit"
                        disabled={bankSaving}
                        className="flex-1 py-2 rounded-xl bg-brand-700 hover:bg-brand-800 disabled:opacity-60 text-white text-xs font-bold"
                      >
                        {bankSaving ? 'Menyimpan...' : editingBank ? 'Simpan Perubahan' : 'Tambah Rekening'}
                      </button>
                      {editingBank && (
                        <button
                          type="button"
                          onClick={() => setEditingBank(null)}
                          className="px-3 py-2 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-700 text-xs font-bold"
                        >
                          Batal
                        </button>
                      )}
                    </div>
                  </form>

                  <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                    {bankAccounts.length === 0 ? (
                      <p className="text-xs text-slate-500 text-center py-4">
                        Belum ada rekening tersimpan di database. Sementara menggunakan info rekening dari Vercel.
                      </p>
                    ) : (
                      bankAccounts.map((b) => (
                        <div key={b.id} className="rounded-xl border border-slate-200 p-3 flex items-center justify-between gap-2 bg-white">
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <p className="text-xs font-bold text-slate-900 truncate">{b.bank_name}</p>
                              <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full ${b.is_active ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-200 text-slate-600'}`}>
                                {b.is_active ? 'Aktif' : 'Nonaktif'}
                              </span>
                            </div>
                            <p className="text-xs font-mono text-brand-700 truncate">{b.account_number}</p>
                            <p className="text-[10px] text-slate-500 truncate">a.n. {b.account_holder}</p>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => setEditingBank(b)}
                              className="px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[10px] font-bold"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => handleToggleBankActive(b)}
                              className="px-2 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 text-[10px] font-bold"
                            >
                              {b.is_active ? 'Nonaktif' : 'Aktifkan'}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteBankAccount(b)}
                              className="px-2 py-1 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 text-[10px] font-bold"
                            >
                              Hapus
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}

              {modal.type === 'updateRate' && (
                <form onSubmit={handleUpdateFeeRate} className="space-y-3">
                  <div className="bg-slate-50 rounded-xl p-3 text-xs text-slate-600">
                    Atur nominal tiap komponen iuran di bawah. Rumah <strong>Kosong</strong> atau yang mengelola sampah sendiri otomatis dikecualikan dari komponen bertanda <strong>Sampah</strong>.
                  </div>
                  <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                    {draftComponents.map((comp, idx) => (
                      <div key={idx} className="p-2.5 rounded-xl border border-slate-200 bg-white space-y-2">
                        <div className="grid grid-cols-5 gap-2">
                          <input
                            value={comp.name}
                            onChange={(e) => {
                              const next = [...draftComponents];
                              next[idx] = { ...next[idx], name: e.target.value };
                              setDraftComponents(next);
                            }}
                            placeholder="Nama komponen"
                            className="col-span-3 px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-medium"
                          />
                          <input
                            type="number"
                            min={0}
                            step={1000}
                            value={comp.amount}
                            onChange={(e) => {
                              const next = [...draftComponents];
                              next[idx] = { ...next[idx], amount: Number(e.target.value) };
                              setDraftComponents(next);
                            }}
                            className="col-span-2 px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-bold text-right"
                          />
                        </div>
                        <div className="flex items-center justify-between text-[11px] text-slate-600">
                          <label className="flex items-center gap-1.5 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={comp.is_active}
                              onChange={(e) => {
                                const next = [...draftComponents];
                                next[idx] = { ...next[idx], is_active: e.target.checked };
                                setDraftComponents(next);
                              }}
                            />
                            Aktif
                          </label>
                          <label className="flex items-center gap-1.5 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={comp.is_waste}
                              onChange={(e) => {
                                const next = [...draftComponents];
                                next[idx] = { ...next[idx], is_waste: e.target.checked };
                                setDraftComponents(next);
                              }}
                            />
                            Komponen Sampah
                          </label>
                        </div>
                      </div>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => setDraftComponents((prev) => [...prev, { code: `komponen_${Date.now()}`, name: '', amount: 0, is_active: true, is_waste: false, sort_order: prev.length + 1 }])}
                    className="w-full py-2 rounded-xl border border-dashed border-slate-300 text-slate-600 hover:bg-slate-50 text-xs font-semibold flex items-center justify-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" /> Tambah Komponen Baru
                  </button>
                  <div className="bg-brand-50 rounded-xl p-3 flex items-center justify-between text-xs border border-brand-100">
                    <span className="font-semibold text-brand-900">Total Iuran Standar</span>
                    <span className="font-extrabold text-brand-800 text-sm">
                      {formatRp(draftComponents.filter((c) => c.is_active).reduce((s, c) => s + (Number(c.amount) || 0), 0))}
                    </span>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Berlaku Mulai Bulan</label>
                    <input name="effective_from" type="month" required defaultValue={shiftPeriod(period, 1)} className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm" />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Alasan / Dasar Perubahan (Wajib Tercatat)</label>
                    <textarea name="reason" rows={2} required placeholder="Contoh: Penyesuaian rincian hasil rapat warga" className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm" />
                  </div>
                  <button type="submit" className="w-full py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-sm">
                    Simpan Rincian & Umumkan ke Warga
                  </button>
                </form>
              )}

              {modal.type === 'rateHistory' && (
                <div className="space-y-2.5">
                  {rateHistory.length === 0 ? (
                    <p className="text-xs text-slate-500 text-center py-4">Belum ada riwayat perubahan. Tarif aktif saat ini: {formatRp(fallbackFee)}.</p>
                  ) : rateHistory.map((h) => (
                    <div key={h.id} className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 text-xs">
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="font-bold text-brand-700">Berlaku mulai {formatPeriod(h.effective_from)}</span>
                        <span className="text-[10px] text-slate-400">{formatDate(h.created_at)}</span>
                      </div>
                      <p className="text-sm font-extrabold text-slate-900">
                        {h.previous_amount ? `${formatRp(h.previous_amount)} → ` : ''}{formatRp(h.amount)}
                      </p>
                      {Array.isArray(h.breakdown) && h.breakdown.length > 0 && (
                        <div className="flex flex-wrap gap-1 mt-1.5">
                          {h.breakdown.filter((c) => c.is_active).map((c) => (
                            <span key={c.code} className="text-[10px] px-2 py-0.5 rounded bg-white border border-slate-200 text-slate-600">
                              {c.name}: {formatRp(c.amount)}
                            </span>
                          ))}
                        </div>
                      )}
                      <p className="text-slate-600 mt-1">{h.reason}</p>
                      <p className="text-[10px] text-slate-400 mt-1">Diubah oleh: {h.changed_by_name}</p>
                    </div>
                  ))}
                </div>
              )}

              {modal.type === 'addTx' && (
                <form onSubmit={handleAddTx} className="space-y-3">
                  <div className="grid grid-cols-2 gap-2">
                    <select name="type" className="px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white">
                      <option value="masuk">Pemasukan</option>
                      <option value="keluar">Pengeluaran</option>
                    </select>
                    <input name="category" required placeholder="Kategori" className="px-3 py-2 rounded-xl border border-slate-200 text-sm" />
                  </div>
                  <input name="desc" required placeholder="Keterangan transaksi" className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm" />
                  <input name="amount" type="number" min={1000} required placeholder="Nominal (Rp)" className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm" />
                  <button type="submit" className="w-full py-2.5 rounded-xl bg-brand-700 text-white font-bold text-sm">Simpan Transaksi</button>
                </form>
              )}

              {modal.type === 'addInfo' && infoSubTab === 'pengumuman' && (
                <form onSubmit={handleAddInfo} className="space-y-3">
                  <input name="title" required placeholder="Judul pengumuman" className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm" />
                  <select name="category" className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white">
                    <option value="Umum">Umum</option>
                    <option value="Kerja Bakti">Kerja Bakti</option>
                    <option value="Keamanan">Keamanan</option>
                    <option value="Keuangan">Keuangan</option>
                  </select>
                  <textarea name="body" rows={4} required placeholder="Isi pengumuman..." className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm" />
                  <label className="flex items-center gap-2 text-xs"><input type="checkbox" name="pinned" /> Sematkan di atas</label>
                  <button type="submit" className="w-full py-2.5 rounded-xl bg-brand-700 text-white font-bold text-sm">Terbitkan</button>
                </form>
              )}

              {modal.type === 'addInfo' && infoSubTab === 'agenda' && (
                <form onSubmit={handleAddInfo} className="space-y-3">
                  <input name="title" required placeholder="Nama kegiatan" className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm" />
                  <div className="grid grid-cols-2 gap-2">
                    <input name="date" type="date" required className="px-3 py-2 rounded-xl border border-slate-200 text-sm" />
                    <select name="type" className="px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white">
                      <option value="Rapat">Rapat</option>
                      <option value="Gotong Royong">Gotong Royong</option>
                      <option value="Ronda">Ronda</option>
                      <option value="Lainnya">Lainnya</option>
                    </select>
                  </div>
                  <input name="time" required placeholder="Waktu (misal: 19.30 WIB)" className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm" />
                  <input name="location" required placeholder="Lokasi" className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm" />
                  <button type="submit" className="w-full py-2.5 rounded-xl bg-brand-700 text-white font-bold text-sm">Simpan Agenda</button>
                </form>
              )}

              {modal.type === 'addComplaint' && (
                <form onSubmit={handleAddComplaint} className="space-y-3">
                  <select name="category" className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white">
                    <option value="Lampu Jalan">Lampu Jalan</option>
                    <option value="Sampah">Sampah / Kebersihan</option>
                    <option value="Saluran Air">Saluran Air</option>
                    <option value="Keamanan">Keamanan</option>
                    <option value="Aspirasi">Aspirasi Lain</option>
                  </select>
                  <input name="location" required placeholder="Lokasi" className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm" />
                  <textarea name="desc" rows={3} required placeholder="Deskripsi laporan..." className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm" />
                  <button type="submit" className="w-full py-2.5 rounded-xl bg-brand-700 text-white font-bold text-sm">Kirim Laporan</button>
                </form>
              )}

              {modal.type === 'replyComplaint' && (
                <form onSubmit={(e) => handleReplyComplaint(e, modal.complaint)} className="space-y-3">
                  <p className="text-xs text-slate-600"><strong>{modal.complaint.location}:</strong> {modal.complaint.description}</p>
                  <textarea name="reply" rows={3} required defaultValue={modal.complaint.reply || ''} placeholder="Tulis tanggapan pengurus..." className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm" />
                  <button type="submit" className="w-full py-2.5 rounded-xl bg-brand-700 text-white font-bold text-sm">Simpan Tanggapan</button>
                </form>
              )}

              {modal.type === 'editResident' && (
                <form onSubmit={(e) => handleAdminUpdateResident(e, modal.resident, modal.household)} className="space-y-3">
                  <p className="text-xs text-slate-500">Rumah <strong>{modal.household.house_number}</strong> · {modal.resident.email || '-'}</p>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">Nama Lengkap</label>
                    <input name="full_name" defaultValue={modal.resident.full_name} required className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm" />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">No. HP / WA</label>
                      <input name="phone" defaultValue={modal.resident.phone || ''} className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm" />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">Nomor KK</label>
                      <input name="kk_number" defaultValue={modal.resident.kk_number || ''} className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm" />
                    </div>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">Kontak Darurat</label>
                    <input name="emergency_contact" defaultValue={modal.resident.emergency_contact || ''} placeholder="Nama · No. HP" className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm" />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">Anggota Keluarga (pisahkan koma)</label>
                    <input name="family_members" defaultValue={modal.resident.family_members.join(', ')} className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm" />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">Kendaraan (pisahkan koma)</label>
                    <input name="vehicles" defaultValue={modal.resident.vehicles.join(', ')} className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm" />
                  </div>
                  {me.role === 'administrator' && (
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">Role Akun (Khusus Administrator)</label>
                      <select name="role" defaultValue={modal.resident.role} className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white">
                        <option value="warga">Warga</option>
                        <option value="pengurus">Pengurus</option>
                        <option value="administrator">Administrator</option>
                      </select>
                    </div>
                  )}
                  <button type="submit" className="w-full py-2.5 rounded-xl bg-brand-700 hover:bg-brand-800 text-white font-bold text-sm">
                    Simpan Perubahan Profil
                  </button>
                </form>
              )}

              {modal.type === 'resetPassword' && (
                <form onSubmit={(e) => handleAdminResetPassword(e, modal.resident)} className="space-y-3">
                  <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-xs text-amber-900">
                    Reset password untuk <strong>{modal.resident.full_name}</strong> ({modal.resident.email || modal.resident.house_number}).
                    Setelah disimpan, password sementara akan otomatis disalin agar mudah dikirimkan ke warga.
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Password Sementara Baru</label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        required
                        minLength={6}
                        value={tempPassword}
                        onChange={(e) => setTempPassword(e.target.value)}
                        placeholder="Minimal 6 karakter"
                        className="flex-1 px-3 py-2 rounded-xl border border-slate-200 text-sm font-mono"
                      />
                      <button
                        type="button"
                        onClick={generateTempPassword}
                        className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold whitespace-nowrap"
                      >
                        Acak
                      </button>
                    </div>
                  </div>
                  <p className="text-[11px] text-slate-500">Sarankan warga segera menggantinya di menu <strong>Profil Saya → Ubah Password</strong> setelah login.</p>
                  <button
                    type="submit"
                    disabled={resetLoading}
                    className="w-full py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white font-bold text-sm"
                  >
                    {resetLoading ? 'Memproses...' : 'Reset & Salin Password'}
                  </button>
                </form>
              )}

              {modal.type === 'deactivateResident' && (
                <form onSubmit={(e) => handleDeactivateResident(e, modal.resident, modal.household)} className="space-y-3">
                  <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs text-slate-700">
                    Nonaktifkan akun <strong>{modal.resident.full_name}</strong> (Rumah {modal.household.house_number})?
                    Riwayat iuran dan laporan lama tetap tersimpan utuh.
                  </div>
                  <textarea
                    name="reason"
                    rows={2}
                    placeholder="Catatan (misal: Selesai masa kontrak Des 2026)"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                  />
                  <label className="flex items-start gap-2 text-xs text-slate-700 cursor-pointer bg-amber-50 border border-amber-200 rounded-xl p-3">
                    <input type="checkbox" name="mark_vacant" defaultChecked={modal.household.occupancy_status === 'Kontrak'} className="mt-0.5" />
                    <span>Sekaligus tandai Rumah <strong>{modal.household.house_number}</strong> sebagai <strong>Kosong</strong> (matikan iuran Sampah &amp; reset Kode Gabung Rumah agar penyewa lama tidak bisa masuk kembali).</span>
                  </label>
                  <button type="submit" className="w-full py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold text-sm">
                    Konfirmasi Nonaktifkan
                  </button>
                </form>
              )}

              {modal.type === 'rejectResident' && (
                <form onSubmit={(e) => handleRejectResident(e, modal.resident)} className="space-y-3">
                  <div className="bg-red-50 border border-red-200 rounded-xl p-3 text-xs text-red-800">
                    Tolak akses untuk <strong>{modal.resident.full_name}</strong> (Rumah {modal.resident.house_number})?
                    Jika tidak ada anggota lain di rumah tersebut, nomor rumah akan otomatis dilepas kembali.
                  </div>
                  <textarea
                    name="reason"
                    rows={3}
                    placeholder="Alasan penolakan (opsional, akan terlihat oleh pendaftar)"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                  />
                  <button type="submit" className="w-full py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold text-sm">
                    Konfirmasi Tolak Pendaftaran
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Toast */}
      {toast && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-[60] px-4">
          <div className={`px-4 py-2.5 rounded-xl text-xs font-semibold text-white shadow-lg ${
            toast.tone === 'danger' ? 'bg-red-600' :
            toast.tone === 'success' ? 'bg-brand-700' :
            toast.tone === 'warning' ? 'bg-amber-600' : 'bg-slate-900'
          }`}>
            {toast.msg}
          </div>
        </div>
      )}
    </div>
  );
}
