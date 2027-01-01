-- =====================================================================
-- SIFFLO · V2 : direct, homme du match, classements, événements,
-- bénévoles, partenaires.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Direct
-- ---------------------------------------------------------------------

alter type match_status add value if not exists 'live' before 'played';

alter table teams add column half_minutes int not null default 45 check (half_minutes between 5 and 60);
alter table teams add column standings_up int not null default 0;   -- places de montée (vert)
alter table teams add column standings_down int not null default 0; -- places de relégation (rouge)

alter table matches add column live_started_at timestamptz;   -- coup d'envoi réel
alter table matches add column second_half_at timestamptz;    -- reprise
alter table matches add column period smallint not null default 0; -- 0 avant, 1 1re mi-temps, 2 pause, 3 2e mi-temps
alter table matches add column ended_at timestamptz;          -- fin (ouvre le vote de l'homme du match)

create type event_kind as enum ('goal', 'penalty_goal', 'own_goal', 'yellow', 'red');
create type event_side as enum ('club', 'opp');

create table match_events (
  id         uuid primary key default gen_random_uuid(),
  match_id   uuid not null references matches (id) on delete cascade,
  kind       event_kind not null,
  side       event_side not null,   -- pour un but : l'équipe qui en profite
  minute     int check (minute between 0 and 200),
  player_id  uuid references players (id) on delete set null, -- joueur du club concerné
  created_by uuid references profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
create index on match_events (match_id, created_at);

-- Le score suit les buts saisis
create or replace function recompute_score() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_match uuid := coalesce(new.match_id, old.match_id);
begin
  update matches set
    score_for = (select count(*) from match_events where match_id = v_match and side = 'club' and kind in ('goal', 'penalty_goal', 'own_goal')),
    score_against = (select count(*) from match_events where match_id = v_match and side = 'opp' and kind in ('goal', 'penalty_goal', 'own_goal'))
  where id = v_match;
  return null;
end $$;
create trigger match_events_score after insert or delete on match_events
  for each row execute function recompute_score();

alter table match_events enable row level security;
create policy events_select on match_events for select using (true);
create policy events_write on match_events for all
  using (is_staff(match_team(match_id))) with check (is_staff(match_team(match_id)));

-- Chronologie publique : les noms des joueurs sont toujours abrégés (« Lucas M. »)
create or replace function match_timeline(p_match uuid)
returns table (id uuid, kind event_kind, side event_side, minute int, player_name text, created_at timestamptz)
language sql stable security definer set search_path = public as $$
  select e.id, e.kind, e.side, e.minute,
         case when p.id is null then null else p.first_name || ' ' || left(p.last_name, 1) || '.' end,
         e.created_at
  from match_events e left join players p on p.id = e.player_id
  where e.match_id = p_match
  order by e.minute nulls last, e.created_at;
$$;

-- Meilleurs buteurs d'une équipe sur la saison (noms abrégés)
create or replace function team_scorers(p_team uuid)
returns table (player_name text, goals bigint)
language sql stable security definer set search_path = public as $$
  select p.first_name || ' ' || left(p.last_name, 1) || '.', count(*)
  from match_events e join matches m on m.id = e.match_id join players p on p.id = e.player_id
  where m.team_id = p_team and e.side = 'club' and e.kind in ('goal', 'penalty_goal')
  group by p.id, p.first_name, p.last_name
  order by count(*) desc, p.first_name
  limit 10;
$$;

-- ---------------------------------------------------------------------
-- Homme du match : un vote par compte, ouvert 24 h après la fin
-- ---------------------------------------------------------------------

create table motm_votes (
  match_id   uuid not null references matches (id) on delete cascade,
  voter_id   uuid not null references profiles (id) on delete cascade,
  player_id  uuid not null references players (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (match_id, voter_id)
);

create or replace function motm_open(p_match uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from matches where id = p_match and status = 'played'
                 and ended_at is not null and now() < ended_at + interval '24 hours');
$$;

-- Candidats : les convoqués présents, sinon tout l'effectif
create or replace function motm_candidates(p_match uuid)
returns table (player_id uuid, player_name text)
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
  where is_active()
  order by p.first_name;
$$;

create or replace function motm_results(p_match uuid)
returns table (player_id uuid, player_name text, votes bigint)
language sql stable security definer set search_path = public as $$
  select p.id, p.first_name || ' ' || left(p.last_name, 1) || '.', count(*)
  from motm_votes v join players p on p.id = v.player_id
  where v.match_id = p_match
  group by p.id, p.first_name, p.last_name
  order by count(*) desc, p.first_name;
$$;

alter table motm_votes enable row level security;
create policy motm_select_own on motm_votes for select using (voter_id = auth.uid());
create policy motm_insert on motm_votes for insert with check (
  voter_id = auth.uid() and is_active() and motm_open(match_id)
  and player_id in (select c.player_id from motm_candidates(match_id) c));
create policy motm_update on motm_votes for update
  using (voter_id = auth.uid() and motm_open(match_id))
  with check (voter_id = auth.uid() and motm_open(match_id)
              and player_id in (select c.player_id from motm_candidates(match_id) c));

-- ---------------------------------------------------------------------
-- Classements (saisis par l'encadrement)
-- ---------------------------------------------------------------------

create table standings (
  id         uuid primary key default gen_random_uuid(),
  team_id    uuid not null references teams (id) on delete cascade,
  position   int not null,
  team_name  text not null,
  is_club    boolean not null default false,
  played     int not null default 0,
  won        int not null default 0,
  drawn      int not null default 0,
  lost       int not null default 0,
  goals_for  int not null default 0,
  goals_against int not null default 0,
  points     int not null default 0,
  updated_at timestamptz not null default now()
);
create index on standings (team_id, position);
alter table standings enable row level security;
create policy standings_select on standings for select using (true);
create policy standings_write on standings for all using (is_staff(team_id)) with check (is_staff(team_id));

-- ---------------------------------------------------------------------
-- Événements du club, inscription en ligne sans compte
-- ---------------------------------------------------------------------

create table club_events (
  id          uuid primary key default gen_random_uuid(),
  title       text not null,
  description text not null default '',
  category    text,            -- Loto, Stage, Repas, Tournoi…
  starts_at   timestamptz not null,
  ends_at     timestamptz,
  place       text,
  price       text,            -- « 5 € le carton », « Gratuit »…
  capacity    int check (capacity is null or capacity > 0),
  payment_url text,            -- HelloAsso ou autre
  registration_open boolean not null default true,
  created_at  timestamptz not null default now()
);

create table event_registrations (
  id           uuid primary key default gen_random_uuid(),
  event_id     uuid not null references club_events (id) on delete cascade,
  name         text not null check (length(name) between 2 and 120),
  email        text not null check (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  phone        text,
  participants int not null default 1 check (participants between 1 and 20),
  notes        text,
  user_id      uuid references profiles (id) on delete set null,
  created_at   timestamptz not null default now()
);
create index on event_registrations (event_id);

alter table club_events enable row level security;
alter table event_registrations enable row level security;
create policy club_events_select on club_events for select using (true);
create policy club_events_write on club_events for all using (is_admin()) with check (is_admin());
-- Les inscrits (données personnelles) ne sont visibles que des dirigeants
create policy registrations_admin on event_registrations for all using (is_admin()) with check (is_admin());

create or replace function event_places_taken(p_event uuid) returns int
language sql stable security definer set search_path = public as $$
  select coalesce(sum(participants), 0)::int from event_registrations where event_id = p_event;
$$;

-- Inscription publique : jauge contrôlée, verrou pour éviter le surbooking
create or replace function register_event(p_event uuid, p_name text, p_email text, p_phone text,
                                          p_participants int, p_notes text)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_ev club_events; v_id uuid;
begin
  select * into v_ev from club_events where id = p_event for update;
  if v_ev.id is null then raise exception 'Événement introuvable'; end if;
  if not v_ev.registration_open then raise exception 'Les inscriptions sont fermées'; end if;
  if v_ev.starts_at < now() then raise exception 'Cet événement est passé'; end if;
  if p_participants is null or p_participants < 1 or p_participants > 20 then
    raise exception 'Entre 1 et 20 participants';
  end if;
  if v_ev.capacity is not null and event_places_taken(p_event) + p_participants > v_ev.capacity then
    raise exception 'Plus assez de places disponibles';
  end if;
  insert into event_registrations (event_id, name, email, phone, participants, notes, user_id)
  values (p_event, trim(p_name), lower(trim(p_email)), nullif(trim(p_phone), ''), p_participants,
          nullif(trim(p_notes), ''), auth.uid())
  returning id into v_id;
  return v_id;
end $$;

-- ---------------------------------------------------------------------
-- Bénévoles : buvette, table de marque, arbitre de touche, accueil…
-- ---------------------------------------------------------------------

create table volunteer_slots (
  id          uuid primary key default gen_random_uuid(),
  title       text not null,
  starts_at   timestamptz not null,
  ends_at     timestamptz,
  needed      int not null default 1 check (needed between 1 and 50),
  notes       text,
  match_id    uuid references matches (id) on delete cascade,
  event_id    uuid references club_events (id) on delete cascade,
  reminded_at timestamptz,   -- rappel de la veille envoyé
  created_at  timestamptz not null default now()
);
create index on volunteer_slots (starts_at);

create table volunteer_signups (
  slot_id    uuid not null references volunteer_slots (id) on delete cascade,
  user_id    uuid not null references profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (slot_id, user_id)
);

-- Rappel recalé si l'horaire change
create or replace function volunteer_slot_reschedule() returns trigger
language plpgsql set search_path = public as $$
begin
  if new.starts_at is distinct from old.starts_at then new.reminded_at = null; end if;
  return new;
end $$;
create trigger volunteer_slot_reschedule before update on volunteer_slots
  for each row execute function volunteer_slot_reschedule();

alter table volunteer_slots enable row level security;
alter table volunteer_signups enable row level security;
create policy vslots_select on volunteer_slots for select using (is_active());
create policy vslots_write on volunteer_slots for all using (is_admin()) with check (is_admin());
create policy vsignups_select on volunteer_signups for select using (is_active());
create policy vsignups_delete on volunteer_signups for delete using (user_id = auth.uid() or is_admin());
-- Inscription via volunteer_signup() (contrôle du nombre de places)

create or replace function volunteer_signup(p_slot uuid) returns void
language plpgsql security definer set search_path = public as $$
declare v_slot volunteer_slots;
begin
  if not is_active() then raise exception 'Compte non validé'; end if;
  select * into v_slot from volunteer_slots where id = p_slot for update;
  if v_slot.id is null then raise exception 'Créneau introuvable'; end if;
  if v_slot.starts_at < now() then raise exception 'Ce créneau est passé'; end if;
  if (select count(*) from volunteer_signups where slot_id = p_slot) >= v_slot.needed then
    raise exception 'Ce créneau est complet';
  end if;
  insert into volunteer_signups (slot_id, user_id) values (p_slot, auth.uid()) on conflict do nothing;
end $$;

-- ---------------------------------------------------------------------
-- Partenaires
-- ---------------------------------------------------------------------

create type partner_tier as enum ('major', 'official', 'supporter');

create table partners (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  tier        partner_tier not null default 'official',
  logo_url    text,
  description text,
  website     text,
  phone       text,
  address     text,
  sort_order  int not null default 0,
  sponsor_of_week boolean not null default false,
  created_at  timestamptz not null default now()
);
-- Un seul sponsor de la semaine
create unique index partners_one_sponsor on partners (sponsor_of_week) where sponsor_of_week;

alter table partners enable row level security;
create policy partners_select on partners for select using (true);
create policy partners_write on partners for all using (is_admin()) with check (is_admin());

-- ---------------------------------------------------------------------
-- Droits d'exécution
-- ---------------------------------------------------------------------

revoke execute on function recompute_score() from public, anon, authenticated;
revoke execute on function volunteer_slot_reschedule() from public, anon, authenticated;
revoke execute on function volunteer_signup(uuid) from public, anon;
grant execute on function volunteer_signup(uuid) to authenticated;
revoke execute on function motm_candidates(uuid) from public, anon;
grant execute on function motm_candidates(uuid) to authenticated;
-- match_timeline, team_scorers, motm_results, motm_open, event_places_taken, register_event :
-- publics (lecture du direct, du résultat du vote, inscription sans compte).
