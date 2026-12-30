-- ============================================================
-- WARGA KITA — Migrasi v5: Auto-sync Anggota Rumah ke Kepala Keluarga
-- Saat warga baru disetujui (approved), namanya otomatis masuk ke
-- households.family_members tanpa duplikat.
-- ============================================================

-- 1. Backfill akun approved yang belum tercatat di households.family_members
update public.households h
set family_members = (
  select coalesce(array_agg(distinct member_name order by member_name), '{}')
  from (
    select unnest(coalesce(h.family_members, '{}')) as member_name
    union
    select p.full_name as member_name
    from public.profiles p
    where p.household_id = h.id
      and p.account_status = 'approved'
      and p.full_name is not null
      and trim(p.full_name) <> ''
  ) s
)
where exists (
  select 1 from public.profiles p
  where p.household_id = h.id and p.account_status = 'approved'
);

-- 2. Trigger: otomatis tambahkan nama warga ke households.family_members saat approved
create or replace function public.sync_member_on_approve()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.account_status = 'approved' and new.household_id is not null then
    update public.households
    set family_members = case
      when new.full_name = any(coalesce(family_members, '{}')) then family_members
      else array_append(coalesce(family_members, '{}'), new.full_name)
    end,
    updated_at = now()
    where id = new.household_id;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_sync_member_on_approve on public.profiles;
create trigger trg_sync_member_on_approve
  after insert or update of account_status, household_id, full_name
  on public.profiles
  for each row
  execute function public.sync_member_on_approve();
