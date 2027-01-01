-- ---------------------------------------------------------------------
-- Plateaux du football d'animation (U7, U9, U11)
-- Un plateau est une rencontre de type « plateau » : plusieurs clubs sur un
-- même lieu, sans score officiel. Il reprend tout ce qui est rattaché à
-- un match (convocation, covoiturage, absences, terrain impraticable,
-- calendrier) ; la base lui interdit le direct, le score et la chronologie.
-- Pour un plateau, `opponent` contient les clubs présents (texte libre,
-- éventuellement vide).
-- ---------------------------------------------------------------------

alter table matches add column kind text not null default 'match' check (kind in ('match', 'plateau'));
alter table matches add column ends_at timestamptz;   -- fin prévue (plateaux)
alter table matches add constraint matches_ends_after_kickoff check (ends_at is null or ends_at > kickoff);

create or replace function plateau_guard() returns trigger
language plpgsql set search_path = public as $$
begin
  if new.kind = 'plateau' then
    if new.status in ('live', 'played') then
      raise exception 'Un plateau n''a ni direct ni résultat';
    end if;
    if new.score_for is not null or new.score_against is not null then
      raise exception 'Un plateau n''a pas de score';
    end if;
  end if;
  if tg_op = 'UPDATE' and new.kind <> old.kind
     and exists (select 1 from match_events where match_id = new.id) then
    raise exception 'Ce match a déjà une chronologie : impossible d''en faire un plateau';
  end if;
  return new;
end $$;
create trigger matches_plateau_guard before insert or update on matches
  for each row execute function plateau_guard();

-- Pas de but ni de carton sur un plateau
create or replace function match_events_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from matches where id = new.match_id and kind = 'plateau') then
    raise exception 'Un plateau n''a pas de chronologie';
  end if;
  return new;
end $$;
create trigger match_events_plateau_guard before insert on match_events
  for each row execute function match_events_guard();

revoke execute on function plateau_guard() from public, anon, authenticated;
revoke execute on function match_events_guard() from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- Rencontres d'un plateau organisé chez nous
-- Pour remettre coupes et médailles, l'encadrement saisit toutes les
-- rencontres du plateau (y compris entre clubs invités) et obtient le
-- classement. Rien n'est publié : réservé à l'encadrement de l'équipe.
-- ---------------------------------------------------------------------

create or replace function is_hosted_plateau(p_match uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from matches where id = p_match and kind = 'plateau' and is_home);
$$;

create table plateau_games (
  id          uuid primary key default gen_random_uuid(),
  match_id    uuid not null references matches (id) on delete cascade,
  home_club   text not null check (length(trim(home_club)) between 1 and 60),
  away_club   text not null check (length(trim(away_club)) between 1 and 60),
  home_goals  int not null check (home_goals between 0 and 99),
  away_goals  int not null check (away_goals between 0 and 99),
  created_by  uuid references profiles (id) on delete set null,
  created_at  timestamptz not null default now(),
  check (lower(trim(home_club)) <> lower(trim(away_club)))
);
create index on plateau_games (match_id, created_at);

alter table plateau_games enable row level security;
create policy plateau_games_select on plateau_games for select
  using (is_staff(match_team(match_id)));
create policy plateau_games_insert on plateau_games for insert
  with check (is_staff(match_team(match_id)) and is_hosted_plateau(match_id) and created_by = auth.uid());
create policy plateau_games_update on plateau_games for update
  using (is_staff(match_team(match_id)))
  with check (is_staff(match_team(match_id)) and is_hosted_plateau(match_id));
create policy plateau_games_delete on plateau_games for delete
  using (is_staff(match_team(match_id)));

-- Classement : 3 points la victoire, 1 le nul ; départage à la différence
-- de buts puis aux buts marqués. Fonction « invoker » : la RLS s'applique,
-- un parent ou un visiteur obtient un classement vide.
create or replace function plateau_ranking(p_match uuid)
returns table (club text, played int, won int, drawn int, lost int, goals_for int, goals_against int, goal_diff int, points int)
language sql stable set search_path = public as $$
  with r as (
    select trim(home_club) as club, home_goals as gf, away_goals as ga from plateau_games where match_id = p_match
    union all
    select trim(away_club), away_goals, home_goals from plateau_games where match_id = p_match
  )
  select min(club), count(*)::int,
         count(*) filter (where gf > ga)::int, count(*) filter (where gf = ga)::int, count(*) filter (where gf < ga)::int,
         sum(gf)::int, sum(ga)::int, (sum(gf) - sum(ga))::int,
         (3 * count(*) filter (where gf > ga) + count(*) filter (where gf = ga))::int
  from r
  group by lower(club)
  order by 9 desc, 8 desc, 6 desc, 1;
$$;

revoke execute on function is_hosted_plateau(uuid) from public, anon;
grant execute on function is_hosted_plateau(uuid) to authenticated;
revoke execute on function plateau_ranking(uuid) from public, anon;
grant execute on function plateau_ranking(uuid) to authenticated;
