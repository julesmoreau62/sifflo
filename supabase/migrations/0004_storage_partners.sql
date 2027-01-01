-- Logos des partenaires : stockage public en lecture, écriture réservée aux dirigeants.
-- (Spécifique à Supabase Storage : non exécuté dans les tests PGlite.)

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('partners', 'partners', true, 2097152, array['image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do nothing;

create policy partners_logos_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'partners' and public.is_admin());
create policy partners_logos_update on storage.objects for update to authenticated
  using (bucket_id = 'partners' and public.is_admin());
create policy partners_logos_delete on storage.objects for delete to authenticated
  using (bucket_id = 'partners' and public.is_admin());
