-- Supabase Storage bucket + minimal RLS policies for the `photos` bucket.
-- This allows authenticated users to upload ONLY to their own folder: `{auth.uid()}/...`
--
-- Apply in Supabase SQL Editor.

-- Create bucket (private)
insert into storage.buckets (id, name, public)
values ('photos', 'photos', false)
on conflict (id) do nothing;

-- Policies on storage.objects
-- Note: requires RLS enabled on storage.objects (Supabase enables it by default)

drop policy if exists "photos_insert_own_folder" on storage.objects;
create policy "photos_insert_own_folder"
on storage.objects
for insert
to authenticated
with check (
  bucket_id = 'photos'
  and (storage.foldername(name))[1] = auth.uid()::text
);

drop policy if exists "photos_update_own_folder" on storage.objects;
create policy "photos_update_own_folder"
on storage.objects
for update
to authenticated
using (
  bucket_id = 'photos'
  and (storage.foldername(name))[1] = auth.uid()::text
)
with check (
  bucket_id = 'photos'
  and (storage.foldername(name))[1] = auth.uid()::text
);

drop policy if exists "photos_delete_own_folder" on storage.objects;
create policy "photos_delete_own_folder"
on storage.objects
for delete
to authenticated
using (
  bucket_id = 'photos'
  and (storage.foldername(name))[1] = auth.uid()::text
);

