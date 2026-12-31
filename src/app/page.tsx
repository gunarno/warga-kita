import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import WargaKitaApp from '@/components/WargaKitaApp';
import PendingScreen from '@/components/PendingScreen';
import { currentPeriod } from '@/lib/format';
import type { Profile } from '@/types/database';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const supabase = createClient();
  const {
    data: { user }
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  const { data: profileData } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .single();

  const currentUser: Profile = profileData || {
    id: user.id,
    email: user.email || null,
    role: 'warga',
    account_status: 'pending',
    full_name: user.user_metadata?.full_name || user.email?.split('@')[0] || 'Warga',
    house_number: user.user_metadata?.house_number || '-',
    kk_number: null,
    occupancy_status: 'Pemilik',
    phone: user.user_metadata?.phone || null,
    emergency_contact: null,
    family_members: [],
    vehicles: []
  };

  if (
    currentUser.role !== 'pengurus' &&
    currentUser.role !== 'administrator' &&
    currentUser.account_status !== 'approved'
  ) {
    return <PendingScreen profile={currentUser} />;
  }

  const period = currentPeriod();

  const [
    residentsRes,
    householdsRes,
    paymentsRes,
    rateHistoryRes,
    feeComponentsRes,
    txRes,
    annRes,
    agendaRes,
    complaintsRes,
    notifRes,
    emergencyRes
  ] = await Promise.all([
    supabase.from('profiles').select('*').order('house_number', { ascending: true }),
    supabase.from('households').select('*').order('house_number', { ascending: true }),
    supabase.from('fee_payments').select('*').order('created_at', { ascending: false }),
    supabase.from('fee_rate_history').select('*').order('effective_from', { ascending: false }).order('created_at', { ascending: false }),
    supabase.from('fee_components').select('*').order('sort_order', { ascending: true }),
    supabase.from('transactions').select('*').order('tx_date', { ascending: false }).order('created_at', { ascending: false }),
    supabase.from('announcements').select('*').order('pinned', { ascending: false }).order('created_at', { ascending: false }),
    supabase.from('agendas').select('*').order('agenda_date', { ascending: true }),
    supabase.from('complaints').select('*').order('created_at', { ascending: false }),
    supabase.from('notifications').select('*').order('created_at', { ascending: false }).limit(30),
    supabase.from('emergency_alerts').select('*').eq('status', 'aktif').order('created_at', { ascending: false }).limit(1)
  ]);

  return (
    <WargaKitaApp
      initialUser={currentUser}
      initialResidents={residentsRes.data || []}
      initialHouseholds={householdsRes.data || []}
      initialPayments={paymentsRes.data || []}
      initialRateHistory={rateHistoryRes.data || []}
      initialFeeComponents={feeComponentsRes.data || []}
      initialTransactions={txRes.data || []}
      initialAnnouncements={annRes.data || []}
      initialAgendas={agendaRes.data || []}
      initialComplaints={complaintsRes.data || []}
      initialNotifications={notifRes.data || []}
      initialEmergency={emergencyRes.data?.[0] || null}
      period={period}
    />
  );
}
