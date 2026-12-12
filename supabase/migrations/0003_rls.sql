-- InfraTrack: 0003_rls.sql
-- Row Level Security policies for all tables.

alter table public.profiles enable row level security;
alter table public.assets enable row level security;
alter table public.complaints enable row level security;
alter table public.complaint_photos enable row level security;
alter table public.status_history enable row level security;
alter table public.assignments enable row level security;
alter table public.maintenance_records enable row level security;
alter table public.notifications enable row level security;
alter table public.ratings enable row level security;
alter table public.audit_log enable row level security;

-- ============================================================================
-- PROFILES
-- ============================================================================
drop policy if exists "Profiles: own or admin read" on public.profiles;
create policy "Profiles: own or admin read"
  on public.profiles for select
  to authenticated
  using (auth.uid() = id or public.is_admin());

drop policy if exists "Profiles: own update" on public.profiles;
create policy "Profiles: own update"
  on public.profiles for update
  to authenticated
  using (auth.uid() = id or public.is_admin())
  with check (auth.uid() = id or public.is_admin());

-- ============================================================================
-- ASSETS (readable by all authenticated users, writable by admins only)
-- ============================================================================
drop policy if exists "Assets: authenticated read" on public.assets;
create policy "Assets: authenticated read"
  on public.assets for select
  to authenticated
  using (true);

drop policy if exists "Assets: admin insert" on public.assets;
create policy "Assets: admin insert"
  on public.assets for insert
  to authenticated
  with check (public.is_admin());

drop policy if exists "Assets: admin update" on public.assets;
create policy "Assets: admin update"
  on public.assets for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Assets: admin delete" on public.assets;
create policy "Assets: admin delete"
  on public.assets for delete
  to authenticated
  using (public.is_admin());

-- ============================================================================
-- COMPLAINTS (citizens own, workers assigned, admins all)
-- ============================================================================
drop policy if exists "Complaints: role-scoped read" on public.complaints;
create policy "Complaints: role-scoped read"
  on public.complaints for select
  to authenticated
  using (
    auth.uid() = citizen_id
    or auth.uid() = assigned_worker_id
    or public.is_admin()
  );

drop policy if exists "Complaints: citizen insert" on public.complaints;
create policy "Complaints: citizen insert"
  on public.complaints for insert
  to authenticated
  with check (
    auth.uid() = citizen_id
    and status = 'pending'
    and assigned_worker_id is null
  );

drop policy if exists "Complaints: role-scoped update" on public.complaints;
create policy "Complaints: role-scoped update"
  on public.complaints for update
  to authenticated
  using (
    auth.uid() = citizen_id
    or auth.uid() = assigned_worker_id
    or public.is_admin()
  )
  with check (
    auth.uid() = citizen_id
    or auth.uid() = assigned_worker_id
    or public.is_admin()
  );

-- ============================================================================
-- COMPLAINT PHOTOS
-- ============================================================================
drop policy if exists "Complaint photos: visible to participants or admin" on public.complaint_photos;
create policy "Complaint photos: visible to participants or admin"
  on public.complaint_photos for select
  to authenticated
  using (
    public.is_admin()
    or exists (
      select 1 from public.complaints c
      where c.id = complaint_id
        and (c.citizen_id = auth.uid() or c.assigned_worker_id = auth.uid())
    )
  );

drop policy if exists "Complaint photos: insert by citizen or assigned worker" on public.complaint_photos;
create policy "Complaint photos: insert by citizen or assigned worker"
  on public.complaint_photos for insert
  to authenticated
  with check (
    auth.uid() = uploaded_by
    and (
      public.is_admin()
      or exists (
        select 1 from public.complaints c
        where c.id = complaint_id
          and (c.citizen_id = auth.uid() or c.assigned_worker_id = auth.uid())
      )
    )
  );

-- ============================================================================
-- STATUS HISTORY
-- ============================================================================
drop policy if exists "Status history: visible to participants or admin" on public.status_history;
create policy "Status history: visible to participants or admin"
  on public.status_history for select
  to authenticated
  using (
    public.is_admin()
    or exists (
      select 1 from public.complaints c
      where c.id = complaint_id
        and (c.citizen_id = auth.uid() or c.assigned_worker_id = auth.uid())
    )
  );

drop policy if exists "Status history: insert by actor" on public.status_history;
create policy "Status history: insert by actor"
  on public.status_history for insert
  to authenticated
  with check (
    auth.uid() = changed_by
    and (
      public.is_admin()
      or exists (
        select 1 from public.complaints c
        where c.id = complaint_id
          and (c.citizen_id = auth.uid() or c.assigned_worker_id = auth.uid())
      )
    )
  );

-- ============================================================================
-- ASSIGNMENTS
-- ============================================================================
drop policy if exists "Assignments: worker or admin read" on public.assignments;
create policy "Assignments: worker or admin read"
  on public.assignments for select
  to authenticated
  using (auth.uid() = worker_id or public.is_admin());

drop policy if exists "Assignments: admin insert" on public.assignments;
create policy "Assignments: admin insert"
  on public.assignments for insert
  to authenticated
  with check (public.is_admin());

-- ============================================================================
-- MAINTENANCE RECORDS
-- ============================================================================
drop policy if exists "Maintenance: authenticated read" on public.maintenance_records;
create policy "Maintenance: authenticated read"
  on public.maintenance_records for select
  to authenticated
  using (true);

drop policy if exists "Maintenance: worker or admin insert" on public.maintenance_records;
create policy "Maintenance: worker or admin insert"
  on public.maintenance_records for insert
  to authenticated
  with check (public.is_admin() or auth.uid() = worker_id);

-- ============================================================================
-- NOTIFICATIONS
-- ============================================================================
drop policy if exists "Notifications: own read" on public.notifications;
create policy "Notifications: own read"
  on public.notifications for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Notifications: own update" on public.notifications;
create policy "Notifications: own update"
  on public.notifications for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Notifications: authenticated insert" on public.notifications;
create policy "Notifications: authenticated insert"
  on public.notifications for insert
  to authenticated
  with check (true);

-- ============================================================================
-- RATINGS
-- ============================================================================
drop policy if exists "Ratings: citizen or admin read" on public.ratings;
create policy "Ratings: citizen or admin read"
  on public.ratings for select
  to authenticated
  using (auth.uid() = citizen_id or public.is_admin());

drop policy if exists "Ratings: citizen insert" on public.ratings;
create policy "Ratings: citizen insert"
  on public.ratings for insert
  to authenticated
  with check (auth.uid() = citizen_id);

drop policy if exists "Ratings: citizen update" on public.ratings;
create policy "Ratings: citizen update"
  on public.ratings for update
  to authenticated
  using (auth.uid() = citizen_id)
  with check (auth.uid() = citizen_id);

-- ============================================================================
-- AUDIT LOG (admin only)
-- ============================================================================
drop policy if exists "Audit log: admin read" on public.audit_log;
create policy "Audit log: admin read"
  on public.audit_log for select
  to authenticated
  using (public.is_admin());

drop policy if exists "Audit log: admin insert" on public.audit_log;
create policy "Audit log: admin insert"
  on public.audit_log for insert
  to authenticated
  with check (public.is_admin() and auth.uid() = actor_id);
