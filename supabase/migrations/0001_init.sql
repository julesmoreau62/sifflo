-- =====================================================================
-- SIFFLO · V1 · schéma initial
-- Toutes les règles d'accès sont appliquées par la base (RLS),
-- pas seulement par l'application.
-- =====================================================================

create extension if not exists pgcrypto;

create type member_status as enum ('pending', 'active', 'rejected');
create type match_status  as enum ('scheduled', 'postponed', 'cancelled', 'played');
create type conv_response as enum ('pending', 'present', 'absent');
create type msg_audience  as enum ('all', 'parents', 'players');

-- ---------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------

create table profiles (
  id            uuid primary key references auth.users (id) on delete cascade,
  first_name    text not null default '',
  last_name     text not null default '',
  phone         text,
  status        member_status not null default 'pending',
  is_admin      boolean not null default false,
  request_note  text,            -- « je suis parent de Lucas (U11) »…
  notif_matches boolean not null default true,  -- résultats, changements d'horaire
  notif_news    boolean not null default true,  -- actus importantes
  created_at    timestamptz not null default now()
);

create table teams (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  short_name  text not null,
  category    text,
  sort_order  int not null default 0,
  created_at  timestamptz not null default now()
);

create table team_staff (
  team_id uuid not null references teams (id) on delete cascade,
  user_id uuid not null references profiles (id) on delete cascade,
  primary key (team_id, user_id)
);

create table players (
  id            uuid primary key default gen_random_uuid(),
  first_name    text not null,
  last_name     text not null,
  birth_date    date,
  user_id       uuid references profiles (id) on delete set null, -- compte du joueur lui-même
  image_consent boolean not null default false,
  shirt_number  int,
  position      text,
  created_at    timestamptz not null default now()
);

create table team_players (
  team_id   uuid not null references teams (id) on delete cascade,
  player_id uuid not null references players (id) on delete cascade,
  primary key (team_id, player_id)
);

create table guardians (
  player_id uuid not null references players (id) on delete cascade,
  user_id   uuid not null references profiles (id) on delete cascade,
  primary key (player_id, user_id)
);

create table team_follows (
  user_id uuid not null references profiles (id) on delete cascade,
  team_id uuid not null references teams (id) on delete cascade,
  primary key (user_id, team_id)
);

create table training_slots (
  id         uuid primary key default gen_random_uuid(),
  team_id    uuid not null references teams (id) on delete cascade,
  weekday    smallint not null check (weekday between 1 and 7), -- 1 = lundi
  start_time time not null,
  end_time   time not null check (end_time > start_time),
  place      text
);

create table trainings (
  id            uuid primary key default gen_random_uuid(),
  team_id       uuid not null references teams (id) on delete cascade,
  slot_id       uuid references training_slots (id) on delete set null,
  starts_at     timestamptz not null,
  ends_at       timestamptz not null,
  place         text,
  cancelled     boolean not null default false,
  cancel_reason text,
  unique (team_id, starts_at)
);

create table matches (
  id            uuid primary key default gen_random_uuid(),
  team_id       uuid not null references teams (id) on delete cascade,
  opponent      text not null,
  is_home       boolean not null default true,
  kickoff       timestamptz not null,
  time_tbc      boolean not null default false, -- « À conf. »
  venue         text,
  address       text,
  competition   text,
  status        match_status not null default 'scheduled',
  score_for     int,
  score_against int,
  notes         text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index on matches (kickoff);
create index on matches (team_id, kickoff);

create table convocations (
  id         uuid primary key default gen_random_uuid(),
  match_id   uuid not null unique references matches (id) on delete cascade,
  meet_at    timestamptz not null,
  meet_place text,
  message    text,
  published  boolean not null default false,
  created_by uuid references profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

create table convocation_players (
  convocation_id uuid not null references convocations (id) on delete cascade,
  player_id      uuid not null references players (id) on delete cascade,
  response       conv_response not null default 'pending',
  responded_by   uuid references profiles (id) on delete set null,
  responded_at   timestamptz,
  primary key (convocation_id, player_id)
);

create table messages (
  id         uuid primary key default gen_random_uuid(),
  team_id    uuid references teams (id) on delete cascade, -- null = annonce à tout le club
  audience   msg_audience not null default 'all',
  title      text not null,
  body       text not null default '',
  author_id  uuid references profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
create index on messages (team_id, created_at desc);

create table news (
  id           uuid primary key default gen_random_uuid(),
  title        text not null,
  body         text not null default '',
  category     text,
  important    boolean not null default false,
  author_id    uuid references profiles (id) on delete set null,
  published_at timestamptz not null default now()
);

create table push_subscriptions (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references profiles (id) on delete cascade,
  endpoint   text not null unique,
  p256dh     text not null,
  auth       text not null,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Fonctions d'accès (security definer : elles lisent sans boucler sur la RLS)
-- ---------------------------------------------------------------------

create or replace function is_active() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and status = 'active');
$$;

create or replace function is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and status = 'active' and is_admin);
$$;

create or replace function is_staff(p_team uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select is_admin() or (is_active() and exists (
    select 1 from team_staff where team_id = p_team and user_id = auth.uid()));
$$;

create or replace function is_any_staff() returns boolean
language sql stable security definer set search_path = public as $$
  select is_admin() or (is_active() and exists (select 1 from team_staff where user_id = auth.uid()));
$$;

-- Joueurs dont je suis le parent, ou que je suis moi-même
create or replace function my_player_ids() returns setof uuid
language sql stable security definer set search_path = public as $$
  select id from players where user_id = auth.uid() and is_active()
  union
  select player_id from guardians where user_id = auth.uid() and is_active();
$$;

create or replace function is_player_in_team(p_team uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select is_active() and exists (
    select 1 from team_players tp join players p on p.id = tp.player_id
    where tp.team_id = p_team and p.user_id = auth.uid());
$$;

create or replace function is_parent_in_team(p_team uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select is_active() and exists (
    select 1 from team_players tp join guardians g on g.player_id = tp.player_id
    where tp.team_id = p_team and g.user_id = auth.uid());
$$;

create or replace function is_team_member(p_team uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select is_staff(p_team) or is_player_in_team(p_team) or is_parent_in_team(p_team);
$$;

create or replace function match_team(p_match uuid) returns uuid
language sql stable security definer set search_path = public as $$
  select team_id from matches where id = p_match;
$$;

create or replace function convocation_team(p_conv uuid) returns uuid
language sql stable security definer set search_path = public as $$
  select m.team_id from convocations c join matches m on m.id = c.match_id where c.id = p_conv;
$$;

-- Mineur = moins de 18 ans, ou date de naissance inconnue (par prudence)
create or replace function is_minor(p_birth date) returns boolean
language sql stable as $$
  select p_birth is null or p_birth > (current_date - interval '18 years');
$$;

-- ---------------------------------------------------------------------
-- Lectures « publiques » contrôlées
-- ---------------------------------------------------------------------

-- Effectif d'une équipe, réservé aux membres de l'équipe.
-- Les mineurs apparaissent « Lucas M. » sauf pour l'encadrement.
create or replace function team_roster(p_team uuid)
returns table (player_id uuid, display_name text, shirt_number int, player_position text, is_mine boolean)
language sql stable security definer set search_path = public as $$
  select p.id,
         case when is_minor(p.birth_date) and not is_staff(p_team)
              then p.first_name || ' ' || left(p.last_name, 1) || '.'
              else p.first_name || ' ' || p.last_name end,
         p.shirt_number, p.position,
         p.id in (select my_player_ids())
  from team_players tp join players p on p.id = tp.player_id
  where tp.team_id = p_team and is_team_member(p_team)
  order by p.shirt_number nulls last, p.first_name;
$$;

-- Noms affichables (« Prénom N. ») pour éducateurs, auteurs de messages…
create or replace function display_names(p_ids uuid[])
returns table (id uuid, display_name text)
language sql stable security definer set search_path = public as $$
  select pr.id, trim(pr.first_name || ' ' || left(pr.last_name, 1) || '.')
  from profiles pr
  where pr.id = any (p_ids) and is_active();
$$;

-- Éducateurs d'une équipe (visible des membres actifs)
create or replace function team_staff_names(p_team uuid)
returns table (user_id uuid, display_name text)
language sql stable security definer set search_path = public as $$
  select pr.id, trim(pr.first_name || ' ' || left(pr.last_name, 1) || '.')
  from team_staff ts join profiles pr on pr.id = ts.user_id
  where ts.team_id = p_team and is_active();
$$;

-- ---------------------------------------------------------------------
-- Actions
-- ---------------------------------------------------------------------

-- Réponse à une convocation : le parent pour son enfant, le joueur pour lui-même.
-- Fermée au coup d'envoi, sauf pour l'encadrement.
create or replace function respond_convocation(p_conv uuid, p_player uuid, p_response conv_response)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_team uuid;
  v_kickoff timestamptz;
  v_published boolean;
begin
  select m.team_id, m.kickoff, c.published into v_team, v_kickoff, v_published
  from convocations c join matches m on m.id = c.match_id where c.id = p_conv;
  if v_team is null then raise exception 'Convocation introuvable'; end if;

  if not is_staff(v_team) then
    if p_player not in (select my_player_ids()) then
      raise exception 'Vous ne pouvez pas répondre pour ce joueur';
    end if;
    if not v_published then raise exception 'Convocation non publiée'; end if;
    if now() >= v_kickoff then raise exception 'Les réponses sont closes depuis le coup d''envoi'; end if;
  end if;

  update convocation_players
     set response = p_response, responded_by = auth.uid(), responded_at = now()
   where convocation_id = p_conv and player_id = p_player;
  if not found then raise exception 'Ce joueur n''est pas convoqué'; end if;
end $$;

-- Validation d'un membre par un dirigeant
create or replace function admin_set_member(p_user uuid, p_status member_status, p_is_admin boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'Réservé aux dirigeants'; end if;
  if p_user = auth.uid() and (p_status <> 'active' or not p_is_admin) then
    raise exception 'Vous ne pouvez pas retirer vos propres droits';
  end if;
  update profiles set status = p_status, is_admin = p_is_admin where id = p_user;
end $$;

-- Génère les séances d'entraînement à partir des créneaux, N semaines à l'avance.
-- Idempotent : ne recrée jamais une séance existante (ni une séance annulée).
create or replace function generate_trainings(p_weeks int default 3)
returns void language sql security definer set search_path = public as $$
  insert into trainings (team_id, slot_id, starts_at, ends_at, place)
  select s.team_id, s.id,
         (d::date + s.start_time) at time zone 'Europe/Paris',
         (d::date + s.end_time)   at time zone 'Europe/Paris',
         s.place
  from training_slots s
  cross join generate_series(current_date, current_date + (p_weeks * 7), interval '1 day') d
  where extract(isodow from d) = s.weekday
  on conflict (team_id, starts_at) do nothing;
$$;

-- Destinataires des notifications (appelé uniquement par le serveur)
create or replace function team_audience(p_team uuid, p_audience msg_audience, p_followers boolean)
returns table (user_id uuid)
language sql stable security definer set search_path = public as $$
  select u from (
    select ts.user_id as u from team_staff ts where ts.team_id = p_team
    union
    select p.user_id from team_players tp join players p on p.id = tp.player_id
     where tp.team_id = p_team and p.user_id is not null and p_audience in ('all', 'players')
    union
    select g.user_id from team_players tp join guardians g on g.player_id = tp.player_id
     where tp.team_id = p_team and p_audience in ('all', 'parents')
    union
    select f.user_id from team_follows f where f.team_id = p_team and p_followers
  ) x join profiles pr on pr.id = x.u and pr.status = 'active';
$$;

create or replace function convocation_audience(p_conv uuid)
returns table (user_id uuid)
language sql stable security definer set search_path = public as $$
  select u from (
    select p.user_id as u from convocation_players cp join players p on p.id = cp.player_id
     where cp.convocation_id = p_conv and p.user_id is not null
    union
    select g.user_id from convocation_players cp join guardians g on g.player_id = cp.player_id
     where cp.convocation_id = p_conv
  ) x join profiles pr on pr.id = x.u and pr.status = 'active';
$$;

revoke execute on function team_audience(uuid, msg_audience, boolean) from public, anon, authenticated;
revoke execute on function convocation_audience(uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- Création du profil à l'inscription.
-- Le tout premier compte devient dirigeant, validé d'office.
-- ---------------------------------------------------------------------

create or replace function handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_first boolean;
begin
  perform pg_advisory_xact_lock(424242);
  select not exists (select 1 from profiles) into v_first;
  insert into profiles (id, first_name, last_name, phone, request_note, status, is_admin)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'first_name', ''),
    coalesce(new.raw_user_meta_data ->> 'last_name', ''),
    new.raw_user_meta_data ->> 'phone',
    new.raw_user_meta_data ->> 'request_note',
    case when v_first then 'active'::member_status else 'pending'::member_status end,
    v_first
  );
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function handle_new_user();

create or replace function touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;
create trigger matches_touch before update on matches for each row execute function touch_updated_at();

-- ---------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------

alter table profiles            enable row level security;
alter table teams               enable row level security;
alter table team_staff          enable row level security;
alter table players             enable row level security;
alter table team_players        enable row level security;
alter table guardians           enable row level security;
alter table team_follows        enable row level security;
alter table training_slots      enable row level security;
alter table trainings           enable row level security;
alter table matches             enable row level security;
alter table convocations        enable row level security;
alter table convocation_players enable row level security;
alter table messages            enable row level security;
alter table news                enable row level security;
alter table push_subscriptions  enable row level security;

-- profiles : chacun voit et modifie son profil ; les dirigeants voient tout.
create policy profiles_select on profiles for select using (id = auth.uid() or is_admin());
create policy profiles_update on profiles for update using (id = auth.uid() or is_admin());
-- Personne ne change son propre statut ni ses droits par cette voie (cf. admin_set_member)
revoke update on profiles from authenticated, anon;
grant update (first_name, last_name, phone, request_note, notif_matches, notif_news) on profiles to authenticated;

-- Infos publiques du club : équipes, calendrier, entraînements, actus
create policy teams_select on teams for select using (true);
create policy teams_write  on teams for all using (is_admin()) with check (is_admin());

create policy matches_select on matches for select using (true);
create policy matches_write  on matches for all using (is_staff(team_id)) with check (is_staff(team_id));

create policy slots_select on training_slots for select using (true);
create policy slots_write  on training_slots for all using (is_staff(team_id)) with check (is_staff(team_id));

create policy trainings_select on trainings for select using (true);
create policy trainings_write  on trainings for all using (is_staff(team_id)) with check (is_staff(team_id));

create policy news_select on news for select using (true);
create policy news_write  on news for all using (is_admin()) with check (is_admin());

-- Encadrement
create policy staff_select on team_staff for select using (is_active());
create policy staff_write  on team_staff for all using (is_admin()) with check (is_admin());

-- Joueurs : données personnelles, réservées dirigeants / éducateurs de l'équipe / parents / le joueur
create policy players_select on players for select using (
  is_admin() or user_id = auth.uid()
  or id in (select my_player_ids())
  or exists (select 1 from team_players tp where tp.player_id = players.id and is_staff(tp.team_id)));
create policy players_insert on players for insert with check (is_any_staff());
create policy players_update on players for update using (
  is_admin() or id in (select my_player_ids())
  or exists (select 1 from team_players tp where tp.player_id = players.id and is_staff(tp.team_id)));
create policy players_delete on players for delete using (is_admin());

create policy team_players_select on team_players for select using (
  is_staff(team_id) or player_id in (select my_player_ids()));
create policy team_players_write on team_players for all using (is_staff(team_id)) with check (is_staff(team_id));

create policy guardians_select on guardians for select using (
  is_admin() or user_id = auth.uid()
  or exists (select 1 from team_players tp where tp.player_id = guardians.player_id and is_staff(tp.team_id)));
create policy guardians_write on guardians for all using (is_admin()) with check (is_admin());

create policy follows_own on team_follows for all
  using (user_id = auth.uid()) with check (user_id = auth.uid() and is_active());

-- Convocations : visibles des membres de l'équipe seulement
create policy conv_select on convocations for select using (
  is_staff(match_team(match_id)) or (published and is_team_member(match_team(match_id))));
create policy conv_write on convocations for all
  using (is_staff(match_team(match_id))) with check (is_staff(match_team(match_id)));

create policy convp_select on convocation_players for select using (
  is_staff(convocation_team(convocation_id))
  or (is_team_member(convocation_team(convocation_id))
      and exists (select 1 from convocations c where c.id = convocation_id and c.published)));
create policy convp_write on convocation_players for all
  using (is_staff(convocation_team(convocation_id))) with check (is_staff(convocation_team(convocation_id)));

-- Messages : ciblés par équipe et par rôle ; team_id null = annonce à tout le club
create policy messages_select on messages for select using (
  (team_id is null and is_active())
  or (team_id is not null and (
        is_staff(team_id)
        or (audience in ('all', 'parents') and is_parent_in_team(team_id))
        or (audience in ('all', 'players') and is_player_in_team(team_id)))));
create policy messages_insert on messages for insert with check (
  author_id = auth.uid() and (
    (team_id is null and is_admin()) or (team_id is not null and is_staff(team_id))));
create policy messages_delete on messages for delete using (author_id = auth.uid() or is_admin());

create policy push_own on push_subscriptions for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());
