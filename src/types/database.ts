export type UserRole = 'warga' | 'pengurus' | 'administrator';
export type AccountStatus = 'pending' | 'approved' | 'rejected' | 'inactive';
export type OccupancyStatus = 'Pemilik' | 'Kontrak' | 'Kosong';
export type FeeStatus = 'Belum Bayar' | 'Menunggu Verifikasi' | 'Lunas' | 'Ditolak';
export type ComplaintStatus = 'Menunggu' | 'Diproses' | 'Selesai';

export interface FeeComponent {
  id?: string;
  code: string;
  name: string;
  amount: number;
  is_active: boolean;
  is_waste: boolean;
  sort_order: number;
}

export interface Household {
  id: string;
  house_number: string;
  kk_number: string | null;
  head_name: string;
  occupancy_status: OccupancyStatus;
  phone: string | null;
  emergency_contact: string | null;
  owner_name?: string | null;
  owner_phone?: string | null;
  exclude_waste_fee?: boolean;
  family_members: string[];
  vehicles: string[];
  join_code: string;
  created_at?: string;
}

export interface Profile {
  id: string;
  email: string | null;
  role: UserRole;
  account_status?: AccountStatus;
  rejection_reason?: string | null;
  deactivated_reason?: string | null;
  deactivated_at?: string | null;
  reactivation_note?: string | null;
  reactivation_requested_at?: string | null;
  full_name: string;
  house_number: string;
  kk_number: string | null;
  occupancy_status: OccupancyStatus;
  phone: string | null;
  emergency_contact: string | null;
  family_members: string[];
  vehicles: string[];
  household_id?: string | null;
}

export interface FeePayment {
  id: string;
  resident_id: string;
  household_id?: string | null;
  period: string;
  amount: number;
  method: string;
  note: string | null;
  proof_path: string | null;
  status: FeeStatus;
  verified_at: string | null;
  created_at: string;
}

export interface FeeRateHistory {
  id: string;
  effective_from: string;
  amount: number;
  previous_amount: number | null;
  reason: string;
  breakdown?: FeeComponent[] | null;
  changed_by: string | null;
  changed_by_name: string;
  created_at: string;
}

export interface Transaction {
  id: string;
  tx_date: string;
  type: 'masuk' | 'keluar';
  category: string;
  description: string;
  amount: number;
  created_at: string;
}

export interface Announcement {
  id: string;
  title: string;
  category: string;
  body: string;
  pinned: boolean;
  author_name: string;
  created_at: string;
}

export interface Agenda {
  id: string;
  title: string;
  agenda_date: string;
  time_label: string;
  location: string;
  agenda_type: 'Gotong Royong' | 'Rapat' | 'Ronda' | 'Lainnya';
}

export interface Complaint {
  id: string;
  resident_id: string;
  resident_name: string;
  house_number: string;
  category: string;
  location: string;
  description: string;
  status: ComplaintStatus;
  reply: string | null;
  created_at: string;
}

export interface NotificationItem {
  id: string;
  recipient_id: string | null;
  title: string;
  message: string;
  notif_type: 'info' | 'brand' | 'warning' | 'danger';
  target_tab: string;
  is_read: boolean;
  created_at: string;
}

export interface EmergencyAlert {
  id: string;
  reporter_name: string;
  house_number: string;
  alert_type: string;
  note: string | null;
  status: 'aktif' | 'aman';
  created_at: string;
}

export interface BankAccount {
  id: string;
  bank_name: string;
  account_number: string;
  account_holder: string;
  is_active: boolean;
  sort_order: number;
  created_at?: string;
  updated_at?: string;
}
