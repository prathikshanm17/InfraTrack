-- InfraTrack: 0013_draft_idempotency_and_taluk_fixes.sql
-- Clears any historical duplicate draft_id values (keeping the earliest complaint per draft_id)
-- before creating the unique index for idempotent submission.

with ranked as (
  select
    id,
    row_number() over (
      partition by draft_id
      order by created_at asc, id asc
    ) as rn
  from public.complaints
  where draft_id is not null
)
update public.complaints c
set draft_id = null
from ranked r
where c.id = r.id
  and r.rn > 1;

drop index if exists public.idx_complaints_draft_id;
create unique index if not exists uq_complaints_draft_id
  on public.complaints (draft_id)
  where draft_id is not null;
