-- InfraTrack: 0006_report_flow_v2.sql
-- Adds EXIF verification status, optional landmark, draft tracking, constraints, and indexes.

alter table public.complaints
  add column if not exists exif_status text not null default 'no_exif',
  add column if not exists landmark text,
  add column if not exists draft_id uuid;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'chk_complaints_exif_status'
  ) then
    alter table public.complaints
      add constraint chk_complaints_exif_status
      check (exif_status in ('matched', 'mismatch', 'no_exif'));
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conname = 'chk_complaints_accuracy_non_negative'
  ) then
    alter table public.complaints
      add constraint chk_complaints_accuracy_non_negative
      check (accuracy_meters is null or accuracy_meters >= 0);
  end if;
end $$;

create index if not exists idx_complaints_citizen_cat_status
  on public.complaints (citizen_id, category, status);

create index if not exists idx_complaints_open_cat
  on public.complaints (category, status)
  where status in ('pending', 'verified', 'assigned', 'in_progress');

create index if not exists idx_complaints_draft_id
  on public.complaints (draft_id)
  where draft_id is not null;
