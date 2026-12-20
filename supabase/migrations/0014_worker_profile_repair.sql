-- InfraTrack: 0014_worker_profile_repair.sql
-- Idempotent diagnostic view listing auth users with missing or incomplete profiles
-- (does not modify any data automatically).

create or replace view public.v_incomplete_profiles as
select
  u.id as auth_user_id,
  u.email,
  u.created_at as auth_created_at,
  p.id as profile_id,
  p.full_name,
  p.role,
  p.taluk_id,
  p.is_super_admin,
  p.is_active,
  case
    when p.id is null then 'missing_profile'
    when p.role = 'worker' and p.taluk_id is null then 'worker_missing_taluk'
    when p.role = 'admin' and coalesce(p.is_super_admin, false) = false and p.taluk_id is null then 'admin_missing_taluk'
    when p.is_active is null then 'missing_is_active'
    else 'ok'
  end as issue
from auth.users u
left join public.profiles p on p.id = u.id
where p.id is null
   or (p.role = 'worker' and p.taluk_id is null)
   or (p.role = 'admin' and coalesce(p.is_super_admin, false) = false and p.taluk_id is null)
   or p.is_active is null;

-- Run this read-only query in the Supabase SQL Editor to inspect missing/incomplete users:
select * from public.v_incomplete_profiles order by auth_created_at desc;

/*
-- Optional manual repair snippet for ONE worker by email (replace placeholders before running):
insert into public.profiles (
  id,
  full_name,
  role,
  taluk_id,
  is_super_admin,
  is_active,
  must_change_password
)
select
  u.id,
  coalesce(u.raw_user_meta_data->>'full_name', split_part(u.email, '@', 1)),
  'worker'::public.user_role,
  (select id from public.taluks where slug = 'yelahanka' limit 1),
  false,
  true,
  true
from auth.users u
where u.email = 'WORKER_EMAIL_HERE'
on conflict (id) do update
set role = 'worker'::public.user_role,
    taluk_id = excluded.taluk_id,
    is_super_admin = false,
    is_active = true;
*/
