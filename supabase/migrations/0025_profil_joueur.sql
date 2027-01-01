-- Profil du joueur sur sa carte : pied fort, année d'arrivée au club, courte présentation.
-- Mêmes règles que la carte : saisis par le joueur majeur ou son encadrement (pas un parent),
-- montrés seulement sur la carte publique (majeurs, carte non masquée).

alter table players
  add column strong_foot text check (strong_foot in ('droit', 'gauche', 'deux')),
  add column joined_year smallint check (joined_year between 1900 and 2100),
  add column bio text check (char_length(bio) <= 280);

create or replace function players_profile_guard() returns trigger
language plpgsql set search_path = public as $$
begin
  if auth.uid() is not null and not can_edit_player_card(new.id)
     and (new.strong_foot is distinct from old.strong_foot
          or new.joined_year is distinct from old.joined_year
          or new.bio is distinct from old.bio) then
    raise exception 'Seuls le joueur majeur et son encadrement modifient son profil';
  end if;
  new.bio := nullif(btrim(new.bio), '');
  return new;
end $$;

create trigger players_profile_guard before update on players
  for each row execute function players_profile_guard();

-- Carte d'un joueur : ajoute le profil. Même filtrage par club, majeurs seulement, carte publique.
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
        or exists (select 1 from match_events e where e.match_id = m.id and e.player_id = p_player))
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
        'motm', exists (select 1 from motm where motm.match_id = ms.id and motm.player_id = p_player and motm.rk = 1)
      ) order by ms.kickoff desc) from ms), '[]')
  )
  from pl;
$$;
