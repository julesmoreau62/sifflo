-- Progression des joueurs : bilan de saison privé, objectifs, ressenti après match,
-- carnet de compétences et postes préférés. Que du texte et des nombres : rien dans le stockage.
--
-- Qui voit quoi :
--   - bilan, objectifs, ressenti, compétences, postes : le joueur, ses parents (my_player_ids) et
--     l'encadrement de ses équipes (is_staff_of_player, dirigeants compris). Jamais les autres familles.

-- ---------------------------------------------------------------------------
-- 1. Bilan de saison privé : même contenu que player_card, pour la famille et l'encadrement,
--    mineurs compris et carte publique ou non. Jamais de photo (un mineur n'en a pas).
-- ---------------------------------------------------------------------------

create or replace function private_player_card(p_player uuid, p_since timestamptz) returns jsonb
language sql stable security definer set search_path = public as $$
  with pl as (
    select * from players
    where id = p_player and club_id = current_club_id()
      and (id in (select my_player_ids()) or is_staff_of_player(id))
  ),
  ms as (
    select m.id, m.kickoff, m.opponent, m.is_home, m.score_for, m.score_against, m.team_id, t.short_name, t.half_minutes,
           (select role from match_lineups l where l.match_id = m.id and l.player_id = p_player) as role,
           (select slot from match_lineups l where l.match_id = m.id and l.player_id = p_player) as slot,
           exists (select 1 from convocations c join convocation_players cp on cp.convocation_id = c.id
                    where c.match_id = m.id and c.published and cp.player_id = p_player and cp.response <> 'absent') as selected
    from matches m join teams t on t.id = m.team_id
    where m.club_id = current_club_id() and m.kind = 'match' and m.status = 'played' and m.kickoff >= p_since and exists (select 1 from pl)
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
    'strong_foot', pl.strong_foot, 'joined_year', pl.joined_year, 'bio', null,
    'photo_path', null,
    'teams', coalesce((select jsonb_agg(jsonb_build_object('id', t.id, 'name', t.name, 'short_name', t.short_name) order by t.sort_order)
                        from team_players tp join teams t on t.id = tp.team_id where tp.player_id = pl.id), '[]'),
    'matches', coalesce((select jsonb_agg(jsonb_build_object(
        'id', ms.id, 'kickoff', ms.kickoff, 'opponent', ms.opponent, 'is_home', ms.is_home,
        'score_for', ms.score_for, 'score_against', ms.score_against, 'team', ms.short_name,
        'total', 2 * ms.half_minutes, 'role', ms.role, 'slot', ms.slot, 'selected', ms.selected,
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
revoke execute on function private_player_card(uuid, timestamptz) from public, anon;
grant execute on function private_player_card(uuid, timestamptz) to authenticated;

-- ---------------------------------------------------------------------------
-- 2. Objectifs personnels et points d'étape (note de 1 à 5, du joueur ou de l'éducateur)
-- ---------------------------------------------------------------------------

create table player_goals (
  id          uuid primary key default gen_random_uuid(),
  club_id     uuid not null default current_club_id() references clubs (id) on delete cascade,
  player_id   uuid not null,
  title       text not null check (char_length(btrim(title)) between 2 and 120),
  achieved_at timestamptz,
  author_id   uuid references profiles (id) on delete set null,
  created_at  timestamptz not null default now(),
  unique (club_id, id),
  constraint player_goals_player_id_fkey foreign key (club_id, player_id) references players (club_id, id) on delete cascade
);
create index on player_goals (club_id, player_id, created_at desc);
create index on player_goals (author_id);

alter table player_goals enable row level security;
create policy club_scope on player_goals as restrictive for all
  using (club_id = (select current_club_id()))
  with check (club_id = (select current_club_id()));
create policy player_goals_select on player_goals for select
  using (player_id in (select my_player_ids()) or is_staff_of_player(player_id));
create policy player_goals_insert on player_goals for insert
  with check ((player_id in (select my_player_ids()) or is_staff_of_player(player_id)) and author_id = (select auth.uid()));
create policy player_goals_update on player_goals for update
  using (player_id in (select my_player_ids()) or is_staff_of_player(player_id))
  with check (player_id in (select my_player_ids()) or is_staff_of_player(player_id));
create policy player_goals_delete on player_goals for delete
  using (author_id = (select auth.uid()) or is_staff_of_player(player_id));

create table goal_checkins (
  id         uuid primary key default gen_random_uuid(),
  club_id    uuid not null default current_club_id() references clubs (id) on delete cascade,
  goal_id    uuid not null,
  rating     smallint not null check (rating between 1 and 5),
  comment    text check (comment is null or char_length(comment) <= 300),
  by_staff   boolean not null default false,
  author_id  uuid references profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  constraint goal_checkins_goal_id_fkey foreign key (club_id, goal_id) references player_goals (club_id, id) on delete cascade
);
create index on goal_checkins (club_id, goal_id, created_at);
create index on goal_checkins (author_id);

create function goal_player(p_goal uuid) returns uuid
language sql stable security definer set search_path = public as $$
  select player_id from player_goals where id = p_goal and club_id = current_club_id();
$$;
revoke execute on function goal_player(uuid) from public, anon;
grant execute on function goal_player(uuid) to authenticated;

-- « by_staff » dit qui a noté : calculé par la base, jamais cru.
create function goal_checkins_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.by_staff := is_staff_of_player(goal_player(new.goal_id)) and goal_player(new.goal_id) not in (select my_player_ids());
  return new;
end;
$$;
revoke execute on function goal_checkins_guard() from public, anon, authenticated;
create trigger goal_checkins_guard before insert on goal_checkins for each row execute function goal_checkins_guard();

alter table goal_checkins enable row level security;
create policy club_scope on goal_checkins as restrictive for all
  using (club_id = (select current_club_id()))
  with check (club_id = (select current_club_id()));
create policy goal_checkins_select on goal_checkins for select
  using (goal_player(goal_id) in (select my_player_ids()) or is_staff_of_player(goal_player(goal_id)));
create policy goal_checkins_insert on goal_checkins for insert
  with check ((goal_player(goal_id) in (select my_player_ids()) or is_staff_of_player(goal_player(goal_id))) and author_id = (select auth.uid()));
create policy goal_checkins_delete on goal_checkins for delete
  using (author_id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- 3. Ressenti après match (sensation, fatigue, douleur), dans les 7 jours qui suivent le match
-- ---------------------------------------------------------------------------

create table match_feedback (
  id         uuid primary key default gen_random_uuid(),
  club_id    uuid not null default current_club_id() references clubs (id) on delete cascade,
  match_id   uuid not null,
  player_id  uuid not null,
  feeling    smallint not null check (feeling between 1 and 5),
  fatigue    smallint not null check (fatigue between 1 and 5),
  pain       boolean not null default false,
  comment    text check (comment is null or char_length(comment) <= 300),
  author_id  uuid references profiles (id) on delete set null,
  updated_at timestamptz not null default now(),
  unique (match_id, player_id),
  constraint match_feedback_match_id_fkey foreign key (club_id, match_id) references matches (club_id, id) on delete cascade,
  constraint match_feedback_player_id_fkey foreign key (club_id, player_id) references players (club_id, id) on delete cascade
);
create index on match_feedback (club_id, match_id);
create index on match_feedback (club_id, player_id, updated_at desc);
create index on match_feedback (author_id);

/** Ressenti ouvert : match joué de l'équipe du joueur, terminé depuis moins de 7 jours. */
create function feedback_open(p_match uuid, p_player uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from matches m
                 where m.id = p_match and m.club_id = current_club_id() and m.status = 'played'
                   and m.kickoff between now() - interval '7 days' and now()
                   and player_in_team(p_player, m.team_id));
$$;
revoke execute on function feedback_open(uuid, uuid) from public, anon;
grant execute on function feedback_open(uuid, uuid) to authenticated;

alter table match_feedback enable row level security;
create policy club_scope on match_feedback as restrictive for all
  using (club_id = (select current_club_id()))
  with check (club_id = (select current_club_id()));
create policy match_feedback_select on match_feedback for select
  using (player_id in (select my_player_ids()) or is_staff_of_player(player_id));
create policy match_feedback_insert on match_feedback for insert
  with check (player_id in (select my_player_ids()) and author_id = (select auth.uid()) and feedback_open(match_id, player_id));
create policy match_feedback_update on match_feedback for update
  using (player_id in (select my_player_ids()))
  with check (player_id in (select my_player_ids()) and author_id = (select auth.uid()) and feedback_open(match_id, player_id));

-- ---------------------------------------------------------------------------
-- 4. Carnet de compétences (liste dans src/lib/progression.ts) : coché par l'encadrement
-- ---------------------------------------------------------------------------

create table player_skills (
  id          uuid primary key default gen_random_uuid(),
  club_id     uuid not null default current_club_id() references clubs (id) on delete cascade,
  player_id   uuid not null,
  skill       text not null check (skill ~ '^[a-z0-9-]{2,40}$'),
  acquired_at timestamptz not null default now(),
  author_id   uuid references profiles (id) on delete set null,
  unique (player_id, skill),
  constraint player_skills_player_id_fkey foreign key (club_id, player_id) references players (club_id, id) on delete cascade
);
create index on player_skills (author_id);
create index on player_skills (club_id, player_id);

alter table player_skills enable row level security;
create policy club_scope on player_skills as restrictive for all
  using (club_id = (select current_club_id()))
  with check (club_id = (select current_club_id()));
create policy player_skills_select on player_skills for select
  using (player_id in (select my_player_ids()) or is_staff_of_player(player_id));
create policy player_skills_insert on player_skills for insert
  with check (is_staff_of_player(player_id) and author_id = (select auth.uid()));
create policy player_skills_delete on player_skills for delete
  using (is_staff_of_player(player_id));

-- ---------------------------------------------------------------------------
-- 5. Postes préférés (au plus trois, dans l'ordre), donnés par le joueur ou ses parents
-- ---------------------------------------------------------------------------

create table player_positions (
  club_id    uuid not null default current_club_id() references clubs (id) on delete cascade,
  player_id  uuid not null,
  positions  text[] not null check (cardinality(positions) between 1 and 3),
  updated_at timestamptz not null default now(),
  primary key (player_id),
  constraint player_positions_player_id_fkey foreign key (club_id, player_id) references players (club_id, id) on delete cascade
);
create index on player_positions (club_id, player_id);

alter table player_positions enable row level security;
create policy club_scope on player_positions as restrictive for all
  using (club_id = (select current_club_id()))
  with check (club_id = (select current_club_id()));
create policy player_positions_select on player_positions for select
  using (player_id in (select my_player_ids()) or is_staff_of_player(player_id));
create policy player_positions_insert on player_positions for insert
  with check (player_id in (select my_player_ids()) or is_staff_of_player(player_id));
create policy player_positions_update on player_positions for update
  using (player_id in (select my_player_ids()) or is_staff_of_player(player_id))
  with check (player_id in (select my_player_ids()) or is_staff_of_player(player_id));
create policy player_positions_delete on player_positions for delete
  using (player_id in (select my_player_ids()) or is_staff_of_player(player_id));
