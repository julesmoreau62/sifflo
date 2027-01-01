-- Cartes de joueur publiques : joueurs majeurs seulement.
-- Statistiques de la saison (sélections, matchs, minutes, buts, cartons, homme du match) et photo.
-- Un mineur (ou un joueur sans date de naissance) n'a jamais de carte publique ni de photo.
-- La photo n'est montrée qu'avec le droit à l'image ; le retrait du droit la détache.
-- Le joueur majeur ou l'encadrement peut masquer la carte.

alter table players
  add column card_public boolean not null default true,
  add column photo_path  text check (photo_path is null or photo_path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.(webp|jpg)$');

-- Encadrement du joueur, ou le joueur lui-même s'il est majeur (date de naissance enregistrée).
create or replace function can_edit_player_card(p_player uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select is_active() and (
    is_admin() or is_staff_of_player(p_player)
    or exists (select 1 from players p where p.id = p_player and p.user_id = auth.uid() and not is_minor(p.birth_date)));
$$;

-- Même contrôle à partir du dossier d'un fichier (« <id du joueur>/<fichier> ») : utilisé par le stockage.
create or replace function can_edit_player_photo(p_folder text) returns boolean
language plpgsql stable security definer set search_path = public as $$
begin
  if p_folder !~ '^[0-9a-f-]{36}$' then return false; end if;
  return can_edit_player_card(p_folder::uuid)
     and exists (select 1 from players p where p.id = p_folder::uuid and not is_minor(p.birth_date) and p.image_consent);
end $$;

create or replace function players_card_guard() returns trigger
language plpgsql set search_path = public as $$
begin
  -- Choisir la photo ou masquer la carte : le joueur majeur ou son encadrement (pas un parent).
  if tg_op = 'UPDATE' and auth.uid() is not null and not can_edit_player_card(new.id)
     and (new.card_public is distinct from old.card_public
          or (new.photo_path is distinct from old.photo_path and new.photo_path is not null)) then
    raise exception 'Seuls le joueur majeur et son encadrement gèrent sa carte';
  end if;
  if new.photo_path is not null and split_part(new.photo_path, '/', 1) <> new.id::text then
    raise exception 'Photo d''un autre joueur';
  end if;
  -- Plus de droit à l'image, ou joueur « mineur » (date corrigée ou effacée) : photo détachée.
  if not new.image_consent or is_minor(new.birth_date) then
    new.photo_path := null;
  end if;
  return new;
end $$;

create trigger players_card_guard before insert or update on players
  for each row execute function players_card_guard();

-- Joueurs majeurs d'une équipe avec une carte publique (lecture par tous, visiteurs compris).
create or replace function team_public_players(p_team uuid)
returns table (player_id uuid, first_name text, last_name text, shirt_number int, player_position text, photo_path text)
language sql stable security definer set search_path = public as $$
  select p.id, p.first_name, p.last_name, p.shirt_number, p.position,
         case when p.image_consent then p.photo_path end
  from team_players tp join players p on p.id = tp.player_id
  where tp.team_id = p_team and p.card_public and not is_minor(p.birth_date)
  order by p.shirt_number nulls last, p.first_name;
$$;

-- Carte d'un joueur : null pour un mineur ou une carte masquée.
-- Ne renvoie que les données du joueur lui-même (ses entrées et sorties, ses cartons, ses buts) :
-- le temps de jeu est calculé dans l'appli avec la même règle que le reste (src/lib/lineup.ts).
create or replace function player_card(p_player uuid, p_since timestamptz)
returns jsonb
language sql stable security definer set search_path = public as $$
  with pl as (
    select * from players where id = p_player and card_public and not is_minor(birth_date)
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

revoke execute on function can_edit_player_card(uuid) from public, anon;
revoke execute on function can_edit_player_photo(text) from public, anon;
grant execute on function can_edit_player_card(uuid) to authenticated;
grant execute on function can_edit_player_photo(text) to authenticated;
grant execute on function team_public_players(uuid) to anon, authenticated;
grant execute on function player_card(uuid, timestamptz) to anon, authenticated;
