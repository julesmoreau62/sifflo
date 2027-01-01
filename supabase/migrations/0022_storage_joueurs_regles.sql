-- Spécifique à Supabase Storage : non chargé par PGlite.
alter policy players_photos_select on storage.objects
  using (bucket_id = 'players' and public.can_edit_player_folder((storage.foldername(name))[1]));
alter policy players_photos_delete on storage.objects
  using (bucket_id = 'players' and public.can_edit_player_folder((storage.foldername(name))[1]));
