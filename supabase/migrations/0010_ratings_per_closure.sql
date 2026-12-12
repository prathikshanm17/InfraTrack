-- InfraTrack: 0010_ratings_per_closure.sql
-- Allows one rating per closure cycle (preserving history if reopened & closed again),
-- adds comment length check (<= 500 chars), and enforces closed-only citizen inserts + worker read access via RLS.

alter table public.ratings
  drop constraint if exists ratings_complaint_id_key;

alter table public.ratings
  add column if not exists closure_seq integer not null default 1;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'uq_ratings_complaint_closure_seq'
  ) then
    alter table public.ratings
      add constraint uq_ratings_complaint_closure_seq
      unique (complaint_id, closure_seq);
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conname = 'chk_ratings_comment_length'
  ) then
    alter table public.ratings
      add constraint chk_ratings_comment_length
      check (comment is null or char_length(comment) <= 500);
  end if;
end $$;

create index if not exists idx_ratings_complaint_created
  on public.ratings (complaint_id, created_at desc);

-- RLS: citizens read own, admins read all, assigned workers read ratings on their tasks
drop policy if exists "Ratings: citizen or admin read" on public.ratings;
drop policy if exists "Ratings: read by owner, assigned worker, or admin" on public.ratings;
create policy "Ratings: read by owner, assigned worker, or admin"
  on public.ratings for select
  to authenticated
  using (
    auth.uid() = citizen_id
    or public.is_admin()
    or exists (
      select 1
      from public.complaints c
      where c.id = complaint_id
        and c.assigned_worker_id = auth.uid()
    )
  );

-- Only owning citizen can insert, and only while complaint status is 'closed'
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

-- One rating per closure; disallow arbitrary updates
drop policy if exists "Ratings: citizen update" on public.ratings;
