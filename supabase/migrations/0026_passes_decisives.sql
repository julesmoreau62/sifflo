-- Passes décisives : le passeur d'un but du club (facultatif), saisi en direct avec le buteur.
-- Même club que le match (clé composite), jamais le buteur lui-même, seulement sur un but « dans le jeu »
-- (ni penalty ni contre son camp).

alter table match_events
  add column assist_player_id uuid,
  add constraint match_events_assist_player_id_fkey foreign key (club_id, assist_player_id)
    references players (club_id, id) on delete set null (assist_player_id),
  add constraint match_events_assist_check check (
    assist_player_id is null
    or (kind = 'goal' and side = 'club' and assist_player_id is distinct from player_id));

create index on match_events (assist_player_id) where assist_player_id is not null;

-- Fil du match : ajoute le passeur (nom abrégé, comme le buteur).
drop function match_timeline(uuid);
create function match_timeline(p_match uuid)
returns table(id uuid, kind event_kind, side event_side, minute integer, player_name text, assist_name text, created_at timestamptz)
language sql stable security definer set search_path = public as $$
  select e.id, e.kind, e.side, e.minute,
         case when p.id is null then null else p.first_name || ' ' || left(p.last_name, 1) || '.' end,
         case when a.id is null then null else a.first_name || ' ' || left(a.last_name, 1) || '.' end,
         e.created_at
  from match_events e
  left join players p on p.id = e.player_id
  left join players a on a.id = e.assist_player_id
  where e.match_id = p_match and e.club_id = current_club_id()
  order by e.minute nulls last, e.created_at;
$$;

-- Carte d'un joueur : ses passes décisives par match ; un match où il n'a fait « que » une passe compte.
create or replace function player_card(p_player uuid, p_since timestamptz) returns jsonb
language sql stable security definer set search_path = public as $$
  with pl as (
    select * from players
    where id = p_player and club_id = current_club_id() and card_public and not is_minor(birth_date)
  ),
  ms as (
    select m.id, m.kickoff, m.opponent, m.is_home, m.score_for, m.score_against, m.team_id, t.short_name, t.half_minutes,
           (select role from match_lineups l where l.match_id = m.id and l.player_id = p_player) as role,
           exists (select 1 from convocations c join convocation_players cp on cp.convocation_id = c.id
                    where c.match_id = m.id and c.published and cp.player_id = p_player and cp.response <> 'absent') as selected
    from matches m join teams t on t.id = m.team_id
    where m.kind = 'match' and m.status = 'played' and m.kickoff >= p_since and exists (select 1 from pl)
      and (exists (select 1 from match_lineups l where l.match_id = m.id and l.player_id = p_player)
        or exists (select 1 from convocations c join convocation_players cp on cp.convocation_id = c.id
                    where c.match_id = m.id and c.published and cp.player_id = p_player and cp.response <> 'absent')
        or exists (select 1 from match_events e where e.match_id = m.id and p_player in (e.player_id, e.assist_player_id)))
  ),
  motm as (
    select v.match_id, v.player_id, rank() over (partition by v.match_id order by count(*) desc) as rk
    from motm_votes v join ms on ms.id = v.match_id
    where not motm_open(v.match_id)
    group by v.match_id, v.player_id
  )
  select jsonb_build_object(
    'id', pl.id, 'first_name', pl.first_name, 'last_name', pl.last_name,
    'shirt_number', pl.shirt_number, 'position', pl.position,
    'strong_foot', pl.strong_foot, 'joined_year', pl.joined_year, 'bio', pl.bio,
    'photo_path', case when pl.image_consent then pl.photo_path end,
    'teams', coalesce((select jsonb_agg(jsonb_build_object('id', t.id, 'name', t.name, 'short_name', t.short_name) order by t.sort_order)
                        from team_players tp join teams t on t.id = tp.team_id where tp.player_id = pl.id), '[]'),
    'matches', coalesce((select jsonb_agg(jsonb_build_object(
        'id', ms.id, 'kickoff', ms.kickoff, 'opponent', ms.opponent, 'is_home', ms.is_home,
        'score_for', ms.score_for, 'score_against', ms.score_against, 'team', ms.short_name,
        'total', 2 * ms.half_minutes, 'role', ms.role, 'selected', ms.selected,
        'subs', coalesce((select jsonb_agg(jsonb_build_object('minute', s.minute, 'player_out', s.player_out, 'player_in', s.player_in)
                                            order by s.minute, s.created_at)
                          from match_substitutions s where s.match_id = ms.id and p_player in (s.player_out, s.player_in)), '[]'),
        'events', coalesce((select jsonb_agg(jsonb_build_object('kind', e.kind, 'side', e.side, 'minute', e.minute) order by e.minute)
                            from match_events e where e.match_id = ms.id and e.player_id = p_player), '[]'),
        'assists', (select count(*) from match_events e where e.match_id = ms.id and e.assist_player_id = p_player),
        'motm', exists (select 1 from motm where motm.match_id = ms.id and motm.player_id = p_player and motm.rk = 1)
      ) order by ms.kickoff desc) from ms), '[]')
  )
  from pl;
$$;
