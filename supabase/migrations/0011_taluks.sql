-- InfraTrack: 0011_taluks.sql
-- Adds taluks reference table, taluk_id columns, is_super_admin flag,
-- taluk_mismatch location_status, role/taluk protection triggers, and taluk-scoped RLS.

create table if not exists public.taluks (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  slug text not null unique,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

alter table public.taluks
  add column if not exists is_active boolean not null default true,
  add column if not exists created_at timestamptz not null default now();

create unique index if not exists idx_taluks_slug_unique on public.taluks (slug);
create unique index if not exists idx_taluks_name_unique on public.taluks (name);

insert into public.taluks (name, slug, is_active)
values
  ('Yelahanka', 'yelahanka', true),
  ('Doddaballapura', 'doddaballapura', true),
  ('Devanahalli', 'devanahalli', true),
  ('Anekal', 'anekal', true),
  ('Hoskote', 'hoskote', true),
  ('Nelamangala', 'nelamangala', true)
on conflict (slug) do update
set name = excluded.name,
    is_active = excluded.is_active;

alter table public.taluks enable row level security;

drop policy if exists "Taluks: public read" on public.taluks;
create policy "Taluks: public read"
  on public.taluks for select
  to anon, authenticated
  using (true);

alter table public.profiles
  add column if not exists taluk_id uuid references public.taluks(id),
  add column if not exists is_super_admin boolean not null default false;

alter table public.assets
  add column if not exists taluk_id uuid references public.taluks(id);

alter table public.complaints
  add column if not exists taluk_id uuid references public.taluks(id);

alter type public.location_status add value if not exists 'taluk_mismatch';

create index if not exists idx_complaints_taluk_status
  on public.complaints (taluk_id, status);

create index if not exists idx_profiles_taluk_role
  on public.profiles (taluk_id, role);

create index if not exists idx_assets_taluk
  on public.assets (taluk_id);

-- Enforce taluk_id on all new complaints without breaking pre-migration rows
create or replace function public.require_complaint_taluk_id()
returns trigger
language plpgsql
as $$
begin
  if new.taluk_id is null then
    raise exception 'taluk_id is required for new complaints.';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_complaints_require_taluk on public.complaints;
create trigger trg_complaints_require_taluk
  before insert on public.complaints
  for each row
  execute function public.require_complaint_taluk_id();

-- Helper functions for taluk-scoped RLS
create or replace function public.is_super_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and role = 'admin'
      and is_super_admin = true
  );
$$;

create or replace function public.current_user_taluk_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select taluk_id
  from public.profiles
  where id = auth.uid();
$$;

-- Only super_admin (or service_role / SQL Editor) can change role, taluk_id, or is_super_admin
create or replace function public.prevent_non_admin_role_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if (
    new.role is distinct from old.role
    or new.taluk_id is distinct from old.taluk_id
    or new.is_super_admin is distinct from old.is_super_admin
  )
  and auth.uid() is not null
  and current_setting('request.jwt.claim.role', true) is distinct from 'service_role'
  and not public.is_super_admin() then
    raise exception 'Only super administrators can change user roles or taluk assignments.';
  end if;
  return new;
end;
$$;

-- ============================================================================
-- TALUK-SCOPED RLS POLICIES
-- ============================================================================

-- PROFILES
drop policy if exists "Profiles: own or admin read" on public.profiles;
create policy "Profiles: own or admin read"
  on public.profiles for select
  to authenticated
  using (
    auth.uid() = id
    or public.is_super_admin()
    or (
      public.is_admin()
      and (taluk_id = public.current_user_taluk_id() or role = 'citizen')
    )
  );

-- ASSETS
drop policy if exists "Assets: admin insert" on public.assets;
create policy "Assets: admin insert"
  on public.assets for insert
  to authenticated
  with check (
    public.is_super_admin()
    or (public.is_admin() and taluk_id = public.current_user_taluk_id())
  );

drop policy if exists "Assets: admin update" on public.assets;
create policy "Assets: admin update"
  on public.assets for update
  to authenticated
  using (
    public.is_super_admin()
    or (public.is_admin() and taluk_id = public.current_user_taluk_id())
  )
  with check (
    public.is_super_admin()
    or (public.is_admin() and taluk_id = public.current_user_taluk_id())
  );

drop policy if exists "Assets: admin delete" on public.assets;
create policy "Assets: admin delete"
  on public.assets for delete
  to authenticated
  using (
    public.is_super_admin()
    or (public.is_admin() and taluk_id = public.current_user_taluk_id())
  );

-- COMPLAINTS
drop policy if exists "Complaints: citizen, assigned worker, or admin read" on public.complaints;
create policy "Complaints: citizen, assigned worker, or admin read"
  on public.complaints for select
  to authenticated
  using (
    auth.uid() = citizen_id
    or (
      auth.uid() = assigned_worker_id
      and taluk_id = public.current_user_taluk_id()
    )
    or public.is_super_admin()
    or (
      public.is_admin()
      and taluk_id = public.current_user_taluk_id()
    )
  );

drop policy if exists "Complaints: worker or admin update" on public.complaints;
create policy "Complaints: worker or admin update"
  on public.complaints for update
  to authenticated
  using (
    public.is_super_admin()
    or (
      public.is_admin()
      and taluk_id = public.current_user_taluk_id()
    )
    or (
      auth.uid() = assigned_worker_id
      and taluk_id = public.current_user_taluk_id()
    )
    or auth.uid() = citizen_id
  );
