-- Stockage et plusieurs clubs. Spécifique à Supabase Storage : non chargé par PGlite.
-- Le club vient du chemin du fichier (<club_id>/…), pas de l'en-tête de la requête.
-- « players » garde ses chemins <player_id>/… : can_edit_player_card évalue déjà le club du joueur.

-- Contrôle du dossier sans conversion directe en uuid (une conversion ratée ferait échouer la requête).
create or replace function can_admin_club_folder(p_folder text) returns boolean
language plpgsql stable security definer set search_path = public as $$
begin
  if p_folder is null or p_folder !~ '^[0-9a-f-]{36}$' then return false; end if;
  return is_club_admin(p_folder::uuid);
end $$;

revoke execute on function can_admin_club_folder(text) from public, anon;
grant execute on function can_admin_club_folder(text) to authenticated;

-- Lecture nécessaire à l'envoi en remplacement (upsert) et au listage avant suppression.
create policy partners_logos_select on storage.objects for select to authenticated
  using (bucket_id = 'partners' and public.can_admin_club_folder((storage.foldername(name))[1]));
alter policy partners_logos_insert on storage.objects
  with check (bucket_id = 'partners' and public.can_admin_club_folder((storage.foldername(name))[1]));
alter policy partners_logos_update on storage.objects
  using (bucket_id = 'partners' and public.can_admin_club_folder((storage.foldername(name))[1]));
alter policy partners_logos_delete on storage.objects
  using (bucket_id = 'partners' and public.can_admin_club_folder((storage.foldername(name))[1]));

alter policy news_photos_select on storage.objects
  using (bucket_id = 'news' and public.can_admin_club_folder((storage.foldername(name))[1]));
alter policy news_photos_insert on storage.objects
  with check (bucket_id = 'news' and public.can_admin_club_folder((storage.foldername(name))[1]));
alter policy news_photos_delete on storage.objects
  using (bucket_id = 'news' and public.can_admin_club_folder((storage.foldername(name))[1]));
