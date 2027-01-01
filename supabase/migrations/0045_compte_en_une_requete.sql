-- Compte connecté en une seule requête (getViewer, src/lib/auth.ts).
-- Avant : six requêtes à chaque page (profil, statut dans le club, équipes encadrées, équipes suivies,
-- joueurs du compte, puis leurs équipes), dont une seconde vague après les cinq premières.
-- security invoker : la RLS et le cloisonnement entre clubs s'appliquent comme pour les lectures directes,
-- le résultat est donc exactement celui des six requêtes d'avant.

create function my_viewer()
returns jsonb
language sql stable security invoker set search_path = public as $$
  select case when auth.uid() is null then null else jsonb_build_object(
    'profile', (select to_jsonb(p) from (
      select id, first_name, last_name, phone, notif_matches, notif_news from profiles where id = auth.uid()
    ) p),
    'member', (select to_jsonb(m) from (
      select status, is_admin, roles, request_note from club_members where user_id = auth.uid() limit 1
    ) m),
    'staff', coalesce((select jsonb_agg(team_id) from team_staff where user_id = auth.uid()), '[]'::jsonb),
    'follows', coalesce((select jsonb_agg(team_id) from team_follows where user_id = auth.uid()), '[]'::jsonb),
    'players', coalesce((select jsonb_agg(t.id) from my_player_ids() as t(id)), '[]'::jsonb),
    'member_teams', coalesce((
      select jsonb_agg(distinct tp.team_id) from team_players tp where tp.player_id in (select t.id from my_player_ids() as t(id))
    ), '[]'::jsonb)
  ) end;
$$;
revoke execute on function my_viewer() from public;
grant execute on function my_viewer() to anon, authenticated;
