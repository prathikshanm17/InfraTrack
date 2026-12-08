-- InfraTrack: Initial Schema, RLS Policies, Triggers, Storage & Analytics Functions
-- Run this migration in the Supabase SQL Editor (or via Supabase CLI).

create extension if not exists pgcrypto;

-- ============================================================================
-- 1. TABLES
-- ============================================================================

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  phone text,
  role text not null default 'citizen' check (role in ('citizen', 'admin')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  slug text not null unique,
  icon text not null,
  description text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.questions (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references public.categories(id) on delete cascade,
  text text not null,
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  category_id uuid not null references public.categories(id) on delete restrict,
  area text not null check (char_length(trim(area)) > 0),
  landmark text,
  comment text check (comment is null or char_length(comment) <= 500),
  photo_url text,
  status text not null default 'new' check (status in ('new', 'under_review', 'in_progress', 'resolved')),
  admin_note text,
  submitted_date date not null default ((now() at time zone 'UTC')::date),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.feedback_answers (
  id uuid primary key default gen_random_uuid(),
  feedback_id uuid not null references public.feedback(id) on delete cascade,
  question_id uuid not null references public.questions(id) on delete restrict,
  answer boolean not null, -- true = YES, false = NO (problem reported)
  created_at timestamptz not null default now(),
  unique (feedback_id, question_id)
);

-- ============================================================================
-- 2. INDEXES & RATE-LIMIT CONSTRAINT
-- ============================================================================

create index if not exists idx_feedback_category_area_created_status
  on public.feedback (category_id, area, created_at desc, status);

create index if not exists idx_feedback_user_created
  on public.feedback (user_id, created_at desc);

create index if not exists idx_feedback_status
  on public.feedback (status);

create index if not exists idx_feedback_created_at
  on public.feedback (created_at desc);

create index if not exists idx_questions_category_active_order
  on public.questions (category_id, is_active, sort_order);

create index if not exists idx_feedback_answers_feedback_id
  on public.feedback_answers (feedback_id);

create index if not exists idx_feedback_answers_question_id
  on public.feedback_answers (question_id);

-- Enforce max 1 feedback submission per user, per category, per area, per UTC day
create unique index if not exists idx_feedback_one_per_user_category_area_day
  on public.feedback (user_id, category_id, lower(trim(area)), submitted_date);

-- ============================================================================
-- 3. HELPER FUNCTIONS & TRIGGERS
-- ============================================================================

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
      and role = 'admin'
  );
$$;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row
  execute function public.set_updated_at();

drop trigger if exists trg_feedback_updated_at on public.feedback;
create trigger trg_feedback_updated_at
  before update on public.feedback
  for each row
  execute function public.set_updated_at();

create or replace function public.sync_feedback_submitted_date()
returns trigger
language plpgsql
as $$
begin
  new.area = trim(new.area);
  new.submitted_date = (coalesce(new.created_at, now()) at time zone 'UTC')::date;
  return new;
end;
$$;

drop trigger if exists trg_feedback_sync_submitted_date on public.feedback;
create trigger trg_feedback_sync_submitted_date
  before insert on public.feedback
  for each row
  execute function public.sync_feedback_submitted_date();

-- Prevent authenticated non-admins from elevating their own role
create or replace function public.prevent_non_admin_role_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.role is distinct from old.role
     and auth.uid() is not null
     and not public.is_admin() then
    raise exception 'Only database administrators can modify user roles.';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_profiles_prevent_role_change on public.profiles;
create trigger trg_profiles_prevent_role_change
  before update on public.profiles
  for each row
  execute function public.prevent_non_admin_role_change();

-- Automatically create a citizen profile whenever a user signs up via Supabase Auth
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, phone, role)
  values (
    new.id,
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''), 'Citizen User'),
    nullif(trim(new.raw_user_meta_data ->> 'phone'), ''),
    'citizen'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row
  execute function public.handle_new_user();

-- ============================================================================
-- 4. ROW LEVEL SECURITY (RLS)
-- ============================================================================

alter table public.profiles enable row level security;
alter table public.categories enable row level security;
alter table public.questions enable row level security;
alter table public.feedback enable row level security;
alter table public.feedback_answers enable row level security;

-- profiles policies
drop policy if exists "Users can view own profile or admins can view all" on public.profiles;
create policy "Users can view own profile or admins can view all"
  on public.profiles
  for select
  to authenticated
  using (auth.uid() = id or public.is_admin());

drop policy if exists "Users can update own profile without changing role" on public.profiles;
create policy "Users can update own profile without changing role"
  on public.profiles
  for update
  to authenticated
  using (auth.uid() = id)
  with check (
    auth.uid() = id
    and role = (select p.role from public.profiles p where p.id = auth.uid())
  );

-- categories policies
drop policy if exists "Anyone can view categories" on public.categories;
create policy "Anyone can view categories"
  on public.categories
  for select
  to anon, authenticated
  using (true);

drop policy if exists "Admins can insert categories" on public.categories;
create policy "Admins can insert categories"
  on public.categories
  for insert
  to authenticated
  with check (public.is_admin());

drop policy if exists "Admins can update categories" on public.categories;
create policy "Admins can update categories"
  on public.categories
  for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Admins can delete categories" on public.categories;
create policy "Admins can delete categories"
  on public.categories
  for delete
  to authenticated
  using (public.is_admin());

-- questions policies
drop policy if exists "Authenticated users can view active questions and admins view all" on public.questions;
create policy "Authenticated users can view active questions and admins view all"
  on public.questions
  for select
  to authenticated
  using (is_active = true or public.is_admin());

drop policy if exists "Admins can insert questions" on public.questions;
create policy "Admins can insert questions"
  on public.questions
  for insert
  to authenticated
  with check (public.is_admin());

drop policy if exists "Admins can update questions" on public.questions;
create policy "Admins can update questions"
  on public.questions
  for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Admins can delete questions" on public.questions;
create policy "Admins can delete questions"
  on public.questions
  for delete
  to authenticated
  using (public.is_admin());

-- feedback policies
drop policy if exists "Users can view own feedback or admins can view all" on public.feedback;
create policy "Users can view own feedback or admins can view all"
  on public.feedback
  for select
  to authenticated
  using (auth.uid() = user_id or public.is_admin());

drop policy if exists "Citizens can insert own feedback" on public.feedback;
create policy "Citizens can insert own feedback"
  on public.feedback
  for insert
  to authenticated
  with check (
    auth.uid() = user_id
    and status = 'new'
    and admin_note is null
  );

drop policy if exists "Admins can update feedback status and notes" on public.feedback;
create policy "Admins can update feedback status and notes"
  on public.feedback
  for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Citizens can delete orphaned feedback without answers" on public.feedback;
create policy "Citizens can delete orphaned feedback without answers"
  on public.feedback
  for delete
  to authenticated
  using (
    auth.uid() = user_id
    and not exists (
      select 1
      from public.feedback_answers fa
      where fa.feedback_id = id
    )
  );

-- feedback_answers policies
drop policy if exists "Users can view own feedback answers or admins can view all" on public.feedback_answers;
create policy "Users can view own feedback answers or admins can view all"
  on public.feedback_answers
  for select
  to authenticated
  using (
    public.is_admin()
    or exists (
      select 1
      from public.feedback f
      where f.id = feedback_id
        and f.user_id = auth.uid()
    )
  );

drop policy if exists "Citizens can insert answers for own feedback" on public.feedback_answers;
create policy "Citizens can insert answers for own feedback"
  on public.feedback_answers
  for insert
  to authenticated
  with check (
    exists (
      select 1
      from public.feedback f
      where f.id = feedback_id
        and f.user_id = auth.uid()
    )
    and exists (
      select 1
      from public.questions q
      where q.id = question_id
        and q.is_active = true
    )
  );

-- ============================================================================
-- 5. SUPABASE STORAGE BUCKET & RLS (feedback-photos, max 5 MB, images only)
-- ============================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'feedback-photos',
  'feedback-photos',
  false,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif']
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Users can upload own feedback photos" on storage.objects;
create policy "Users can upload own feedback photos"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'feedback-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Users can view own photos and admins view all" on storage.objects;
create policy "Users can view own photos and admins view all"
  on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'feedback-photos'
    and (
      (storage.foldername(name))[1] = auth.uid()::text
      or public.is_admin()
    )
  );

drop policy if exists "Users can delete own photos and admins delete any" on storage.objects;
create policy "Users can delete own photos and admins delete any"
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'feedback-photos'
    and (
      (storage.foldername(name))[1] = auth.uid()::text
      or public.is_admin()
    )
  );

-- ============================================================================
-- 6. ANALYTICS VIEWS & ADMIN RPC FUNCTIONS
-- ============================================================================

create or replace view public.v_problem_rate_by_category
with (security_invoker = true) as
select
  c.id as category_id,
  c.name as category_name,
  c.slug as category_slug,
  count(distinct f.id)::bigint as total_feedback,
  count(fa.id)::bigint as total_answers,
  count(fa.id) filter (where fa.answer = false)::bigint as no_count,
  count(fa.id) filter (where fa.answer = true)::bigint as yes_count,
  coalesce(
    round(
      (count(fa.id) filter (where fa.answer = false)::numeric / nullif(count(fa.id), 0)::numeric) * 100,
      1
    ),
    0
  )::numeric(5,1) as problem_rate
from public.categories c
left join public.feedback f on f.category_id = c.id
left join public.feedback_answers fa on fa.feedback_id = f.id
group by c.id, c.name, c.slug
order by problem_rate desc, c.name asc;

create or replace view public.v_problem_rate_by_area
with (security_invoker = true) as
select
  f.area,
  count(distinct f.id)::bigint as total_feedback,
  count(fa.id)::bigint as total_answers,
  count(fa.id) filter (where fa.answer = false)::bigint as no_count,
  coalesce(
    round(
      (count(fa.id) filter (where fa.answer = false)::numeric / nullif(count(fa.id), 0)::numeric) * 100,
      1
    ),
    0
  )::numeric(5,1) as problem_rate
from public.feedback f
left join public.feedback_answers fa on fa.feedback_id = f.id
group by f.area
order by no_count desc, total_feedback desc, f.area asc;

create or replace view public.v_feedback_per_month
with (security_invoker = true) as
select
  to_char(date_trunc('month', f.created_at), 'YYYY-MM') as month_key,
  to_char(date_trunc('month', f.created_at), 'Mon YYYY') as month_label,
  count(distinct f.id)::bigint as feedback_count,
  count(fa.id) filter (where fa.answer = false)::bigint as no_count,
  count(fa.id) filter (where fa.answer = true)::bigint as yes_count,
  coalesce(
    round(
      (count(fa.id) filter (where fa.answer = false)::numeric / nullif(count(fa.id), 0)::numeric) * 100,
      1
    ),
    0
  )::numeric(5,1) as problem_rate
from public.feedback f
left join public.feedback_answers fa on fa.feedback_id = f.id
group by date_trunc('month', f.created_at)
order by date_trunc('month', f.created_at) asc;

create or replace function public.get_admin_dashboard_summary()
returns table (
  total_users bigint,
  total_feedback bigint,
  total_no_responses bigint,
  total_yes_responses bigint,
  most_problematic_category_name text,
  most_problematic_category_rate numeric
)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'Forbidden: admin access required.';
  end if;

  return query
  with top_cat as (
    select v.category_name, v.problem_rate
    from public.v_problem_rate_by_category v
    where v.total_answers > 0
    order by v.problem_rate desc, v.no_count desc
    limit 1
  )
  select
    (select count(*)::bigint from public.profiles where role = 'citizen') as total_users,
    (select count(*)::bigint from public.feedback) as total_feedback,
    (select count(*)::bigint from public.feedback_answers where answer = false) as total_no_responses,
    (select count(*)::bigint from public.feedback_answers where answer = true) as total_yes_responses,
    (select tc.category_name from top_cat tc) as most_problematic_category_name,
    coalesce((select tc.problem_rate from top_cat tc), 0)::numeric as most_problematic_category_rate;
end;
$$;

create or replace function public.get_problem_rate_by_category()
returns table (
  category_id uuid,
  category_name text,
  category_slug text,
  total_feedback bigint,
  total_answers bigint,
  no_count bigint,
  yes_count bigint,
  problem_rate numeric
)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'Forbidden: admin access required.';
  end if;

  return query
  select
    v.category_id,
    v.category_name,
    v.category_slug,
    v.total_feedback,
    v.total_answers,
    v.no_count,
    v.yes_count,
    v.problem_rate::numeric
  from public.v_problem_rate_by_category v;
end;
$$;

create or replace function public.get_problem_rate_by_area()
returns table (
  area text,
  total_feedback bigint,
  total_answers bigint,
  no_count bigint,
  problem_rate numeric
)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'Forbidden: admin access required.';
  end if;

  return query
  select
    v.area,
    v.total_feedback,
    v.total_answers,
    v.no_count,
    v.problem_rate::numeric
  from public.v_problem_rate_by_area v;
end;
$$;

create or replace function public.get_feedback_per_month(months_back integer default 12)
returns table (
  month_key text,
  month_label text,
  feedback_count bigint,
  no_count bigint,
  yes_count bigint,
  problem_rate numeric
)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'Forbidden: admin access required.';
  end if;

  return query
  select
    to_char(date_trunc('month', f.created_at), 'YYYY-MM') as month_key,
    to_char(date_trunc('month', f.created_at), 'Mon YYYY') as month_label,
    count(distinct f.id)::bigint as feedback_count,
    count(fa.id) filter (where fa.answer = false)::bigint as no_count,
    count(fa.id) filter (where fa.answer = true)::bigint as yes_count,
    coalesce(
      round(
        (count(fa.id) filter (where fa.answer = false)::numeric / nullif(count(fa.id), 0)::numeric) * 100,
        1
      ),
      0
    )::numeric as problem_rate
  from public.feedback f
  left join public.feedback_answers fa on fa.feedback_id = f.id
  where f.created_at >= date_trunc('month', now()) - make_interval(months => greatest(months_back - 1, 0))
  group by date_trunc('month', f.created_at)
  order by date_trunc('month', f.created_at) asc;
end;
$$;

create or replace function public.get_frequent_problems_by_area(limit_count integer default 15)
returns table (
  area text,
  category_name text,
  question_id uuid,
  question_text text,
  no_count bigint,
  total_answers bigint,
  problem_rate numeric
)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'Forbidden: admin access required.';
  end if;

  return query
  select
    f.area,
    c.name as category_name,
    q.id as question_id,
    q.text as question_text,
    count(fa.id) filter (where fa.answer = false)::bigint as no_count,
    count(fa.id)::bigint as total_answers,
    coalesce(
      round(
        (count(fa.id) filter (where fa.answer = false)::numeric / nullif(count(fa.id), 0)::numeric) * 100,
        1
      ),
      0
    )::numeric as problem_rate
  from public.feedback_answers fa
  join public.feedback f on f.id = fa.feedback_id
  join public.questions q on q.id = fa.question_id
  join public.categories c on c.id = f.category_id
  group by f.area, c.name, q.id, q.text
  having count(fa.id) filter (where fa.answer = false) > 0
  order by no_count desc, problem_rate desc
  limit greatest(limit_count, 1);
end;
$$;

grant execute on function public.get_admin_dashboard_summary() to authenticated;
grant execute on function public.get_problem_rate_by_category() to authenticated;
grant execute on function public.get_problem_rate_by_area() to authenticated;
grant execute on function public.get_feedback_per_month(integer) to authenticated;
grant execute on function public.get_frequent_problems_by_area(integer) to authenticated;
