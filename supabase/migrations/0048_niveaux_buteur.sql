-- Faire revenir chaque semaine : points d'activité (niveaux), série hebdomadaire, récap du lundi,
-- et prono du buteur. Rien n'est stocké pour les points : tout se calcule depuis les gestes déjà
-- enregistrés (réponses, ressentis, pronos, votes, présences, buts).
--
-- Barème (même liste que src/lib/engagement.ts, pour l'affichage) :
--   convocation répondue 10 · séance répondue 5 · présent à l'entraînement 10 · ressenti 10
--   prono 5 · vote homme du match 5 · sondage 5 · point d'objectif 5 · but 20 · passe décisive 10
-- Les présences, buts et passes comptent pour les comptes du joueur : lui-même et ses parents.

-- ---------------------------------------------------------------------------
-- 1. Activité : un geste par ligne (club, compte, date, type, points)
-- ---------------------------------------------------------------------------

create function activity_events(p_club uuid, p_user uuid, p_since timestamptz)
returns table(club_id uuid, user_id uuid, at timestamptz, kind text, xp int)
language sql stable security definer set search_path = public as $$
  with mine as ( -- comptes rattachés à chaque joueur
    select p.club_id, p.id as player_id, p.user_id from players p where p.user_id is not null
    union
    select g.club_id, g.player_id, g.user_id from guardians g
  )
  select * from (
    select cp.club_id, cp.responded_by, cp.responded_at, 'convocation', 10
      from convocation_players cp where cp.responded_by is not null and cp.responded_at >= p_since
    union all
    select tp.club_id, tp.responded_by, tp.responded_at, 'seance', 5
      from training_players tp where tp.responded_by is not null and tp.responded_at >= p_since
    union all
    select mn.club_id, mn.user_id, tr.starts_at, 'presence', 10
      from training_attendance ta join trainings tr on tr.id = ta.training_id
      join mine mn on mn.player_id = ta.player_id
      where ta.attended and tr.starts_at >= p_since
    union all
    select f.club_id, f.author_id, f.updated_at, 'ressenti', 10
      from match_feedback f where f.author_id is not null and f.updated_at >= p_since
    union all
    select pr.club_id, pr.user_id, pr.created_at, 'prono', 5
      from predictions pr where pr.created_at >= p_since
    union all
    select v.club_id, v.voter_id, v.created_at, 'vote', 5
      from motm_votes v where v.created_at >= p_since
    union all
    select a.club_id, a.user_id, a.answered_at, 'sondage', 5
      from poll_answers a where a.answered_at >= p_since
    union all
    select c.club_id, c.author_id, c.created_at, 'objectif', 5
      from goal_checkins c where c.author_id is not null and c.created_at >= p_since
    union all
    select mn.club_id, mn.user_id, m.kickoff, 'but', 20
      from match_events e join matches m on m.id = e.match_id
      join mine mn on mn.player_id = e.player_id
      where e.kind in ('goal', 'penalty_goal') and e.side = 'club' and m.status = 'played' and m.kickoff >= p_since
    union all
    select mn.club_id, mn.user_id, m.kickoff, 'passe', 10
      from match_events e join matches m on m.id = e.match_id
      join mine mn on mn.player_id = e.assist_player_id
      where e.side = 'club' and m.status = 'played' and m.kickoff >= p_since
  ) x(club_id, user_id, at, kind, xp)
  where (p_club is null or x.club_id = p_club) and (p_user is null or x.user_id = p_user);
$$;
revoke execute on function activity_events(uuid, uuid, timestamptz) from public, anon, authenticated;

/** Semaine (lundi, heure de Paris) d'un instant. */
create function paris_week(p_at timestamptz) returns date
language sql immutable set search_path = public as $$
  select date_trunc('week', p_at at time zone 'Europe/Paris')::date;
$$;

-- Mon activité dans le club, par semaine et par type de geste (niveau, série, détail des points).
create function my_engagement(p_since timestamptz)
returns table(week date, kind text, n int, xp int)
language sql stable security definer set search_path = public as $$
  select paris_week(e.at), e.kind, count(*)::int, sum(e.xp)::int
  from activity_events(current_club_id(), auth.uid(), p_since) e
  where is_active()
  group by 1, 2
  order by 1, 2;
$$;
revoke execute on function my_engagement(timestamptz) from public, anon;
grant execute on function my_engagement(timestamptz) to authenticated;

-- ---------------------------------------------------------------------------
-- 2. Prono du buteur : un joueur de l'équipe, +2 points s'il marque
-- ---------------------------------------------------------------------------

alter table predictions add column scorer_id uuid;
alter table predictions add constraint predictions_scorer_id_fkey
  foreign key (club_id, scorer_id) references players (club_id, id) on delete set null (scorer_id);
create index on predictions (club_id, scorer_id);

create function predictions_scorer_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.scorer_id is not null and not player_in_team(new.scorer_id, match_team(new.match_id)) then
    raise exception 'Choisis un buteur dans l''équipe du match.';
  end if;
  return new;
end;
$$;
revoke execute on function predictions_scorer_guard() from public, anon, authenticated;
create trigger predictions_scorer_guard before insert or update of scorer_id on predictions
  for each row execute function predictions_scorer_guard();

create function scorer_bonus(p_match uuid, p_scorer uuid) returns int
language sql stable security definer set search_path = public as $$
  select case when p_scorer is not null and exists (
    select 1 from match_events e where e.match_id = p_match and e.player_id = p_scorer
      and e.kind in ('goal', 'penalty_goal') and e.side = 'club') then 2 else 0 end;
$$;
revoke execute on function scorer_bonus(uuid, uuid) from public, anon;
grant execute on function scorer_bonus(uuid, uuid) to authenticated;

-- Buteurs possibles d'un match ouvert : les convoqués (convocation publiée, pas absents), sinon l'effectif.
-- Noms abrégés pour un mineur (« Lucas M. »), comme partout hors encadrement.
create function scorer_candidates(p_match uuid)
returns table(player_id uuid, display_name text, shirt_number int)
language sql stable security definer set search_path = public as $$
  with m as (
    select id, team_id from matches where id = p_match and club_id = current_club_id() and is_active()
  ), conv as (
    select cp.player_id from convocations c join convocation_players cp on cp.convocation_id = c.id
    where c.match_id = p_match and c.published and cp.response <> 'absent'
  )
  select p.id,
         case when is_minor(p.birth_date) then p.first_name || ' ' || left(p.last_name, 1) || '.'
              else p.first_name || ' ' || p.last_name end,
         p.shirt_number
  from m join team_players tp on tp.team_id = m.team_id
  join players p on p.id = tp.player_id
  where not exists (select 1 from conv) or p.id in (select player_id from conv)
  order by p.shirt_number nulls last, p.first_name;
$$;
revoke execute on function scorer_candidates(uuid) from public, anon;
grant execute on function scorer_candidates(uuid) to authenticated;

-- Classement : même calcul qu'en 0043, bonus du buteur ajouté aux points.
create or replace function prediction_board(p_since timestamptz, p_limit int default 10, p_league uuid default null)
returns table(rank int, display_name text, points int, exact int, played int, is_me boolean, players int)
language sql stable security definer set search_path = public as $$
  with scores as (
    select p.user_id,
           pr.first_name || ' ' || left(pr.last_name, 1) || '.' as display_name,
           sum(prediction_points(p.score_for, p.score_against, m.score_for, m.score_against) + scorer_bonus(p.match_id, p.scorer_id))::int as points,
           (count(*) filter (where p.score_for = m.score_for and p.score_against = m.score_against))::int as exact,
           count(*)::int as played
    from predictions p
    join matches m on m.id = p.match_id and m.club_id = p.club_id
    join club_members cm on cm.club_id = p.club_id and cm.user_id = p.user_id and cm.status = 'active'
    join profiles pr on pr.id = p.user_id
    where p.club_id = current_club_id() and is_active()
      and m.kind = 'match' and m.status = 'played' and m.score_for is not null and m.score_against is not null
      and m.kickoff >= p_since
      and (p_league is null or (p_league in (select my_prediction_league_ids())
                                and exists (select 1 from prediction_league_members lm
                                            where lm.league_id = p_league and lm.user_id = p.user_id)))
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

-- Résultats d'après-match : points du score et bonus du buteur à part (le message les distingue).
drop function prediction_results(uuid, timestamptz);
create function prediction_results(p_match uuid, p_since timestamptz)
returns table(user_id uuid, points int, bonus int, rank int, players int)
language sql stable security definer set search_path = public as $$
  with mt as (
    select id, club_id, score_for, score_against from matches
    where id = p_match and kind = 'match' and status = 'played' and score_for is not null and score_against is not null
  ), season as (
    select p.user_id,
           sum(prediction_points(p.score_for, p.score_against, m.score_for, m.score_against) + scorer_bonus(p.match_id, p.scorer_id))::int as points,
           (count(*) filter (where p.score_for = m.score_for and p.score_against = m.score_against))::int as exact
    from predictions p
    join mt on mt.club_id = p.club_id
    join matches m on m.id = p.match_id and m.club_id = p.club_id
    join club_members cm on cm.club_id = p.club_id and cm.user_id = p.user_id and cm.status = 'active'
    where m.kind = 'match' and m.status = 'played' and m.score_for is not null and m.score_against is not null
      and m.kickoff >= p_since
    group by p.user_id
  ), ranked as (
    select s.user_id, (rank() over (order by s.points desc, s.exact desc))::int as rank, (count(*) over ())::int as players
    from season s
  )
  select p.user_id, prediction_points(p.score_for, p.score_against, mt.score_for, mt.score_against),
         scorer_bonus(p.match_id, p.scorer_id), r.rank, r.players
  from predictions p
  join mt on mt.id = p.match_id
  join ranked r on r.user_id = p.user_id;
$$;
revoke execute on function prediction_results(uuid, timestamptz) from public, anon, authenticated;
grant execute on function prediction_results(uuid, timestamptz) to service_role;

-- ---------------------------------------------------------------------------
-- 3. Récap du lundi (tâche planifiée, clé secrète) : une ligne par compte validé actif
-- ---------------------------------------------------------------------------
-- weeks : semaines (lundis) avec au moins un geste depuis p_since, pour la série.
-- xp_total : points depuis p_since (niveau) ; xp_week, prono_points, goals, assists : entre p_from et p_to.

create function engagement_digest(p_since timestamptz, p_from timestamptz, p_to timestamptz)
returns table(club_id uuid, user_id uuid, weeks date[], xp_total int, xp_week int, prono_points int, goals int, assists int)
language sql stable security definer set search_path = public as $$
  with ev as (select * from activity_events(null, null, p_since)),
  per_user as (
    select e.club_id, e.user_id,
           array_agg(distinct paris_week(e.at) order by paris_week(e.at)) as weeks,
           sum(e.xp)::int as xp_total,
           coalesce(sum(e.xp) filter (where e.at >= p_from and e.at < p_to), 0)::int as xp_week,
           (count(*) filter (where e.kind = 'but' and e.at >= p_from and e.at < p_to))::int as goals,
           (count(*) filter (where e.kind = 'passe' and e.at >= p_from and e.at < p_to))::int as assists
    from ev e group by e.club_id, e.user_id
  ),
  pronos as (
    select p.club_id, p.user_id,
           sum(prediction_points(p.score_for, p.score_against, m.score_for, m.score_against) + scorer_bonus(p.match_id, p.scorer_id))::int as pts
    from predictions p join matches m on m.id = p.match_id
    where m.status = 'played' and m.score_for is not null and m.kickoff >= p_from and m.kickoff < p_to
    group by p.club_id, p.user_id
  )
  select u.club_id, u.user_id, u.weeks, u.xp_total, u.xp_week, coalesce(pr.pts, 0), u.goals, u.assists
  from per_user u
  join club_members cm on cm.club_id = u.club_id and cm.user_id = u.user_id and cm.status = 'active'
  left join pronos pr on pr.club_id = u.club_id and pr.user_id = u.user_id
  where u.weeks[array_upper(u.weeks, 1)] >= paris_week(p_from) - 21; -- actif dans le dernier mois
$$;
revoke execute on function engagement_digest(timestamptz, timestamptz, timestamptz) from public, anon, authenticated;
grant execute on function engagement_digest(timestamptz, timestamptz, timestamptz) to service_role;

-- Récap envoyé une fois par compte et par semaine (la tâche planifiée peut tourner deux fois).
create table weekly_recaps (
  club_id  uuid not null default current_club_id() references clubs (id) on delete cascade,
  user_id  uuid not null references profiles (id) on delete cascade,
  week     date not null,
  sent_at  timestamptz not null default now(),
  primary key (club_id, user_id, week)
);
create index on weekly_recaps (user_id);
alter table weekly_recaps enable row level security;
create policy club_scope on weekly_recaps as restrictive for all
  using (club_id = (select current_club_id()))
  with check (club_id = (select current_club_id()));
-- Aucune autre règle : seule la tâche planifiée (clé secrète) lit et écrit cette table.
