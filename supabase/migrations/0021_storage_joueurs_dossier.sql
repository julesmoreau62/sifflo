-- Règles du stockage « players » : contrôle du dossier sans conversion directe en uuid
-- (une conversion ratée ferait échouer la requête, quel que soit l'espace de stockage).
create or replace function can_edit_player_folder(p_folder text) returns boolean
language plpgsql stable security definer set search_path = public as $$
begin
  if p_folder is null or p_folder !~ '^[0-9a-f-]{36}$' then return false; end if;
  return can_edit_player_card(p_folder::uuid);
end $$;

revoke execute on function can_edit_player_folder(text) from public, anon;
grant execute on function can_edit_player_folder(text) to authenticated;
