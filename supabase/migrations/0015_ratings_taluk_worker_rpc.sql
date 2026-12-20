-- InfraTrack: 0015_ratings_taluk_worker_rpc.sql
-- Adds worker_id and taluk_id to ratings, creates worker_task_ratings view
-- omitting citizen identity, scopes RLS by taluk/worker (excluding super_admin),
-- and adds atomic submit_rating RPC.

alter table public.ratings
  add column if not exists worker_id uuid references public.profiles(id) on delete set null,
  add column if not exists taluk_id uuid references public.taluks(id) on delete set null;

update public.ratings r
set
  worker_id = coalesce(r.worker_id, c.assigned_worker_id),
  taluk_id = coalesce(r.taluk_id, c.taluk_id)
from public.complaints c
where c.id = r.complaint_id
  and (r.worker_id is null or r.taluk_id is null);

create index if not exists idx_ratings_taluk_created
  on public.ratings (taluk_id, created_at desc);

create index if not exists idx_ratings_worker_created
  on public.ratings (worker_id, created_at desc);

-- Worker-safe view omitting citizen_id and any citizen contact details
create or replace view public.worker_task_ratings
with (security_invoker = true) as
select
  id,
  complaint_id,
  worker_id,
  taluk_id,
  score,
  comment,
  closure_seq,
  created_at
from public.ratings;

grant select on public.worker_task_ratings to authenticated;

-- RLS on ratings: citizen own, taluk admin of that taluk, assigned worker (for view), no super_admin
drop policy if exists "Ratings: citizen or admin read" on public.ratings;
drop policy if exists "Ratings: read by owner, assigned worker, or admin" on public.ratings;
create policy "Ratings: read by owner, assigned worker, or taluk admin"
  on public.ratings for select
  to authenticated
  using (
    auth.uid() = citizen_id
    or (
      public.is_admin()
      and not public.is_super_admin()
      and taluk_id = public.current_user_taluk_id()
    )
    or (
      worker_id = auth.uid()
      and taluk_id = public.current_user_taluk_id()
    )
    or exists (
      select 1
      from public.complaints c
      where c.id = complaint_id
        and c.assigned_worker_id = auth.uid()
        and c.taluk_id = public.current_user_taluk_id()
    )
  );

drop policy if exists "Ratings: citizen insert" on public.ratings;
create policy "Ratings: citizen insert"
  on public.ratings for insert
  to authenticated
  with check (
    auth.uid() = citizen_id
    and exists (
      select 1
      from public.complaints c
      where c.id = complaint_id
        and c.citizen_id = auth.uid()
        and c.status = 'closed'
    )
  );

-- Atomic rating submission + timeline entry + taluk admin & worker notifications
create or replace function public.submit_rating(
  p_complaint_id uuid,
  p_score integer,
  p_comment text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_caller_id uuid;
  v_caller_role public.user_role;
  v_complaint record;
  v_comment text;
  v_closure_seq integer;
  v_rating_id uuid;
  v_history_note text;
begin
  v_caller_id := auth.uid();
  if v_caller_id is null then
    raise exception 'Authentication required.' using errcode = '42501';
  end if;

  select role
    into v_caller_role
  from public.profiles
  where id = v_caller_id;

  if not found or v_caller_role <> 'citizen' then
    raise exception 'Only the reporting citizen can rate a repair.' using errcode = '42501';
  end if;

  if p_score is null or p_score < 1 or p_score > 5 then
    raise exception 'Rating must be between 1 and 5.' using errcode = '22023';
  end if;

  v_comment := nullif(trim(coalesce(p_comment, '')), '');
  if v_comment is not null and char_length(v_comment) > 500 then
    raise exception 'Feedback must be 500 characters or fewer.' using errcode = '22023';
  end if;

  select id, code, status, citizen_id, assigned_worker_id, taluk_id
    into v_complaint
  from public.complaints
  where id = p_complaint_id
  for update;

  if not found then
    raise exception 'Complaint not found.' using errcode = 'P0002';
  end if;

  if v_complaint.citizen_id <> v_caller_id then
    raise exception 'Only the citizen who reported this issue can rate it.' using errcode = '42501';
  end if;

  if v_complaint.status <> 'closed' then
    raise exception 'You can only rate a complaint after it is closed.' using errcode = '22023';
  end if;

  select greatest(1, count(*))::integer
    into v_closure_seq
  from public.status_history
  where complaint_id = p_complaint_id
    and to_status = 'closed';

  begin
    insert into public.ratings (
      complaint_id,
      citizen_id,
      worker_id,
      taluk_id,
      score,
      comment,
      closure_seq
    ) values (
      p_complaint_id,
      v_caller_id,
      v_complaint.assigned_worker_id,
      v_complaint.taluk_id,
      p_score,
      v_comment,
      v_closure_seq
    )
    returning id into v_rating_id;
  exception
    when unique_violation then
      raise exception 'You have already rated this closure.' using errcode = '23505';
  end;

  v_history_note := case
    when v_comment is not null then format('Citizen rated repair %s of 5: "%s"', p_score, v_comment)
    else format('Citizen rated repair %s of 5.', p_score)
  end;

  insert into public.status_history (
    complaint_id,
    from_status,
    to_status,
    changed_by,
    note
  ) values (
    p_complaint_id,
    'closed',
    'closed',
    v_caller_id,
    v_history_note
  );

  -- Notify active taluk admins of the complaint's taluk
  if v_complaint.taluk_id is not null then
    insert into public.notifications (user_id, title, body, href)
    select
      p.id,
      format('%s was rated %s of 5', v_complaint.code, p_score),
      coalesce(v_comment, 'Citizen submitted feedback on closed issue.'),
      '/admin/complaints'
    from public.profiles p
    where p.role = 'admin'
      and p.taluk_id = v_complaint.taluk_id
      and coalesce(p.is_super_admin, false) = false
      and coalesce(p.is_active, true) = true;
  end if;

  -- Notify the assigned worker if present
  if v_complaint.assigned_worker_id is not null then
    insert into public.notifications (user_id, title, body, href)
    values (
      v_complaint.assigned_worker_id,
      format('%s rated %s of 5', v_complaint.code, p_score),
      coalesce(v_comment, 'A citizen rated your completed repair.'),
      format('/worker/tasks/%s', v_complaint.id)
    );
  end if;

  return jsonb_build_object(
    'rating_id', v_rating_id,
    'closure_seq', v_closure_seq,
    'score', p_score
  );
end;
$$;

revoke all on function public.submit_rating(uuid, integer, text) from public, anon;
grant execute on function public.submit_rating(uuid, integer, text) to authenticated;
