-- InfraTrack: 0004_storage.sql
-- Private storage bucket 'complaint-photos' (5 MB max, images only) + RLS policies.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'complaint-photos',
  'complaint-photos',
  false,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif']
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Upload path convention used by Server Actions: <auth.uid()>/<uuid>.<ext>
drop policy if exists "Complaint photos storage: authenticated upload to own folder" on storage.objects;
create policy "Complaint photos storage: authenticated upload to own folder"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'complaint-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Complaint photos storage: delete own uploads" on storage.objects;
create policy "Complaint photos storage: delete own uploads"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'complaint-photos'
    and (
      (storage.foldername(name))[1] = auth.uid()::text
      or public.is_admin()
    )
  );

drop policy if exists "Complaint photos storage: read via complaint participation or admin" on storage.objects;
create policy "Complaint photos storage: read via complaint participation or admin"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'complaint-photos'
    and (
      (storage.foldername(name))[1] = auth.uid()::text
      or public.is_admin()
      or exists (
        select 1
        from public.complaint_photos cp
        join public.complaints c on c.id = cp.complaint_id
        where cp.storage_path = name
          and (c.citizen_id = auth.uid() or c.assigned_worker_id = auth.uid())
      )
    )
  );
