-- Classements de l'équipe sur la saison : buteurs, passeurs, hommes du match.
-- Lecture publique comme team_scorers : noms abrégés pour tous (mineurs compris), jamais de date de naissance.
-- L'identifiant n'est renvoyé que pour un joueur majeur à carte publique, pour lier vers sa carte.

create or replace function team_leaders(p_team uuid, p_since timestamptz)
returns table(player_id uuid, player_name text, goals bigint, assists bigint, motm bigint)
language sql stable security definer set search_path = public as $$
  with ms as (
    select id from matches
    where team_id = p_team and club_id = current_club_id() and kind = 'match' and status = 'played' and kickoff >= p_since
  ),
  g as (
    select e.player_id as pid, count(*) as n from match_events e join ms on ms.id = e.match_id
    where e.side = 'club' and e.kind in ('goal', 'penalty_goal') and e.player_id is not null
    group by e.player_id
  ),
  a as (
    select e.assist_player_id as pid, count(*) as n from match_events e join ms on ms.id = e.match_id
    where e.assist_player_id is not null
    group by e.assist_player_id
  ),
  votes as (
    select v.match_id, v.player_id, rank() over (partition by v.match_id order by count(*) desc) as rk
    from motm_votes v join ms on ms.id = v.match_id
    where not motm_open(v.match_id)
    group by v.match_id, v.player_id
  ),
  h as (select player_id as pid, count(*) as n from votes where rk = 1 group by player_id),
  ids as (select pid from g union select pid from a union select pid from h)
  select case when p.card_public and not is_minor(p.birth_date) then p.id end,
         p.first_name || ' ' || left(p.last_name, 1) || '.',
         coalesce(g.n, 0), coalesce(a.n, 0), coalesce(h.n, 0)
  from ids
  join players p on p.id = ids.pid and p.club_id = current_club_id()
  left join g on g.pid = ids.pid
  left join a on a.pid = ids.pid
  left join h on h.pid = ids.pid;
$$;

grant execute on function team_leaders(uuid, timestamptz) to anon, authenticated;
