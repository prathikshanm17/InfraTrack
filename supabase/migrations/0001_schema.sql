-- InfraTrack: 0001_schema.sql
-- Enums, core tables, foreign keys, and indexes.

create extension if not exists pgcrypto;

-- ============================================================================
-- 1. ENUMS
-- ============================================================================
do $$
begin
  if not exists (select 1 from pg_type where typname = 'user_role') then
    create type public.user_role as enum ('citizen', 'admin', 'worker');
  end if;

  if not exists (select 1 from pg_type where typname = 'complaint_status') then
    create type public.complaint_status as enum (
      'pending',
      'verified',
      'assigned',
      'in_progress',
      'completed',
      'closed',
      'rejected'
    );
  end if;

  if not exists (select 1 from pg_type where typname = 'complaint_priority') then
    create type public.complaint_priority as enum ('low', 'medium', 'high', 'critical');
  end if;

  if not exists (select 1 from pg_type where typname = 'asset_category') then
    create type public.asset_category as enum (
      'road',
      'bridge',
      'streetlight',
      'park',
      'pipeline',
      'public_building'
    );
  end if;
end $$;

-- ============================================================================
-- 2. TABLES
-- ============================================================================
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  phone text,
  avatar_url text,
  role public.user_role not null default 'citizen',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.assets (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  category public.asset_category not null,
  ward text not null,
  condition_score integer not null default 100 check (condition_score >= 0 and condition_score <= 100),
  lat double precision not null,
  lng double precision not null,
  last_maintained_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.complaints (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  citizen_id uuid not null,
  asset_id uuid references public.assets(id) on delete set null,
  category public.asset_category not null,
  title text not null,
  description text not null,
  area text not null,
  lat double precision not null,
  lng double precision not null,
  accuracy_meters double precision,
  status public.complaint_status not null default 'pending',
  priority public.complaint_priority not null default 'medium',
  sla_due_at timestamptz,
  assigned_worker_id uuid,
  rejection_reason text,
  internal_note text,
  work_notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint complaints_citizen_id_fkey
    foreign key (citizen_id) references public.profiles(id) on delete cascade,
  constraint complaints_assigned_worker_id_fkey
    foreign key (assigned_worker_id) references public.profiles(id) on delete set null
);

create table if not exists public.complaint_photos (
  id uuid primary key default gen_random_uuid(),
  complaint_id uuid not null references public.complaints(id) on delete cascade,
  storage_path text not null,
  kind text not null default 'report' check (kind in ('report', 'before', 'after')),
  uploaded_by uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.status_history (
  id uuid primary key default gen_random_uuid(),
  complaint_id uuid not null references public.complaints(id) on delete cascade,
  from_status public.complaint_status,
  to_status public.complaint_status not null,
  changed_by uuid not null references public.profiles(id) on delete cascade,
  note text,
  created_at timestamptz not null default now()
);

create table if not exists public.assignments (
  id uuid primary key default gen_random_uuid(),
  complaint_id uuid not null references public.complaints(id) on delete cascade,
  worker_id uuid not null references public.profiles(id) on delete cascade,
  assigned_by uuid not null references public.profiles(id) on delete cascade,
  assigned_at timestamptz not null default now()
);

create table if not exists public.maintenance_records (
  id uuid primary key default gen_random_uuid(),
  asset_id uuid not null references public.assets(id) on delete cascade,
  complaint_id uuid references public.complaints(id) on delete set null,
  worker_id uuid references public.profiles(id) on delete set null,
  summary text not null,
  completed_at timestamptz not null default now()
);

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  body text not null,
  href text,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.ratings (
  id uuid primary key default gen_random_uuid(),
  complaint_id uuid not null unique references public.complaints(id) on delete cascade,
  citizen_id uuid not null references public.profiles(id) on delete cascade,
  score integer not null check (score >= 1 and score <= 5),
  comment text,
  created_at timestamptz not null default now()
);

create table if not exists public.audit_log (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid not null references public.profiles(id) on delete cascade,
  action text not null,
  entity_type text not null,
  entity_id text not null,
  details jsonb,
  created_at timestamptz not null default now()
);

-- ============================================================================
-- 3. INDEXES
-- ============================================================================
create index if not exists idx_complaints_status on public.complaints (status);
create index if not exists idx_complaints_category on public.complaints (category);
create index if not exists idx_complaints_assigned_worker on public.complaints (assigned_worker_id);
create index if not exists idx_complaints_created_at on public.complaints (created_at desc);
create index if not exists idx_complaints_citizen on public.complaints (citizen_id, created_at desc);

create index if not exists idx_complaint_photos_complaint on public.complaint_photos (complaint_id);
create index if not exists idx_status_history_complaint on public.status_history (complaint_id, created_at asc);
create index if not exists idx_notifications_user_read on public.notifications (user_id, is_read, created_at desc);
create index if not exists idx_maintenance_asset on public.maintenance_records (asset_id, completed_at desc);
create index if not exists idx_audit_log_created_at on public.audit_log (created_at desc);
