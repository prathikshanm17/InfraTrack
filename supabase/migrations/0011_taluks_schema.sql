-- InfraTrack: 0011_taluks_schema.sql
-- Adds taluks table (six fixed Bengaluru taluks), taluk_id foreign keys,
-- admin_taluks join table, 'super_admin' role enum value, and indexes.

alter type public.user_role add value if not exists 'super_admin';

create table if not exists public.taluks (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  slug text not null unique,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

insert into public.taluks (name, slug, active)
values
  ('Yelahanka', 'yelahanka', true),
  ('Doddaballapura', 'doddaballapura', true),
  ('Devanahalli', 'devanahalli', true),
  ('Anekal', 'anekal', true),
  ('Hoskote', 'hoskote', true),
  ('Nelamangala', 'nelamangala', true)
on conflict (slug) do nothing;

alter table public.complaints
  add column if not exists taluk_id uuid references public.taluks(id) on delete set null;

alter table public.assets
  add column if not exists taluk_id uuid references public.taluks(id) on delete set null;

alter table public.profiles
  add column if not exists taluk_id uuid references public.taluks(id) on delete set null;

create table if not exists public.admin_taluks (
  user_id uuid not null references public.profiles(id) on delete cascade,
  taluk_id uuid not null references public.taluks(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, taluk_id)
);

create index if not exists idx_complaints_taluk_status_created
  on public.complaints (taluk_id, status, created_at desc);

create index if not exists idx_assets_taluk_category
  on public.assets (taluk_id, category);

create index if not exists idx_profiles_taluk_role
  on public.profiles (taluk_id, role);

create index if not exists idx_admin_taluks_user
  on public.admin_taluks (user_id);
