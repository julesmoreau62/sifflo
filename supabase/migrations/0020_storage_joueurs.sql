-- Photos des cartes de joueur : lecture publique, 300 Ko au plus (l'appli les réduit à ~40 Ko en WebP).
-- Envoi et suppression : le joueur majeur ou son encadrement, avec le droit à l'image (can_edit_player_photo).
-- Spécifique à Supabase Storage : non chargé par PGlite.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('players', 'players', true, 307200, array['image/webp', 'image/jpeg'])
on conflict (id) do nothing;

create policy players_photos_select on storage.objects for select to authenticated
  using (bucket_id = 'players' and public.can_edit_player_card(((storage.foldername(name))[1])::uuid));
create policy players_photos_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'players' and public.can_edit_player_photo((storage.foldername(name))[1]));
create policy players_photos_delete on storage.objects for delete to authenticated
  using (bucket_id = 'players' and public.can_edit_player_card(((storage.foldername(name))[1])::uuid));
