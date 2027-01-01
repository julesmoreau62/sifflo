-- Pronostics, suite :
-- 1. Mini-ligues entre membres d'un club (prediction_leagues, prediction_league_members), rejointes par code.
--    prediction_board prend une ligue en option.
-- 2. prediction_results : points et rang de chaque pronostiqueur d'un match joué (notification d'après-match).
-- 3. Ménage : prediction_leaderboard (0033), remplacée par prediction_board (0042), n'est plus utilisée.

-- 1. Mini-ligues -------------------------------------------------------------------------------
create table prediction_leagues (
  club_id    uuid not null default current_club_id() references clubs (id) on delete cascade,
  id         uuid not null default gen_random_uuid() primary key,
  name       text not null check (length(trim(name)) between 1 and 40),
  code       text not null check (code ~ '^[A-Z0-9]{6}$'),
  owner_id   uuid not null references profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (club_id, id),
  unique (club_id, code)
);
create index on prediction_leagues (owner_id);

create table prediction_league_members (
  club_id   uuid not null default current_club_id() references clubs (id) on delete cascade,
  league_id uuid not null,
  user_id   uuid not null references profiles (id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (league_id, user_id),
  constraint prediction_league_members_league_fkey foreign key (club_id, league_id)
    references prediction_leagues (club_id, id) on delete cascade
);
create index on prediction_league_members (user_id);

-- Mes ligues dans le club de la requête (fonction interne des règles d'accès, évite la récursion).
create function my_prediction_league_ids() returns setof uuid
language sql stable security definer set search_path = public as $$
  select league_id from prediction_league_members where club_id = current_club_id() and user_id = auth.uid();
$$;
revoke execute on function my_prediction_league_ids() from public, anon;
grant execute on function my_prediction_league_ids() to authenticated;

alter table prediction_leagues enable row level security;
create policy club_scope on prediction_leagues as restrictive for all
  using (club_id = (select current_club_id())) with check (club_id = (select current_club_id()));
-- Lecture : les ligues dont je fais partie. Créer et rejoindre passent par les fonctions ci-dessous.
create policy prediction_leagues_select on prediction_leagues for select
  using (id in (select my_prediction_league_ids()));
create policy prediction_leagues_update on prediction_leagues for update
  using (owner_id = auth.uid() and is_active()) with check (owner_id = auth.uid());
create policy prediction_leagues_delete on prediction_leagues for delete using (owner_id = auth.uid());

alter table prediction_league_members enable row level security;
create policy club_scope on prediction_league_members as restrictive for all
  using (club_id = (select current_club_id())) with check (club_id = (select current_club_id()));
-- Chacun ne voit que sa propre adhésion (les autres membres sortent en noms abrégés par prediction_board).
create policy prediction_league_members_select on prediction_league_members for select using (user_id = auth.uid());
-- Quitter une ligue ; le créateur ne la quitte pas (il la supprime).
create policy prediction_league_members_delete on prediction_league_members for delete
  using (user_id = auth.uid()
         and not exists (select 1 from prediction_leagues l where l.id = league_id and l.owner_id = auth.uid()));

-- Crée une ligue (5 au plus par compte et par club) et y inscrit son créateur. Renvoie son identifiant.
create function create_prediction_league(p_name text) returns uuid
language plpgsql volatile security definer set search_path = public as $$
declare v_id uuid; v_code text;
begin
  if not is_active() then raise exception 'Réservé aux membres validés du club.' using errcode = '42501'; end if;
  if coalesce(trim(p_name), '') = '' then raise exception 'Donne un nom à ta ligue.'; end if;
  if (select count(*) from prediction_leagues where club_id = current_club_id() and owner_id = auth.uid()) >= 5 then
    raise exception 'Tu as déjà créé 5 ligues.';
  end if;
  loop
    v_code := upper(substr(md5(random()::text || clock_timestamp()::text), 1, 6));
    exit when length(v_code) = 6 and not exists (select 1 from prediction_leagues where club_id = current_club_id() and code = v_code);
  end loop;
  insert into prediction_leagues (name, code, owner_id) values (left(trim(p_name), 40), v_code, auth.uid()) returning id into v_id;
  insert into prediction_league_members (league_id, user_id) values (v_id, auth.uid());
  return v_id;
end $$;
revoke execute on function create_prediction_league(text) from public, anon;
grant execute on function create_prediction_league(text) to authenticated;

-- Rejoint une ligue du club par son code (100 membres au plus, 10 ligues au plus par compte).
create function join_prediction_league(p_code text) returns uuid
language plpgsql volatile security definer set search_path = public as $$
declare v_id uuid;
begin
  if not is_active() then raise exception 'Réservé aux membres validés du club.' using errcode = '42501'; end if;
  select id into v_id from prediction_leagues where club_id = current_club_id() and code = upper(trim(p_code));
  if v_id is null then raise exception 'Aucune ligue avec ce code dans le club.'; end if;
  if exists (select 1 from prediction_league_members where league_id = v_id and user_id = auth.uid()) then return v_id; end if;
  if (select count(*) from prediction_league_members where league_id = v_id) >= 100 then raise exception 'Cette ligue est complète (100 membres).'; end if;
  if (select count(*) from prediction_league_members where club_id = current_club_id() and user_id = auth.uid()) >= 10 then
    raise exception 'Tu fais déjà partie de 10 ligues.';
  end if;
  insert into prediction_league_members (league_id, user_id) values (v_id, auth.uid());
  return v_id;
end $$;
revoke execute on function join_prediction_league(text) from public, anon;
grant execute on function join_prediction_league(text) to authenticated;

-- Mes ligues, avec leur nombre de membres.
create function my_prediction_leagues()
returns table(id uuid, name text, code text, is_owner boolean, members int)
language sql stable security definer set search_path = public as $$
  select l.id, l.name, l.code, l.owner_id = auth.uid(),
         (select count(*)::int from prediction_league_members m where m.league_id = l.id)
  from prediction_leagues l
  where l.club_id = current_club_id() and l.id in (select my_prediction_league_ids())
  order by l.created_at;
$$;
revoke execute on function my_prediction_leagues() from public, anon;
grant execute on function my_prediction_leagues() to authenticated;

-- Classement : même calcul qu'en 0042, limité aux membres d'une ligue dont je fais partie si p_league est donné.
drop function prediction_board(timestamptz, int);
create function prediction_board(p_since timestamptz, p_limit int default 10, p_league uuid default null)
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
revoke execute on function prediction_board(timestamptz, int, uuid) from public, anon;
grant execute on function prediction_board(timestamptz, int, uuid) to authenticated;

-- 2. Résultats d'après-match --------------------------------------------------------------------
-- Pour chaque pronostiqueur (membre validé) d'un match joué : ses points sur ce match, son rang
-- et le nombre de classés de la saison (depuis p_since). Réservé à l'appli (clé secrète).
create function prediction_results(p_match uuid, p_since timestamptz)
returns table(user_id uuid, points int, rank int, players int)
language sql stable security definer set search_path = public as $$
  with mt as (
    select id, club_id, score_for, score_against from matches
    where id = p_match and kind = 'match' and status = 'played' and score_for is not null and score_against is not null
  ), season as (
    select p.user_id, sum(prediction_points(p.score_for, p.score_against, m.score_for, m.score_against))::int as points,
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
  select p.user_id, prediction_points(p.score_for, p.score_against, mt.score_for, mt.score_against), r.rank, r.players
  from predictions p
  join mt on mt.id = p.match_id
  join ranked r on r.user_id = p.user_id;
$$;
revoke execute on function prediction_results(uuid, timestamptz) from public, anon, authenticated;
grant execute on function prediction_results(uuid, timestamptz) to service_role;

-- 3. Ménage -------------------------------------------------------------------------------------
drop function prediction_leaderboard(timestamptz);
