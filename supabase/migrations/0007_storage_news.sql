-- Photos publiques des actualités ; envoi et suppression réservés aux dirigeants.
-- Spécifique à Supabase Storage : non chargé par PGlite.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('news', 'news', true, 2097152, array['image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do nothing;

create policy news_photos_select on storage.objects for select to authenticated
  using (bucket_id = 'news' and public.is_admin());
create policy news_photos_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'news' and public.is_admin());
create policy news_photos_delete on storage.objects for delete to authenticated
  using (bucket_id = 'news' and public.is_admin());
