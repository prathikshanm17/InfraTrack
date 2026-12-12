-- InfraTrack: 0005_location_trust.sql
-- Adds GPS-only location trust metadata, EXIF coordinates, soft IP flag, and performance indexes.

do $$
begin
  if not exists (select 1 from pg_type where typname = 'location_source') then
    create type public.location_source as enum ('gps', 'manual');
  end if;

  if not exists (select 1 from pg_type where typname = 'location_status') then
    create type public.location_status as enum (
      'verified',
      'low_accuracy',
      'photo_mismatch',
      'outside_area',
      'unverified'
    );
  end if;
end $$;

alter table public.complaints
  add column if not exists location_source public.location_source not null default 'gps',
  add column if not exists captured_at timestamptz,
  add column if not exists location_status public.location_status not null default 'unverified',
  add column if not exists exif_lat double precision,
  add column if not exists exif_lng double precision,
  add column if not exists location_confidence_reason text,
  add column if not exists ip_region_flag text;

-- Performance indexes for rate limiting, dashboards, and notifications
create index if not exists idx_complaints_citizen_created_at
  on public.complaints (citizen_id, created_at desc);

create index if not exists idx_complaints_location_status
  on public.complaints (location_status);

create index if not exists idx_notifications_user_unread_created
  on public.notifications (user_id, is_read, created_at desc);
