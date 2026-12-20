-- InfraTrack: 0013_narrow_super_admin.sql
-- Narrows super_admin to admin/taluk management only, enforces at most one active
-- admin per taluk, protects super_admin invariants, updates RLS to block super_admin
-- from complaints/assets/workers/photos/ratings, and removes transfer-limit override.

alter table public.profiles
  add column if not exists is_active boolean not null default true,
  add column if not exists must_change_password boolean not null default false;

-- At most one active taluk admin per taluk
create unique index if not exists idx_profiles_one_active_admin_per_taluk
  on public.profiles (taluk_id)
  where role = 'admin' and is_active = true and is_super_admin = false;

-- Protect super_admin invariants (no taluk_id, never deleted, at least one active super_admin)
create or replace function public.enforce_admin_taluk_invariants()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_remaining_super_admins integer;
begin
  if new.is_super_admin = true then
    if new.taluk_id is not null then
      raise exception 'Super administrators cannot be assigned to a taluk.';
    end if;
    if new.role <> 'admin' then
      raise exception 'Super administrators must have role admin.';
    end if;
  elsif new.role = 'admin' and new.taluk_id is null then
    raise exception 'Taluk administrators must be assigned to a taluk.';
  end if;

  if tg_op = 'UPDATE' and old.is_super_admin = true then
    if new.is_super_admin = false or new.is_active = false then
      select count(*)
        into v_remaining_super_admins
      from public.profiles
      where id <> old.id
        and is_super_admin = true
        and is_active = true;

      if v_remaining_super_admins = 0 then
        raise exception 'At least one active super administrator must remain.';
      end if;
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_profiles_admin_taluk_invariants on public.profiles;
create trigger trg_profiles_admin_taluk_invariants
  before insert or update on public.profiles
  for each row
  execute function public.enforce_admin_taluk_invariants();

create or replace function public.prevent_super_admin_delete()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if old.is_super_admin = true then
    raise exception 'Super administrator accounts cannot be deleted.';
  end if;
  return old;
end;
$$;

drop trigger if exists trg_profiles_prevent_super_admin_delete on public.profiles;
create trigger trg_profiles_prevent_super_admin_delete
  before delete on public.profiles
  for each row
  execute function public.prevent_super_admin_delete();

-- ============================================================================
-- UPDATED RLS: Super admin has NO access to complaints, assets, workers,
-- photos, status_history, assignments, maintenance_records, or ratings.
-- ============================================================================

-- PROFILES
drop policy if exists "Profiles: own or admin read" on public.profiles;
create policy "Profiles: own or admin read"
  on public.profiles for select
  to authenticated
  using (
    auth.uid() = id
    or (public.is_super_admin() and role = 'admin')
    or (
      public.is_admin()
      and not public.is_super_admin()
      and (
        (role = 'worker' and taluk_id = public.current_user_taluk_id())
        or role = 'citizen'
      )
    )
  );

drop policy if exists "Profiles: own update" on public.profiles;
create policy "Profiles: own update"
  on public.profiles for update
  to authenticated
  using (
    auth.uid() = id
    or (public.is_super_admin() and role = 'admin' and is_super_admin = false)
    or (
      public.is_admin()
      and not public.is_super_admin()
      and role = 'worker'
      and taluk_id = public.current_user_taluk_id()
    )
  )
  with check (
    auth.uid() = id
    or (public.is_super_admin() and role = 'admin' and is_super_admin = false)
    or (
      public.is_admin()
      and not public.is_super_admin()
      and role = 'worker'
      and taluk_id = public.current_user_taluk_id()
    )
  );

-- ASSETS (super admin excluded)
drop policy if exists "Assets: authenticated read" on public.assets;
create policy "Assets: authenticated read"
  on public.assets for select
  to authenticated
  using (not public.is_super_admin());

drop policy if exists "Assets: admin insert" on public.assets;
create policy "Assets: admin insert"
  on public.assets for insert
  to authenticated
  with check (
    public.is_admin()
    and not public.is_super_admin()
    and taluk_id = public.current_user_taluk_id()
  );

drop policy if exists "Assets: admin update" on public.assets;
create policy "Assets: admin update"
  on public.assets for update
  to authenticated
  using (
    public.is_admin()
    and not public.is_super_admin()
    and taluk_id = public.current_user_taluk_id()
  )
  with check (
    public.is_admin()
    and not public.is_super_admin()
    and taluk_id = public.current_user_taluk_id()
  );

drop policy if exists "Assets: admin delete" on public.assets;
create policy "Assets: admin delete"
  on public.assets for delete
  to authenticated
  using (
    public.is_admin()
    and not public.is_super_admin()
    and taluk_id = public.current_user_taluk_id()
  );

-- COMPLAINTS (super admin excluded)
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
    or (
      public.is_admin()
      and not public.is_super_admin()
      and taluk_id = public.current_user_taluk_id()
    )
  );

drop policy if exists "Complaints: worker or admin update" on public.complaints;
create policy "Complaints: worker or admin update"
  on public.complaints for update
  to authenticated
  using (
    (
      public.is_admin()
      and not public.is_super_admin()
      and taluk_id = public.current_user_taluk_id()
    )
    or (
      auth.uid() = assigned_worker_id
      and taluk_id = public.current_user_taluk_id()
    )
    or auth.uid() = citizen_id
  );

-- COMPLAINT PHOTOS (super admin excluded)
drop policy if exists "Complaint photos: visible to participants or admin" on public.complaint_photos;
create policy "Complaint photos: visible to participants or admin"
  on public.complaint_photos for select
  to authenticated
  using (
    exists (
      select 1 from public.complaints c
      where c.id = complaint_id
        and (
          c.citizen_id = auth.uid()
          or (c.assigned_worker_id = auth.uid() and c.taluk_id = public.current_user_taluk_id())
          or (
            public.is_admin()
            and not public.is_super_admin()
            and c.taluk_id = public.current_user_taluk_id()
          )
        )
    )
  );

drop policy if exists "Complaint photos: insert by citizen or assigned worker" on public.complaint_photos;
create policy "Complaint photos: insert by citizen or assigned worker"
  on public.complaint_photos for insert
  to authenticated
  with check (
    auth.uid() = uploaded_by
    and exists (
      select 1 from public.complaints c
      where c.id = complaint_id
        and (
          c.citizen_id = auth.uid()
          or (c.assigned_worker_id = auth.uid() and c.taluk_id = public.current_user_taluk_id())
          or (
            public.is_admin()
            and not public.is_super_admin()
            and c.taluk_id = public.current_user_taluk_id()
          )
        )
    )
  );

-- STATUS HISTORY (super admin excluded)
drop policy if exists "Status history: visible to participants or admin" on public.status_history;
create policy "Status history: visible to participants or admin"
  on public.status_history for select
  to authenticated
  using (
    exists (
      select 1 from public.complaints c
      where c.id = complaint_id
        and (
          c.citizen_id = auth.uid()
          or (c.assigned_worker_id = auth.uid() and c.taluk_id = public.current_user_taluk_id())
          or (
            public.is_admin()
            and not public.is_super_admin()
            and c.taluk_id = public.current_user_taluk_id()
          )
        )
    )
  );

drop policy if exists "Status history: insert by actor" on public.status_history;
create policy "Status history: insert by actor"
  on public.status_history for insert
  to authenticated
  with check (
    auth.uid() = changed_by
    and exists (
      select 1 from public.complaints c
      where c.id = complaint_id
        and (
          c.citizen_id = auth.uid()
          or (c.assigned_worker_id = auth.uid() and c.taluk_id = public.current_user_taluk_id())
          or (
            public.is_admin()
            and not public.is_super_admin()
            and c.taluk_id = public.current_user_taluk_id()
          )
        )
    )
  );

-- ASSIGNMENTS (super admin excluded)
drop policy if exists "Assignments: worker or admin read" on public.assignments;
create policy "Assignments: worker or admin read"
  on public.assignments for select
  to authenticated
  using (
    auth.uid() = worker_id
    or (public.is_admin() and not public.is_super_admin())
  );

drop policy if exists "Assignments: admin insert" on public.assignments;
create policy "Assignments: admin insert"
  on public.assignments for insert
  to authenticated
  with check (public.is_admin() and not public.is_super_admin());

-- MAINTENANCE RECORDS (super admin excluded)
drop policy if exists "Maintenance: authenticated read" on public.maintenance_records;
create policy "Maintenance: authenticated read"
  on public.maintenance_records for select
  to authenticated
  using (not public.is_super_admin());

drop policy if exists "Maintenance: worker or admin insert" on public.maintenance_records;
create policy "Maintenance: worker or admin insert"
  on public.maintenance_records for insert
  to authenticated
  with check (
    (public.is_admin() and not public.is_super_admin())
    or auth.uid() = worker_id
  );

-- RATINGS (super admin excluded)
drop policy if exists "Ratings: citizen or admin read" on public.ratings;
create policy "Ratings: citizen or admin read"
  on public.ratings for select
  to authenticated
  using (
    auth.uid() = citizen_id
    or (
      public.is_admin()
      and not public.is_super_admin()
      and exists (
        select 1 from public.complaints c
        where c.id = complaint_id
          and c.taluk_id = public.current_user_taluk_id()
      )
    )
  );

-- AUDIT LOG (super admin sees admin-management actions only)
drop policy if exists "Audit log: admin read" on public.audit_log;
create policy "Audit log: admin read"
  on public.audit_log for select
  to authenticated
  using (
    (public.is_super_admin() and entity_type = 'taluk_admin')
    or (public.is_admin() and not public.is_super_admin() and entity_type <> 'taluk_admin')
  );

-- ============================================================================
-- UPDATE transfer_complaint: Remove super_admin override; limit of 2 blocks all.
-- ============================================================================
create or replace function public.transfer_complaint(
  p_complaint_id uuid,
  p_to_taluk uuid,
  p_reason text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_caller_id uuid;
  v_caller record;
  v_complaint record;
  v_to_taluk record;
  v_from_taluk_name text;
  v_reason text;
  v_prev_worker_id uuid;
  v_old_status public.complaint_status;
  v_new_status public.complaint_status;
  v_new_transfer_count integer;
  v_history_note text;
begin
  v_caller_id := auth.uid();
  if v_caller_id is null then
    raise exception 'Authentication required.' using errcode = '42501';
  end if;

  select id, role, taluk_id, is_super_admin, full_name, is_active
    into v_caller
  from public.profiles
  where id = v_caller_id;

  if not found or v_caller.role <> 'admin' or not coalesce(v_caller.is_active, true) then
    raise exception 'Only active taluk administrators can transfer complaints.' using errcode = '42501';
  end if;

  if coalesce(v_caller.is_super_admin, false) then
    raise exception 'Super administrators cannot transfer complaints.' using errcode = '42501';
  end if;

  v_reason := trim(coalesce(p_reason, ''));
  if char_length(v_reason) < 10 then
    raise exception 'Transfer reason must be at least 10 characters.' using errcode = '22023';
  end if;
  if char_length(v_reason) > 500 then
    raise exception 'Transfer reason must be 500 characters or fewer.' using errcode = '22023';
  end if;

  select c.*
    into v_complaint
  from public.complaints c
  where c.id = p_complaint_id
  for update;

  if not found then
    raise exception 'Complaint not found.' using errcode = 'P0002';
  end if;

  if v_caller.taluk_id is null or v_complaint.taluk_id is distinct from v_caller.taluk_id then
    raise exception 'Access denied: you can only transfer complaints from your own taluk.' using errcode = '42501';
  end if;

  select id, name, is_active
    into v_to_taluk
  from public.taluks
  where id = p_to_taluk;

  if not found or not coalesce(v_to_taluk.is_active, false) then
    raise exception 'Destination taluk is not active or does not exist.' using errcode = '22023';
  end if;

  if v_complaint.taluk_id = p_to_taluk then
    raise exception 'Destination taluk must be different from the current taluk.' using errcode = '22023';
  end if;

  if v_complaint.status = 'in_progress' then
    raise exception 'In-progress complaints cannot be transferred directly. Send it back to assigned first.' using errcode = '22023';
  elsif v_complaint.status not in ('pending', 'assigned') then
    raise exception 'Complaints in % status cannot be transferred.', v_complaint.status using errcode = '22023';
  end if;

  select name
    into v_from_taluk_name
  from public.taluks
  where id = v_complaint.taluk_id;
  v_from_taluk_name := coalesce(v_from_taluk_name, 'this taluk');

  if coalesce(v_complaint.transfer_count, 0) >= 2 then
    raise exception 'This report cannot be transferred again. Handle it in %.', v_from_taluk_name using errcode = '22023';
  end if;

  v_prev_worker_id := v_complaint.assigned_worker_id;
  v_old_status := v_complaint.status;
  v_new_status := 'pending'::public.complaint_status;
  v_new_transfer_count := coalesce(v_complaint.transfer_count, 0) + 1;

  update public.complaints
  set
    taluk_id = p_to_taluk,
    transferred_from_taluk_id = v_complaint.taluk_id,
    transfer_count = v_new_transfer_count,
    assigned_worker_id = null,
    assigned_at = null,
    status = v_new_status,
    updated_at = now()
  where id = p_complaint_id;

  v_history_note := format(
    'Transferred from %s to %s by %s. Reason: %s',
    v_from_taluk_name,
    v_to_taluk.name,
    coalesce(v_caller.full_name, 'Admin'),
    v_reason
  );

  insert into public.status_history (
    complaint_id,
    from_status,
    to_status,
    changed_by,
    note,
    event_type,
    from_taluk_id,
    to_taluk_id
  ) values (
    p_complaint_id,
    v_old_status,
    v_new_status,
    v_caller_id,
    v_history_note,
    'transferred',
    v_complaint.taluk_id,
    p_to_taluk
  );

  -- Notify active admins of the destination taluk
  insert into public.notifications (user_id, title, body, href)
  select
    p.id,
    format('New transferred report %s from %s', v_complaint.code, v_from_taluk_name),
    format('%s was transferred to %s taluk. Reason: %s', v_complaint.code, v_to_taluk.name, v_reason),
    '/admin/complaints'
  from public.profiles p
  where p.role = 'admin'
    and p.taluk_id = p_to_taluk
    and coalesce(p.is_super_admin, false) = false
    and coalesce(p.is_active, true) = true;

  -- Notify the citizen
  insert into public.notifications (user_id, title, body, href)
  values (
    v_complaint.citizen_id,
    format('%s moved to %s taluk', v_complaint.code, v_to_taluk.name),
    format('Your report was moved to %s taluk because: %s', v_to_taluk.name, v_reason),
    format('/citizen/complaints/%s', v_complaint.id)
  );

  -- Notify the previous worker if one was assigned
  if v_prev_worker_id is not null then
    insert into public.notifications (user_id, title, body, href)
    values (
      v_prev_worker_id,
      format('%s transferred to %s', v_complaint.code, v_to_taluk.name),
      format('Your assignment on %s was cleared because the report was transferred from %s to %s. Reason: %s', v_complaint.code, v_from_taluk_name, v_to_taluk.name, v_reason),
      '/worker/tasks'
    );
  end if;

  insert into public.audit_log (actor_id, action, entity_type, entity_id, details)
  values (
    v_caller_id,
    'transfer_complaint',
    'complaint',
    v_complaint.code,
    jsonb_build_object(
      'complaint_id', v_complaint.id,
      'from_taluk_id', v_complaint.taluk_id,
      'from_taluk_name', v_from_taluk_name,
      'to_taluk_id', p_to_taluk,
      'to_taluk_name', v_to_taluk.name,
      'previous_worker_id', v_prev_worker_id,
      'previous_status', v_old_status,
      'transfer_count', v_new_transfer_count,
      'reason', v_reason
    )
  );

  return jsonb_build_object(
    'complaint_id', v_complaint.id,
    'code', v_complaint.code,
    'from_taluk_name', v_from_taluk_name,
    'to_taluk_name', v_to_taluk.name,
    'transfer_count', v_new_transfer_count,
    'previous_worker_id', v_prev_worker_id
  );
end;
$$;
