-- product-attachments bucket for product files
-- Apply this in Supabase SQL Editor or migration system.

insert into storage.buckets (id, name, public)
values ('product-attachments', 'product-attachments', true)
on conflict (id) do nothing;

drop policy if exists "Public read product attachments" on storage.objects;
create policy "Public read product attachments"
on storage.objects
for select
using (bucket_id = 'product-attachments');

drop policy if exists "Allow anon upload product attachments" on storage.objects;
create policy "Allow anon upload product attachments"
on storage.objects
for insert
to anon, authenticated
with check (bucket_id = 'product-attachments');

drop policy if exists "Allow anon update product attachments" on storage.objects;
create policy "Allow anon update product attachments"
on storage.objects
for update
to anon, authenticated
using (bucket_id = 'product-attachments')
with check (bucket_id = 'product-attachments');

drop policy if exists "Allow anon delete product attachments" on storage.objects;
create policy "Allow anon delete product attachments"
on storage.objects
for delete
to anon, authenticated
using (bucket_id = 'product-attachments');
