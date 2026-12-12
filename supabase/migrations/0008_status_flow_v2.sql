-- InfraTrack: 0008_status_flow_v2.sql
-- Adds worker completion metadata (materials_used, time_spent_minutes) and closed_at timestamp
-- for enforcing the 7-day citizen reopen window.

alter table public.complaints
  add column if not exists materials_used text,
  add column if not exists time_spent_minutes integer,
  add column if not exists closed_at timestamptz;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'chk_complaints_time_spent_non_negative'
  ) then
    alter table public.complaints
      add constraint chk_complaints_time_spent_non_negative
      check (time_spent_minutes is null or time_spent_minutes >= 0);
  end if;
end $$;
