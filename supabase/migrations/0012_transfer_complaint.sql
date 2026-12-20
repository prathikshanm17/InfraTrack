-- InfraTrack: 0012_transfer_complaint.sql
-- Adds complaint transfer tracking columns, status_history transfer metadata,
-- and the security-definer transfer_complaint RPC for atomic, RLS-safe transfers.

alter table public.complaints
  add column if not exists transferred_from_taluk_id uuid references public.taluks(id) on delete set null,
  add column if not exists transfer_count integer not null default 0;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'chk_complaints_transfer_count_non_negative'
  ) then
    alter table public.complaints
      add constraint chk_complaints_transfer_count_non_negative
      check (transfer_count >= 0);
  end if;
end $$;

create index if not exists idx_complaints_transferred_from_taluk
  on public.complaints (transferred_from_taluk_id);

alter table public.status_history
  add column if not exists event_type text not null default 'status',
  add column if not exists from_taluk_id uuid references public.taluks(id) on delete set null,
  add column if not exists to_taluk_id uuid references public.taluks(id) on delete set null;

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
    raise exception 'Only active administrators can transfer complaints.' using errcode = '42501';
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

  if not coalesce(v_caller.is_super_admin, false) then
    if v_caller.taluk_id is null or v_complaint.taluk_id is distinct from v_caller.taluk_id then
      raise exception 'Access denied: you can only transfer complaints from your own taluk.' using errcode = '42501';
    end if;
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

  if coalesce(v_caller.is_super_admin, false) then
    if v_complaint.status = 'closed' then
      raise exception 'Closed complaints cannot be transferred.' using errcode = '22023';
    end if;
  else
    if v_complaint.status = 'in_progress' then
      raise exception 'In-progress complaints cannot be transferred directly. Send it back to assigned or ask a super admin.' using errcode = '22023';
    elsif v_complaint.status not in ('pending', 'assigned') then
      raise exception 'Complaints in % status cannot be transferred.', v_complaint.status using errcode = '22023';
    end if;

    if coalesce(v_complaint.transfer_count, 0) >= 2 then
      raise exception 'This complaint has already been transferred twice. Ask a super admin to decide the taluk.' using errcode = '22023';
    end if;
  end if;

  select name
    into v_from_taluk_name
  from public.taluks
  where id = v_complaint.taluk_id;
  v_from_taluk_name := coalesce(v_from_taluk_name, 'previous taluk');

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

revoke all on function public.transfer_complaint(uuid, uuid, text) from public, anon;
grant execute on function public.transfer_complaint(uuid, uuid, text) to authenticated;
