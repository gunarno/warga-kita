-- ============================================================
-- WARGA KITA — Migrasi v8: Pengajuan Pengaktifan Kembali Akun
-- Akun berstatus `inactive` dapat mengajukan pengaktifan ulang
-- agar masuk kembali ke antrean persetujuan Pengurus RT.
-- ============================================================

alter table public.profiles
  add column if not exists reactivation_note text,
  add column if not exists reactivation_requested_at timestamptz;

create or replace function public.request_reactivation(p_note text default null)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_profile record;
  v_note text := nullif(trim(coalesce(p_note, '')), '');
begin
  select id, full_name, house_number, account_status
  into v_profile
  from public.profiles
  where id = auth.uid();

  if v_profile.id is null then
    raise exception 'Profil tidak ditemukan.';
  end if;

  if v_profile.account_status <> 'inactive' then
    raise exception 'Pengajuan pengaktifan ulang hanya berlaku untuk akun yang sedang nonaktif.';
  end if;

  update public.profiles
  set account_status = 'pending',
      reactivation_note = v_note,
      reactivation_requested_at = now()
  where id = auth.uid();

  insert into public.notifications (recipient_id, title, message, notif_type, target_tab)
  select
    p.id,
    'Pengajuan Pengaktifan Ulang Akun',
    v_profile.full_name || ' (' || v_profile.house_number || ') mengajukan pengaktifan kembali akun.' ||
      case when v_note is not null then ' Catatan: ' || v_note else '' end,
    'warning',
    'warga'
  from public.profiles p
  where p.role in ('pengurus', 'administrator');

  return jsonb_build_object('ok', true, 'status', 'pending');
end;
$$;

grant execute on function public.request_reactivation(text) to authenticated;
