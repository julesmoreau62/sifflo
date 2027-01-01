-- Pronostics plus légers et plus vivants :
-- 1. prediction_board : le classement ne renvoie plus tous les joueurs à chaque visite, seulement
--    les premiers et ma ligne, avec le rang et le nombre de classés déjà calculés par la base.
--    prediction_leaderboard (0033) reste en place pour l'ancienne version de l'appli.
-- 2. prediction_reminders : pour la tâche planifiée, les joueurs du jeu qui n'ont pas encore
--    pronostiqué les matchs du lendemain (une seule notification par compte).

-- 1. Classement allégé ------------------------------------------------------------------------
-- Même calcul et mêmes garde-fous que prediction_leaderboard : membres validés, noms abrégés,
-- aucun identifiant. Rang partagé à points et scores exacts égaux (comme rankLeaders).
create function prediction_board(p_since timestamptz, p_limit int default 10)
returns table(rank int, display_name text, points int, exact int, played int, is_me boolean, players int)
language sql stable security definer set search_path = public as $$
  with scores as (
    select p.user_id,
           pr.first_name || ' ' || left(pr.last_name, 1) || '.' as display_name,
           sum(prediction_points(p.score_for, p.score_against, m.score_for, m.score_against))::int as points,
           (count(*) filter (where p.score_for = m.score_for and p.score_against = m.score_against))::int as exact,
           count(*)::int as played
    from predictions p
    join matches m on m.id = p.match_id and m.club_id = p.club_id
    join club_members cm on cm.club_id = p.club_id and cm.user_id = p.user_id and cm.status = 'active'
    join profiles pr on pr.id = p.user_id
    where p.club_id = current_club_id() and is_active()
      and m.kind = 'match' and m.status = 'played' and m.score_for is not null and m.score_against is not null
      and m.kickoff >= p_since
    group by p.user_id, pr.first_name, pr.last_name
  ), ranked as (
    select s.*,
           (rank() over (order by s.points desc, s.exact desc))::int as rank,
           (row_number() over (order by s.points desc, s.exact desc, s.played, s.display_name))::int as pos,
           (count(*) over ())::int as players
    from scores s
  )
  select r.rank, r.display_name, r.points, r.exact, r.played, r.user_id = auth.uid(), r.players
  from ranked r
  where r.pos <= least(greatest(coalesce(p_limit, 10), 1), 50) or r.user_id = auth.uid()
  order by r.pos;
$$;

revoke execute on function prediction_board(timestamptz, int) from public, anon;
grant execute on function prediction_board(timestamptz, int) to authenticated;

-- 2. Rappel des pronostics ----------------------------------------------------------------------
-- Comptes à relancer : membres validés qui ont joué au moins une fois depuis p_active_since
-- (on ne relance pas tout le club, seulement ceux qui jouent), sans pronostic sur un match ouvert
-- entre p_from et p_to, en dehors des équipes où ils jouent ou qu'ils encadrent.
-- Réservé à la tâche planifiée (clé secrète).
create function prediction_reminders(p_from timestamptz, p_to timestamptz, p_active_since timestamptz)
returns table(club_id uuid, user_id uuid, matches int)
language sql stable security definer set search_path = public as $$
  with gamers as (
    select distinct p.club_id, p.user_id
    from predictions p
    join club_members cm on cm.club_id = p.club_id and cm.user_id = p.user_id and cm.status = 'active'
    where p.created_at >= p_active_since
  ), open_matches as (
    select m.club_id, m.id, m.team_id
    from matches m
    where m.kind = 'match' and m.status = 'scheduled'
      and m.kickoff >= greatest(p_from, now()) and m.kickoff < p_to
  )
  select pl.club_id, pl.user_id, count(*)::int
  from gamers pl
  join open_matches om on om.club_id = pl.club_id
  where not exists (select 1 from predictions x where x.match_id = om.id and x.user_id = pl.user_id)
    and not exists (select 1 from team_staff ts
                    where ts.club_id = om.club_id and ts.team_id = om.team_id and ts.user_id = pl.user_id)
    and not exists (select 1 from team_players tp join players pt on pt.id = tp.player_id and pt.club_id = tp.club_id
                    where tp.club_id = om.club_id and tp.team_id = om.team_id and pt.user_id = pl.user_id)
  group by pl.club_id, pl.user_id;
$$;

revoke execute on function prediction_reminders(timestamptz, timestamptz, timestamptz) from public, anon, authenticated;
grant execute on function prediction_reminders(timestamptz, timestamptz, timestamptz) to service_role;
