-- Cloisonnement par club. Une installation de Sifflo ne sert qu'un club, mais les règles d'accès reposent
-- sur ce cloisonnement, hérité d'une version à plusieurs clubs.
--
-- Principe, en trois couches indépendantes :
--   1. Chaque table porte club_id, rempli d'office d'après le club de la requête (en-tête x-club-id,
--      posé côté serveur).
--   2. Une règle RESTRICTIVE par table : elle s'ajoute aux règles existantes, qui restent valables
--      « à l'intérieur » du club. L'en-tête n'accorde aucun droit : il choisit seulement le club
--      dans lequel les droits du compte sont évalués.
--   3. Des clés étrangères composites (club_id, x) : la base refuse tout lien entre deux clubs.
--
-- Les droits (statut, dirigeant) passent de profiles à club_members : un compte est unique,
-- mais il est validé club par club. Le « premier compte = dirigeant » disparaît : le premier
-- dirigeant d'un club est désigné à la création du club (scripts/creer-club.mjs).
--
-- Les fonctions security definer contournent la RLS : celles qui lisent ou écrivent des données
-- de club sont réécrites ci-dessous avec un filtre explicite.

-- ---------------------------------------------------------------------------
-- Clubs et appartenance
-- ---------------------------------------------------------------------------

create table clubs (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique
    check (slug ~ '^[a-z0-9][a-z0-9-]{1,40}$' and slug not in ('www', 'app', 'api', 'admin', 'static')),
  domain text unique, -- plus utilisé
  name text not null,
  short_name text not null,
  motto text not null default '',
  season text not null,
  home_team_short_name text,
  crest_url text not null,
  icon_url text, -- icône carrée 512 × 512 de l'appli installée
  primary_color text not null default '#0f1f3d',
  accent_color text not null default '#d4a531',
  stadium_name text not null default '',
  stadium_address text not null default '',
  stadium_access text not null default '',
  fff_club_number integer,
  fff_club_url text,
  legal jsonb not null default '{}',
  partner_logo_frames jsonb not null default '{}',
  active boolean not null default true,
  created_at timestamptz not null default now()
);
alter table clubs enable row level security;
-- Fiche publique : il faut la lire avant toute connexion pour afficher le club. Écriture : clé secrète seulement.
create policy clubs_select on clubs for select using (true);

create table club_members (
  club_id uuid not null references clubs(id) on delete cascade,
  user_id uuid not null references profiles(id) on delete cascade,
  status member_status not null default 'pending',
  is_admin boolean not null default false,
  request_note text,
  created_at timestamptz not null default now(),
  primary key (club_id, user_id)
);
create index club_members_user_idx on club_members (user_id);
alter table club_members enable row level security;

-- Club de la requête. Une valeur absente ou mal formée donne null : aucune ligne visible.
create function current_club_id() returns uuid
language plpgsql stable set search_path = public as $$
declare v text;
begin
  v := nullif(current_setting('request.headers', true), '')::json ->> 'x-club-id';
  if v ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    return v::uuid;
  end if;
  return null;
end $$;

-- ---------------------------------------------------------------------------
-- Reprise de l'existant et club_id partout
-- ---------------------------------------------------------------------------

do $$
declare
  v_club uuid;
  t text;
  r record;
  v_col text;
  v_ref text;
  v_action text;
begin
  -- Base déjà en service : tout son contenu devient le premier club. Base neuve : aucun club.
  if exists (select 1 from profiles) or exists (select 1 from teams) then
    insert into clubs (slug, name, short_name, motto, season, home_team_short_name, crest_url, icon_url,
                       primary_color, accent_color, stadium_name, stadium_address, stadium_access,
                       fff_club_number, fff_club_url, legal, partner_logo_frames)
    values ('mon-club', 'Mon club', 'MC', '', '2026-2027', 'S1',
            '/icons/sifflo-ecusson.png', null, '#0f1f3d', '#d4a531',
            '', '', '',
            null, null, '{}', '{}')
    returning id into v_club;

    insert into club_members (club_id, user_id, status, is_admin, request_note, created_at)
    select v_club, id, status, is_admin, request_note, created_at from profiles;
  end if;

  -- Valeur par défaut constante puis bascule : aucun UPDATE, donc aucun déclencheur ne s'exécute.
  for t in
    select tablename from pg_tables
    where schemaname = 'public' and tablename not in ('clubs', 'club_members', 'profiles')
  loop
    execute format('alter table %I add column club_id uuid references clubs(id) on delete cascade default %L', t, v_club);
    execute format('alter table %I alter column club_id set not null', t);
    execute format('alter table %I alter column club_id set default current_club_id()', t);
    execute format('create index %I on %I (club_id)', t || '_club_idx', t);
    execute format(
      'create policy club_scope on %I as restrictive for all
         using (club_id = (select current_club_id()))
         with check (club_id = (select current_club_id()))', t);
  end loop;

  -- Clés étrangères entre tables d'un même club : composites
  for r in
    select c.oid, c.conname, c.conrelid::regclass::text as child, c.confrelid::regclass::text as parent,
           c.conkey[1] as col, c.confkey[1] as refcol, c.confdeltype, c.conrelid, c.confrelid
    from pg_constraint c
    where c.contype = 'f' and c.connamespace = 'public'::regnamespace
      and array_length(c.conkey, 1) = 1
      and c.conrelid::regclass::text not in ('clubs', 'club_members', 'profiles')
      and c.confrelid::regclass::text not in ('clubs', 'club_members', 'profiles')
  loop
    select attname into v_col from pg_attribute where attrelid = r.conrelid and attnum = r.col;
    select attname into v_ref from pg_attribute where attrelid = r.confrelid and attnum = r.refcol;

    if not exists (select 1 from pg_constraint
                   where conrelid = r.confrelid and conname = r.parent || '_club_ref_key') then
      execute format('alter table %I add constraint %I unique (club_id, %I)', r.parent, r.parent || '_club_ref_key', v_ref);
    end if;

    v_action := case r.confdeltype
      when 'c' then 'on delete cascade'
      when 'n' then format('on delete set null (%I)', v_col)
      else '' end;

    execute format('alter table %I drop constraint %I', r.child, r.conname);
    execute format('alter table %I add constraint %I foreign key (club_id, %I) references %I (club_id, %I) %s',
                   r.child, r.conname, v_col, r.parent, v_ref, v_action);
  end loop;
end $$;

-- Unicités qui deviennent propres à chaque club. Deux clubs clients peuvent se rencontrer :
-- le même match FFF existe alors une fois dans chaque club.
alter table teams drop constraint teams_fff_code_key;
alter table teams add constraint teams_fff_code_key unique (club_id, fff_code);
alter table matches drop constraint matches_fff_id_key;
alter table matches add constraint matches_fff_id_key unique (club_id, fff_id);
alter table field_closures drop constraint field_closures_day_key;
alter table field_closures add constraint field_closures_day_key unique (club_id, day);
drop index partners_one_sponsor;
create unique index partners_one_sponsor on partners (club_id) where sponsor_of_week;

-- ---------------------------------------------------------------------------
-- Droits : évalués dans le club de la requête
-- ---------------------------------------------------------------------------

create or replace function is_active() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from club_members
                 where club_id = current_club_id() and user_id = auth.uid() and status = 'active');
$$;

create or replace function is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from club_members
                 where club_id = current_club_id() and user_id = auth.uid() and status = 'active' and is_admin);
$$;

create or replace function is_active_member(p_user uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from club_members
                 where club_id = current_club_id() and user_id = p_user and status = 'active');
$$;

-- Le compte appartient-il au club de la requête, quel que soit son statut ?
create function is_current_member(p_user uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from club_members where club_id = current_club_id() and user_id = p_user);
$$;

-- Variantes à club explicite : pour le stockage, où le club vient du chemin du fichier.
create function is_club_active(p_club uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from club_members
                 where club_id = p_club and user_id = auth.uid() and status = 'active');
$$;

create function is_club_admin(p_club uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from club_members
                 where club_id = p_club and user_id = auth.uid() and status = 'active' and is_admin);
$$;

create or replace function is_any_staff() returns boolean
language sql stable security definer set search_path = public as $$
  select is_admin() or (is_active() and exists (
    select 1 from team_staff where club_id = current_club_id() and user_id = auth.uid()));
$$;

create or replace function is_staff(p_team uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from teams where id = p_team and club_id = current_club_id())
     and (is_admin() or (is_active() and exists (
       select 1 from team_staff where team_id = p_team and user_id = auth.uid())));
$$;

create or replace function is_staff_of_player(p_player uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from players where id = p_player and club_id = current_club_id())
     and (is_admin() or exists (
       select 1 from team_players tp where tp.player_id = p_player and is_staff(tp.team_id)));
$$;

create or replace function is_parent_in_team(p_team uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select is_active() and exists (
    select 1 from team_players tp join guardians g on g.player_id = tp.player_id
    where tp.team_id = p_team and tp.club_id = current_club_id() and g.user_id = auth.uid());
$$;

create or replace function is_player_in_team(p_team uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select is_active() and exists (
    select 1 from team_players tp join players p on p.id = tp.player_id
    where tp.team_id = p_team and tp.club_id = current_club_id() and p.user_id = auth.uid());
$$;

create or replace function my_player_ids() returns setof uuid
language sql stable security definer set search_path = public as $$
  select id from players where user_id = auth.uid() and club_id = current_club_id() and is_active()
  union
  select player_id from guardians where user_id = auth.uid() and club_id = current_club_id() and is_active();
$$;

-- Évalué sur le club du joueur : sert aussi aux règles du stockage, sans en-tête de club.
create or replace function can_edit_player_card(p_player uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from players p
    where p.id = p_player and is_club_active(p.club_id)
      and (is_club_admin(p.club_id)
           or exists (select 1 from team_players tp join team_staff ts on ts.team_id = tp.team_id
                      where tp.player_id = p.id and ts.user_id = auth.uid())
           or (p.user_id = auth.uid() and not is_minor(p.birth_date))));
$$;

create or replace function can_manage_message(p_message uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from messages m
                 where m.id = p_message and m.club_id = current_club_id()
                   and (is_admin() or (m.team_id is not null and is_staff(m.team_id))));
$$;

create or replace function can_manage_poll(p_poll uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from polls p
                 where p.id = p_poll and p.club_id = current_club_id() and poll_manager(p.team_id));
$$;

create or replace function can_see_poll(p_poll uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from polls p
                 where p.id = p_poll and p.club_id = current_club_id() and poll_visible(p.team_id, p.audience));
$$;

-- ---------------------------------------------------------------------------
-- Comptes
-- ---------------------------------------------------------------------------

drop policy profiles_select on profiles;
create policy profiles_select on profiles for select
  using (id = auth.uid() or (is_admin() and is_current_member(id)));
drop policy profiles_update on profiles;
create policy profiles_update on profiles for update
  using (id = auth.uid() or (is_admin() and is_current_member(id)));

create policy club_members_select on club_members for select
  using (club_id = (select current_club_id()) and (user_id = auth.uid() or is_admin()));

create or replace function handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_club uuid;
begin
  insert into profiles (id, first_name, last_name, phone)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'first_name', ''),
    coalesce(new.raw_user_meta_data ->> 'last_name', ''),
    new.raw_user_meta_data ->> 'phone'
  );
  -- Métadonnées choisies à l'inscription : au pire, une demande en attente dans un club qui existe.
  if new.raw_user_meta_data ->> 'club_id' ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    select id into v_club from clubs where id = (new.raw_user_meta_data ->> 'club_id')::uuid and active;
    if v_club is not null then
      insert into club_members (club_id, user_id, request_note)
      values (v_club, new.id, new.raw_user_meta_data ->> 'request_note');
    end if;
  end if;
  return new;
end $$;

-- Un compte existant demande à rejoindre le club de la requête.
create function join_club(p_note text default null) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Connexion requise'; end if;
  if not exists (select 1 from clubs where id = current_club_id() and active) then
    raise exception 'Club introuvable';
  end if;
  insert into club_members (club_id, user_id, request_note)
  values (current_club_id(), auth.uid(), nullif(left(trim(p_note), 500), ''))
  on conflict (club_id, user_id) do nothing;
end $$;
revoke execute on function join_club(text) from public, anon;
grant execute on function join_club(text) to authenticated;

create or replace function admin_set_member(p_user uuid, p_status member_status, p_is_admin boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'Réservé aux dirigeants'; end if;
  if p_user = auth.uid() and (p_status <> 'active' or not p_is_admin) then
    raise exception 'Vous ne pouvez pas retirer vos propres droits';
  end if;
  update club_members set status = p_status, is_admin = p_is_admin
   where club_id = current_club_id() and user_id = p_user;
  if not found then raise exception 'Ce compte n''est pas membre du club'; end if;
end $$;

create or replace function assignable_members() returns table(id uuid, display_name text)
language sql stable security definer set search_path = public as $$
  select pr.id, trim(pr.first_name || ' ' || left(pr.last_name, 1) || '.')
  from club_members cm join profiles pr on pr.id = cm.user_id
  where cm.club_id = current_club_id() and cm.status = 'active' and is_any_staff()
  order by pr.first_name, pr.last_name;
$$;

create or replace function display_names(p_ids uuid[]) returns table(id uuid, display_name text)
language sql stable security definer set search_path = public as $$
  select pr.id, trim(pr.first_name || ' ' || left(pr.last_name, 1) || '.')
  from club_members cm join profiles pr on pr.id = cm.user_id
  where cm.club_id = current_club_id() and pr.id = any (p_ids) and is_active();
$$;

create or replace function team_staff_names(p_team uuid) returns table(user_id uuid, display_name text)
language sql stable security definer set search_path = public as $$
  select pr.id, trim(pr.first_name || ' ' || left(pr.last_name, 1) || '.')
  from team_staff ts join profiles pr on pr.id = ts.user_id
  where ts.team_id = p_team and ts.club_id = current_club_id() and is_active();
$$;

-- ---------------------------------------------------------------------------
-- Destinataires des notifications (clé secrète seulement) : le club vient de l'équipe
-- ---------------------------------------------------------------------------

create or replace function team_audience(p_team uuid, p_audience msg_audience, p_followers boolean)
returns table(user_id uuid)
language sql stable security definer set search_path = public as $$
  select x.u from (
    select ts.user_id as u from team_staff ts where ts.team_id = p_team
    union
    select p.user_id from team_players tp join players p on p.id = tp.player_id
     where tp.team_id = p_team and p.user_id is not null and p_audience in ('all', 'players')
    union
    select g.user_id from team_players tp join guardians g on g.player_id = tp.player_id
     where tp.team_id = p_team and p_audience in ('all', 'parents')
    union
    select f.user_id from team_follows f where f.team_id = p_team and p_followers
  ) x
  join club_members cm on cm.user_id = x.u and cm.status = 'active'
   and cm.club_id = (select club_id from teams where id = p_team);
$$;

create or replace function convocation_audience(p_conv uuid) returns table(user_id uuid)
language sql stable security definer set search_path = public as $$
  select x.u from (
    select p.user_id as u from convocation_players cp join players p on p.id = cp.player_id
     where cp.convocation_id = p_conv and p.user_id is not null
    union
    select g.user_id from convocation_players cp join guardians g on g.player_id = cp.player_id
     where cp.convocation_id = p_conv
  ) x
  join club_members cm on cm.user_id = x.u and cm.status = 'active'
   and cm.club_id = (select club_id from convocations where id = p_conv);
$$;

drop function audience_users(uuid, msg_audience);
create function audience_users(p_club uuid, p_team uuid, p_audience msg_audience)
returns table(user_id uuid)
language sql stable security definer set search_path = public as $$
  select a.user_id from team_audience(p_team, p_audience, false) a where p_team is not null
  union
  select cm.user_id from club_members cm
   where p_team is null and cm.club_id = p_club and cm.status = 'active';
$$;
revoke execute on function audience_users(uuid, uuid, msg_audience) from public, anon, authenticated;

-- club_id en sortie : la tâche planifiée envoie les rappels club par club.
drop function convocation_reminders(timestamptz, timestamptz);
create function convocation_reminders(p_from timestamptz, p_to timestamptz)
returns table(club_id uuid, user_id uuid, match_id uuid, player_name text)
language sql security definer set search_path = public as $$
  with due as (
    update convocation_players cp
       set reminded_at = now()
      from convocations c
      join matches m on m.id = c.match_id
     where cp.convocation_id = c.id
       and c.published
       and cp.response = 'pending'
       and cp.reminded_at is null
       and m.status = 'scheduled'
       and m.kickoff >= greatest(p_from, now())
       and m.kickoff < p_to
       and greatest(c.published_at, cp.added_at) <= now() - interval '6 hours'
    returning cp.club_id, cp.player_id, c.match_id
  )
  select distinct d.club_id, x.u, d.match_id, trim(p.first_name || ' ' || left(p.last_name, 1) || '.')
    from due d
    join players p on p.id = d.player_id
    join lateral (
      select p.user_id as u where p.user_id is not null
      union
      select g.user_id from guardians g where g.player_id = d.player_id
    ) x on true
    join club_members cm on cm.user_id = x.u and cm.club_id = d.club_id and cm.status = 'active';
$$;
revoke execute on function convocation_reminders(timestamptz, timestamptz) from public, anon, authenticated;
grant execute on function convocation_reminders(timestamptz, timestamptz) to service_role;

-- ---------------------------------------------------------------------------
-- Lectures publiques ou par identifiant : limitées au club de la requête
-- ---------------------------------------------------------------------------

create or replace function match_timeline(p_match uuid)
returns table(id uuid, kind event_kind, side event_side, minute integer, player_name text, created_at timestamptz)
language sql stable security definer set search_path = public as $$
  select e.id, e.kind, e.side, e.minute,
         case when p.id is null then null else p.first_name || ' ' || left(p.last_name, 1) || '.' end,
         e.created_at
  from match_events e left join players p on p.id = e.player_id
  where e.match_id = p_match and e.club_id = current_club_id()
  order by e.minute nulls last, e.created_at;
$$;

create or replace function goal_reaction_counts(p_match uuid)
returns table(event_id uuid, reaction text, total bigint, mine boolean)
language sql stable security definer set search_path = public as $$
  select r.event_id, r.reaction, count(*), coalesce(bool_or(r.user_id = auth.uid()), false)
  from goal_reactions r join match_events e on e.id = r.event_id
  where e.match_id = p_match and e.club_id = current_club_id()
  group by r.event_id, r.reaction;
$$;

create or replace function motm_candidates(p_match uuid) returns table(player_id uuid, player_name text)
language sql stable security definer set search_path = public as $$
  with conv as (
    select cp.player_id from convocations c join convocation_players cp on cp.convocation_id = c.id
    where c.match_id = p_match and cp.response = 'present'
  ), pool as (
    select player_id from conv
    union all
    select tp.player_id from team_players tp join matches m on m.team_id = tp.team_id
    where m.id = p_match and not exists (select 1 from conv)
  )
  select p.id, p.first_name || ' ' || left(p.last_name, 1) || '.'
  from pool join players p on p.id = pool.player_id
  where is_active() and p.club_id = current_club_id()
  order by p.first_name;
$$;

create or replace function motm_results(p_match uuid) returns table(player_id uuid, player_name text, votes bigint)
language sql stable security definer set search_path = public as $$
  select p.id, p.first_name || ' ' || left(p.last_name, 1) || '.', count(*)
  from motm_votes v join players p on p.id = v.player_id
  where v.match_id = p_match and v.club_id = current_club_id()
  group by p.id, p.first_name, p.last_name
  order by count(*) desc, p.first_name;
$$;

create or replace function team_scorers(p_team uuid) returns table(player_name text, goals bigint)
language sql stable security definer set search_path = public as $$
  select p.first_name || ' ' || left(p.last_name, 1) || '.', count(*)
  from match_events e join matches m on m.id = e.match_id join players p on p.id = e.player_id
  where m.team_id = p_team and m.club_id = current_club_id()
    and e.side = 'club' and e.kind in ('goal', 'penalty_goal')
  group by p.id, p.first_name, p.last_name
  order by count(*) desc, p.first_name
  limit 10;
$$;

create or replace function team_public_players(p_team uuid)
returns table(player_id uuid, first_name text, last_name text, shirt_number integer, player_position text, photo_path text)
language sql stable security definer set search_path = public as $$
  select p.id, p.first_name, p.last_name, p.shirt_number, p.position,
         case when p.image_consent then p.photo_path end
  from team_players tp join players p on p.id = tp.player_id
  where tp.team_id = p_team and tp.club_id = current_club_id()
    and p.card_public and not is_minor(p.birth_date)
  order by p.shirt_number nulls last, p.first_name;
$$;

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

create or replace function event_places_taken(p_event uuid) returns integer
language sql stable security definer set search_path = public as $$
  select coalesce(sum(participants), 0)::int from event_registrations
  where event_id = p_event and club_id = current_club_id();
$$;

create or replace function field_closures_from(p_day date) returns table(day date, reason text)
language sql stable security definer set search_path = public as $$
  select c.day, c.reason from field_closures c
  where c.club_id = current_club_id() and c.day >= p_day order by c.day limit 7;
$$;

create or replace function message_read_counts(p_ids uuid[])
returns table(message_id uuid, recipients bigint, readers bigint)
language sql stable security definer set search_path = public as $$
  select m.id, count(a.user_id), count(r.user_id)
  from messages m
  cross join lateral audience_users(m.club_id, m.team_id, m.audience) a
  left join message_reads r on r.message_id = m.id and r.user_id = a.user_id
  where m.id = any (p_ids) and can_manage_message(m.id)
    and a.user_id is distinct from m.author_id
  group by m.id;
$$;

create or replace function message_read_status(p_message uuid)
returns table(user_id uuid, display_name text, read_at timestamptz)
language sql stable security definer set search_path = public as $$
  select a.user_id, trim(pr.first_name || ' ' || left(pr.last_name, 1) || '.'), r.read_at
  from messages m
  cross join lateral audience_users(m.club_id, m.team_id, m.audience) a
  join profiles pr on pr.id = a.user_id
  left join message_reads r on r.message_id = m.id and r.user_id = a.user_id
  where m.id = p_message and can_manage_message(p_message)
    and a.user_id is distinct from m.author_id
  order by r.read_at is not null, pr.first_name, pr.last_name;
$$;

create or replace function poll_responses(p_poll uuid)
returns table(user_id uuid, display_name text, choices text, comment text, answered_at timestamptz)
language sql stable security definer set search_path = public as $$
  select a.user_id, trim(pr.first_name || ' ' || left(pr.last_name, 1) || '.'),
         (select string_agg(o.label, ', ' order by o.position)
            from poll_votes v join poll_options o on o.id = v.option_id
           where v.poll_id = p.id and v.user_id = a.user_id),
         ans.comment, ans.answered_at
  from polls p
  cross join lateral audience_users(p.club_id, p.team_id, p.audience) a
  join profiles pr on pr.id = a.user_id
  left join poll_answers ans on ans.poll_id = p.id and ans.user_id = a.user_id
  where p.id = p_poll and can_manage_poll(p_poll)
  order by ans.answered_at is not null, pr.first_name, pr.last_name;
$$;

-- ---------------------------------------------------------------------------
-- Écritures en security definer : club vérifié, club_id explicite
-- ---------------------------------------------------------------------------

create or replace function players_image_consent_log() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.image_consent_at is not null
     and (tg_op = 'INSERT' or new.image_consent_at is distinct from old.image_consent_at) then
    insert into image_consent_log (club_id, player_id, consent, decided_by, decided_at)
    values (new.club_id, new.id, new.image_consent, new.image_consent_by, new.image_consent_at);
  end if;
  return null;
end $$;

create or replace function generate_trainings(p_weeks integer default 3) returns void
language sql security definer set search_path = public as $$
  insert into trainings (club_id, team_id, slot_id, starts_at, ends_at, place)
  select s.club_id, s.team_id, s.id,
         (d::date + s.start_time) at time zone 'Europe/Paris',
         (d::date + s.end_time)   at time zone 'Europe/Paris',
         s.place
  from training_slots s
  cross join generate_series(current_date, current_date + (p_weeks * 7), interval '1 day') d
  where extract(isodow from d) = s.weekday
  on conflict (team_id, starts_at) do nothing;
$$;

create or replace function licence_reminders(p_team uuid, p_season text)
returns table(player_id uuid, licence_ok boolean, fee_paid boolean, health health_doc)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
begin
  if not is_staff(p_team) then
    raise exception 'Réservé à l''encadrement de l''équipe';
  end if;

  insert into player_licences (club_id, player_id, season, updated_by)
  select tp.club_id, tp.player_id, p_season, auth.uid() from team_players tp where tp.team_id = p_team
  on conflict do nothing;

  return query
  update player_licences l set reminded_at = now()
  from team_players tp
  where tp.team_id = p_team and l.player_id = tp.player_id and l.season = p_season
    and not (l.licence_ok and l.fee_paid and l.health <> 'missing')
    and (l.reminded_at is null or l.reminded_at < now() - interval '20 hours')
  returning l.player_id, l.licence_ok, l.fee_paid, l.health;
end;
$$;

create or replace function carpool_join(p_offer uuid, p_player uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_offer carpool_offers;
  v_team uuid;
begin
  if not is_active() then raise exception 'Compte non validé'; end if;
  select * into v_offer from carpool_offers where id = p_offer and club_id = current_club_id() for update;
  if v_offer.id is null then raise exception 'Proposition introuvable'; end if;
  v_team := match_team(v_offer.match_id);
  if not carpool_open(v_offer.match_id) then raise exception 'Le covoiturage de ce match est clos'; end if;
  if not player_in_team(p_player, v_team) then raise exception 'Ce joueur n''est pas dans l''équipe'; end if;

  if not (p_player in (select my_player_ids()) or is_staff(v_team)) then
    -- Le conducteur ne prend qu'un joueur dont le parent a demandé une place
    if v_offer.driver_id <> auth.uid()
       or not exists (select 1 from carpool_requests where match_id = v_offer.match_id and player_id = p_player) then
      raise exception 'Seul le parent peut installer son enfant dans une voiture';
    end if;
  end if;

  if exists (select 1 from carpool_passengers where match_id = v_offer.match_id and player_id = p_player) then
    raise exception 'Ce joueur a déjà une place pour ce match';
  end if;
  if (select count(*) from carpool_passengers where offer_id = p_offer) >= v_offer.seats then
    raise exception 'Cette voiture est complète';
  end if;

  insert into carpool_passengers (club_id, offer_id, match_id, player_id, added_by)
  values (v_offer.club_id, p_offer, v_offer.match_id, p_player, auth.uid());
  delete from carpool_requests where match_id = v_offer.match_id and player_id = p_player;
end $$;

create or replace function close_fields(p_day date, p_reason text, p_match_status match_status, p_matches uuid[], p_trainings uuid[])
returns table(kind text, item_id uuid, team_id uuid)
language plpgsql security definer set search_path = public as $$
declare
  v_club uuid := current_club_id();
  v_reason text := nullif(trim(p_reason), '');
  v_m uuid[];
  v_t uuid[];
begin
  if not is_admin() then raise exception 'Réservé aux dirigeants'; end if;
  if v_reason is null or length(v_reason) > 120 then raise exception 'Motif obligatoire (120 caractères au plus)'; end if;
  if p_match_status not in ('postponed', 'cancelled') then raise exception 'Statut de match invalide'; end if;
  if p_day < (now() at time zone 'Europe/Paris')::date then raise exception 'Cette journée est passée'; end if;
  if exists (select 1 from field_closures c where c.club_id = v_club and c.day = p_day) then
    raise exception 'Les terrains sont déjà fermés ce jour-là';
  end if;

  -- Seulement les matchs à domicile encore prévus ce jour-là, et les séances non annulées
  with u as (
    update matches m set status = p_match_status, score_for = null, score_against = null
     where m.club_id = v_club and m.id = any (coalesce(p_matches, '{}')) and m.is_home and m.status = 'scheduled'
       and (m.kickoff at time zone 'Europe/Paris')::date = p_day
    returning m.id)
  select coalesce(array_agg(u.id), '{}') into v_m from u;

  with u as (
    update trainings t set cancelled = true, cancel_reason = v_reason
     where t.club_id = v_club and t.id = any (coalesce(p_trainings, '{}')) and not t.cancelled
       and (t.starts_at at time zone 'Europe/Paris')::date = p_day
    returning t.id)
  select coalesce(array_agg(u.id), '{}') into v_t from u;

  if cardinality(v_m) + cardinality(v_t) = 0 then
    raise exception 'Aucun match ni entraînement à annuler ce jour-là';
  end if;

  insert into field_closures (club_id, day, reason, match_status, match_ids, training_ids, created_by)
  values (v_club, p_day, v_reason, p_match_status, v_m, v_t, auth.uid());

  return query
    select 'match', m.id, m.team_id from matches m where m.id = any (v_m)
    union all
    select 'training', t.id, t.team_id from trainings t where t.id = any (v_t);
end $$;

create or replace function reopen_fields(p_day date)
returns table(kind text, item_id uuid, team_id uuid)
language plpgsql security definer set search_path = public as $$
declare
  v_club uuid := current_club_id();
  v_c field_closures;
  v_m uuid[];
  v_t uuid[];
begin
  if not is_admin() then raise exception 'Réservé aux dirigeants'; end if;
  select * into v_c from field_closures c where c.club_id = v_club and c.day = p_day;
  if not found then raise exception 'Aucune fermeture ce jour-là'; end if;

  -- Un match déjà joué, rétabli ou modifié entre-temps n'est pas touché
  with u as (
    update matches m set status = 'scheduled'
     where m.club_id = v_club and m.id = any (v_c.match_ids) and m.status = v_c.match_status
       and (m.kickoff at time zone 'Europe/Paris')::date = p_day
       and m.kickoff > now()
    returning m.id)
  select coalesce(array_agg(u.id), '{}') into v_m from u;

  with u as (
    update trainings t set cancelled = false, cancel_reason = null
     where t.club_id = v_club and t.id = any (v_c.training_ids) and t.cancelled
       and t.cancel_reason is not distinct from v_c.reason
       and t.starts_at > now()
    returning t.id)
  select coalesce(array_agg(u.id), '{}') into v_t from u;

  delete from field_closures where id = v_c.id;

  return query
    select 'match', m.id, m.team_id from matches m where m.id = any (v_m)
    union all
    select 'training', t.id, t.team_id from trainings t where t.id = any (v_t);
end $$;

create or replace function poll_vote(p_poll uuid, p_options uuid[], p_comment text default null) returns void
language plpgsql security definer set search_path = public as $$
declare v_poll polls%rowtype; v_n int;
begin
  select * into v_poll from polls where id = p_poll;
  if not found or not can_see_poll(p_poll) then
    raise exception 'Sondage introuvable';
  end if;
  if v_poll.closes_at is not null and now() >= v_poll.closes_at then
    raise exception 'Ce sondage est clos';
  end if;
  select count(distinct o.id) into v_n from poll_options o where o.poll_id = p_poll and o.id = any (p_options);
  if v_n = 0 or v_n <> coalesce(array_length(p_options, 1), 0) then
    raise exception 'Choix invalide';
  end if;
  if v_n > 1 and not v_poll.multiple then
    raise exception 'Un seul choix possible';
  end if;
  delete from poll_votes where poll_id = p_poll and user_id = auth.uid();
  insert into poll_votes (club_id, poll_id, option_id, user_id)
  select v_poll.club_id, p_poll, unnest(p_options), auth.uid();
  insert into poll_answers (club_id, poll_id, user_id, comment)
  values (v_poll.club_id, p_poll, auth.uid(), case when v_poll.allow_comment then nullif(left(trim(p_comment), 200), '') end)
  on conflict (poll_id, user_id) do update set comment = excluded.comment, answered_at = now();
end $$;

create or replace function register_event(p_event uuid, p_name text, p_email text, p_phone text, p_participants integer, p_notes text)
returns uuid
language plpgsql security definer set search_path = public as $$
declare v_ev club_events; v_id uuid;
begin
  select * into v_ev from club_events where id = p_event and club_id = current_club_id() for update;
  if v_ev.id is null then raise exception 'Événement introuvable'; end if;
  if not v_ev.registration_open then raise exception 'Les inscriptions sont fermées'; end if;
  if v_ev.starts_at < now() then raise exception 'Cet événement est passé'; end if;
  if p_participants is null or p_participants < 1 or p_participants > 20 then
    raise exception 'Entre 1 et 20 participants';
  end if;
  if v_ev.capacity is not null and event_places_taken(p_event) + p_participants > v_ev.capacity then
    raise exception 'Plus assez de places disponibles';
  end if;
  insert into event_registrations (club_id, event_id, name, email, phone, participants, notes, user_id)
  values (v_ev.club_id, p_event, trim(p_name), lower(trim(p_email)), nullif(trim(p_phone), ''), p_participants,
          nullif(trim(p_notes), ''), auth.uid())
  returning id into v_id;
  return v_id;
end $$;

create or replace function volunteer_signup(p_slot uuid) returns void
language plpgsql security definer set search_path = public as $$
declare v_slot volunteer_slots;
begin
  if not is_active() then raise exception 'Compte non validé'; end if;
  select * into v_slot from volunteer_slots where id = p_slot and club_id = current_club_id() for update;
  if v_slot.id is null then raise exception 'Créneau introuvable'; end if;
  if v_slot.starts_at < now() then raise exception 'Ce créneau est passé'; end if;
  if (select count(*) from volunteer_signups where slot_id = p_slot) >= v_slot.needed then
    raise exception 'Ce créneau est complet';
  end if;
  insert into volunteer_signups (club_id, slot_id, user_id) values (v_slot.club_id, p_slot, auth.uid()) on conflict do nothing;
end $$;

-- ---------------------------------------------------------------------------
-- Fin de la bascule : statut et rôle ne vivent plus que dans club_members
-- ---------------------------------------------------------------------------

alter table profiles drop column status, drop column is_admin, drop column request_note;
