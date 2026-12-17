insert into storage.buckets (id, name, public, file_size_limit)
values ('stats-uploads', 'stats-uploads', true, 52428800)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit;

create policy "Public can view statistics files"
on storage.objects for select
to anon
using (bucket_id = 'stats-uploads');

create policy "Public can upload statistics files"
on storage.objects for insert
to anon
with check (
  bucket_id = 'stats-uploads'
  and (storage.foldername(name))[1] in ('set-a', 'set-b', 'set-c', 'set-d', 'set-e')
);
