-- InfraTrack: 0007_worker_location_v3.sql
-- 1) Worker provisioning columns & role trigger update for service_role.
-- 2) Map pin adjustment & dual-GPS tracking columns on complaints.

alter table public.profiles
  add column if not exists assigned_categories text[] not null default '{}',
  add column if not exists assigned_area text,
  add column if not exists is_active boolean not null default true,
  add column if not exists must_change_password boolean not null default false;

-- Allow service_role (and SQL Editor where auth.uid() is null) or admins to update roles.
create or replace function public.prevent_non_admin_role_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.role is distinct from old.role
     and auth.uid() is not null
     and current_setting('request.jwt.claim.role', true) is distinct from 'service_role'
     and not public.is_admin() then
    raise exception 'Only administrators can change user roles.';
  end if;
  return new;
end;
$$;

-- Extend location_source and location_status enums for map_pin & pin_adjusted
alter type public.location_source add value if not exists 'map_pin';
alter type public.location_status add value if not exists 'pin_adjusted';

alter table public.complaints
  add column if not exists gps_latitude double precision,
  add column if not exists gps_longitude double precision,
  add column if not exists pin_distance_m integer;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'chk_complaints_pin_distance_non_negative'
  ) then
    alter table public.complaints
      add constraint chk_complaints_pin_distance_non_negative
      check (pin_distance_m is null or pin_distance_m >= 0);
  end if;
end $$;
