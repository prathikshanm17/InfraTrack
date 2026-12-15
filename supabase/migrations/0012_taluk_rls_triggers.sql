-- InfraTrack: 0012_taluk_rls_triggers.sql
-- Taluk-scoped RLS policies, super_admin helpers, and strict role-change trigger.
-- Run AFTER 0011_taluks_schema.sql.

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
      and role = 'super_admin'
  );
$$;

create or replace function public.is_admin()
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
      and role in ('admin', 'super_admin')
  );
$$;

create or replace function public.admin_has_taluk(target_taluk_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.is_super_admin()
    or (
      target_taluk_id is not null
      and exists (
        select 1
        from public.admin_taluks at
        join public.profiles p on p.id = at.user_id
        where at.user_id = auth.uid()
          and p.role = 'admin'
          and at.taluk_id = target_taluk_id
      )
    );
$$;

-- Only super_admin, service_role, or SQL Editor (auth.uid() is null) may change user roles.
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
     and not public.is_super_admin() then
    raise exception 'Only super administrators can change user roles.';
  end if;
  return new;
end;
$$;

-- ============================================================================
-- TALUKS & ADMIN_TALUKS
-- ============================================================================
alter table public.taluks enable row level security;
alter table public.admin_taluks enable row level security;

drop policy if exists "Taluks: public read" on public.taluks;
create policy "Taluks: public read"
  on public.taluks for select
  to anon, authenticated
  using (true);

drop policy if exists "Taluks: super_admin write" on public.taluks;
create policy "Taluks: super_admin write"
  on public.taluks for all
  to authenticated
  using (public.is_super_admin())
  with check (public.is_super_admin());

drop policy if exists "Admin taluks: own or super_admin read" on public.admin_taluks;
create policy "Admin taluks: own or super_admin read"
  on public.admin_taluks for select
  to authenticated
  using (auth.uid() = user_id or public.is_super_admin());

drop policy if exists "Admin taluks: super_admin write" on public.admin_taluks;
create policy "Admin taluks: super_admin write"
  on public.admin_taluks for all
  to authenticated
  using (public.is_super_admin())
  with check (public.is_super_admin());

-- ============================================================================
-- COMPLAINTS (taluk-scoped for admin, full for super_admin)
-- ============================================================================
drop policy if exists "Complaints: citizen own, worker assigned, admin all read" on public.complaints;
drop policy if exists "Complaints: scoped read" on public.complaints;
create policy "Complaints: scoped read"
  on public.complaints for select
  to authenticated
  using (
    citizen_id = auth.uid()
    or assigned_worker_id = auth.uid()
    or public.is_super_admin()
    or public.admin_has_taluk(taluk_id)
  );

drop policy if exists "Complaints: admin and assigned worker update" on public.complaints;
drop policy if exists "Complaints: scoped update" on public.complaints;
create policy "Complaints: scoped update"
  on public.complaints for update
  to authenticated
  using (
    public.is_super_admin()
    or public.admin_has_taluk(taluk_id)
    or assigned_worker_id = auth.uid()
    or citizen_id = auth.uid()
  );

-- ============================================================================
-- ASSETS (public read, taluk-scoped admin write)
-- ============================================================================
drop policy if exists "Assets: authenticated read" on public.assets;
drop policy if exists "Assets: public read" on public.assets;
create policy "Assets: public read"
  on public.assets for select
  to anon, authenticated
  using (true);

drop policy if exists "Assets: admin insert" on public.assets;
create policy "Assets: admin insert"
  on public.assets for insert
  to authenticated
  with check (
    public.is_super_admin()
    or public.admin_has_taluk(taluk_id)
  );

drop policy if exists "Assets: admin update" on public.assets;
create policy "Assets: admin update"
  on public.assets for update
  to authenticated
  using (
    public.is_super_admin()
    or public.admin_has_taluk(taluk_id)
  );

drop policy if exists "Assets: admin delete" on public.assets;
create policy "Assets: admin delete"
  on public.assets for delete
  to authenticated
  using (
    public.is_super_admin()
    or public.admin_has_taluk(taluk_id)
  );

-- ============================================================================
-- PROFILES (own, taluk-scoped admin read for workers/citizens, super_admin all)
-- ============================================================================
drop policy if exists "Profiles: own or admin read" on public.profiles;
drop policy if exists "Profiles: scoped read" on public.profiles;
create policy "Profiles: scoped read"
  on public.profiles for select
  to authenticated
  using (
    auth.uid() = id
    or public.is_super_admin()
    or (role = 'worker' and public.admin_has_taluk(taluk_id))
    or exists (
      select 1
      from public.complaints c
      where c.citizen_id = profiles.id
        and public.admin_has_taluk(c.taluk_id)
    )
  );

-- ============================================================================
-- RATINGS (owner, assigned worker, taluk admin, or super_admin)
-- ============================================================================
drop policy if exists "Ratings: read by owner, assigned worker, or admin" on public.ratings;
create policy "Ratings: read by owner, assigned worker, or admin"
  on public.ratings for select
  to authenticated
  using (
    auth.uid() = citizen_id
    or public.is_super_admin()
    or exists (
      select 1
      from public.complaints c
      where c.id = complaint_id
        and (c.assigned_worker_id = auth.uid() or public.admin_has_taluk(c.taluk_id))
    )
  );

-- ============================================================================
-- AUDIT LOG (super_admin all, admin own actor entries)
-- ============================================================================
drop policy if exists "Audit log: admin read" on public.audit_log;
create policy "Audit log: admin read"
  on public.audit_log for select
  to authenticated
  using (
    public.is_super_admin()
    or (public.is_admin() and actor_id = auth.uid())
  );
