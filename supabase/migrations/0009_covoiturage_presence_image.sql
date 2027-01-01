-- =====================================================================
-- SIFFLO · covoiturage des matchs, présence aux entraînements,
-- droit à l'image déclaré par les parents.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Droit à l'image
-- La décision revient au parent (ou au joueur majeur). L'encadrement peut
-- reporter un formulaire papier. Chaque décision est datée et historisée.
-- ---------------------------------------------------------------------

alter table players add column image_consent_at timestamptz;   -- null = pas encore de réponse
alter table players add column image_consent_by uuid references profiles (id) on delete set null;
-- Accords déjà cochés par l'encadrement : considérés comme répondus
update players set image_consent_at = created_at where image_consent;

create table image_consent_log (
  id         uuid primary key default gen_random_uuid(),
  player_id  uuid not null references players (id) on delete cascade,
  consent    boolean not null,
  decided_by uuid references profiles (id) on delete set null,
  decided_at timestamptz not null default now()
);
create index on image_consent_log (player_id, decided_at desc);
alter table image_consent_log enable row level security;
-- Lecture seule (écrit par le déclencheur) : le parent, le joueur et l'encadrement
create policy consent_log_select on image_consent_log for select using (
  player_id in (select my_player_ids()) or is_staff_of_player(player_id));

-- Contrôle et horodatage de toute modification de l'accord, quelle que soit la voie
create or replace function players_image_consent() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    if new.image_consent then
      new.image_consent_at := now();
      new.image_consent_by := auth.uid();
    else
      new.image_consent_at := null;
      new.image_consent_by := null;
    end if;
    return new;
  end if;

  if new.image_consent is not distinct from old.image_consent
     and new.image_consent_at is not distinct from old.image_consent_at then
    new.image_consent_by := old.image_consent_by;
    return new;
  end if;

  -- Hors encadrement : le parent, ou le joueur lui-même s'il est majeur
  -- (date de naissance avant modification, pour ne pas pouvoir la contourner)
  if auth.uid() is not null and not is_staff_of_player(new.id) then
    if not exists (select 1 from guardians g where g.player_id = new.id and g.user_id = auth.uid())
       and not (old.user_id = auth.uid() and not is_minor(old.birth_date)) then
      raise exception 'Pour un mineur, seul un parent peut donner ou retirer le droit à l''image';
    end if;
  end if;

  new.image_consent_at := now();
  new.image_consent_by := auth.uid();
  return new;
end $$;
create trigger players_image_consent before insert or update on players
  for each row execute function players_image_consent();

create or replace function players_image_consent_log() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.image_consent_at is not null
     and (tg_op = 'INSERT' or new.image_consent_at is distinct from old.image_consent_at) then
    insert into image_consent_log (player_id, consent, decided_by, decided_at)
    values (new.id, new.image_consent, new.image_consent_by, new.image_consent_at);
  end if;
  return null;
end $$;
create trigger players_image_consent_log after insert or update on players
  for each row execute function players_image_consent_log();

-- Réponse du parent (enregistre aussi un refus, même si la valeur ne change pas)
create or replace function set_image_consent(p_player uuid, p_consent boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not is_active() then raise exception 'Compte non validé'; end if;
  if p_consent is null then raise exception 'Réponse manquante'; end if;
  if not (p_player in (select my_player_ids()) or is_staff_of_player(p_player)) then
    raise exception 'Vous ne pouvez pas décider pour ce joueur';
  end if;
  update players set image_consent = p_consent, image_consent_at = clock_timestamp() where id = p_player;
end $$;

-- ---------------------------------------------------------------------
-- Covoiturage des matchs
-- Entre membres de l'équipe (encadrement, parents, joueurs). Un parent ne
-- place son enfant que dans la voiture qu'il choisit ; un conducteur ne prend
-- qu'un joueur dont le parent a demandé une place.
-- ---------------------------------------------------------------------

create table carpool_offers (
  id         uuid primary key default gen_random_uuid(),
  match_id   uuid not null references matches (id) on delete cascade,
  driver_id  uuid not null references profiles (id) on delete cascade,
  seats      int not null check (seats between 1 and 8),
  departs_at timestamptz,
  meet_place text check (meet_place is null or length(meet_place) <= 120),
  phone      text check (phone is null or length(phone) <= 20),   -- partagé volontairement
  notes      text check (notes is null or length(notes) <= 200),
  created_at timestamptz not null default now(),
  unique (match_id, driver_id)
);

create table carpool_requests (
  match_id   uuid not null references matches (id) on delete cascade,
  player_id  uuid not null references players (id) on delete cascade,
  created_by uuid references profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  primary key (match_id, player_id)
);

create table carpool_passengers (
  offer_id   uuid not null references carpool_offers (id) on delete cascade,
  match_id   uuid not null references matches (id) on delete cascade,
  player_id  uuid not null references players (id) on delete cascade,
  added_by   uuid references profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  primary key (offer_id, player_id),
  unique (match_id, player_id)          -- une seule voiture par joueur
);

alter table carpool_offers     enable row level security;
alter table carpool_requests   enable row level security;
alter table carpool_passengers enable row level security;

create or replace function carpool_open(p_match uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from matches where id = p_match and status = 'scheduled' and kickoff > now());
$$;

create or replace function player_in_team(p_player uuid, p_team uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from team_players where player_id = p_player and team_id = p_team);
$$;

create policy carpool_offers_select on carpool_offers for select using (is_team_member(match_team(match_id)));
create policy carpool_offers_insert on carpool_offers for insert with check (
  driver_id = auth.uid() and is_team_member(match_team(match_id)) and carpool_open(match_id));
create policy carpool_offers_update on carpool_offers for update
  using (driver_id = auth.uid() and carpool_open(match_id))
  with check (driver_id = auth.uid() and carpool_open(match_id));
create policy carpool_offers_delete on carpool_offers for delete using (
  driver_id = auth.uid() or is_staff(match_team(match_id)));

-- Pas moins de places que de passagers déjà installés
create or replace function carpool_offer_seats() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.seats < (select count(*) from carpool_passengers where offer_id = new.id) then
    raise exception 'Il y a déjà plus de passagers que de places';
  end if;
  return new;
end $$;
create trigger carpool_offer_seats before update of seats on carpool_offers
  for each row execute function carpool_offer_seats();

create policy carpool_requests_select on carpool_requests for select using (is_team_member(match_team(match_id)));
create policy carpool_requests_insert on carpool_requests for insert with check (
  created_by = auth.uid() and carpool_open(match_id)
  and player_in_team(player_id, match_team(match_id))
  and (player_id in (select my_player_ids()) or is_staff(match_team(match_id))));
create policy carpool_requests_delete on carpool_requests for delete using (
  player_id in (select my_player_ids()) or is_staff(match_team(match_id)));

create policy carpool_passengers_select on carpool_passengers for select using (is_team_member(match_team(match_id)));
-- Ajout via carpool_join() (contrôle des places et du consentement du parent)
create policy carpool_passengers_delete on carpool_passengers for delete using (
  player_id in (select my_player_ids())
  or exists (select 1 from carpool_offers o where o.id = offer_id and o.driver_id = auth.uid())
  or is_staff(match_team(match_id)));

create or replace function carpool_join(p_offer uuid, p_player uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_offer carpool_offers;
  v_team uuid;
begin
  if not is_active() then raise exception 'Compte non validé'; end if;
  select * into v_offer from carpool_offers where id = p_offer for update;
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

  insert into carpool_passengers (offer_id, match_id, player_id, added_by)
  values (p_offer, v_offer.match_id, p_player, auth.uid());
  delete from carpool_requests where match_id = v_offer.match_id and player_id = p_player;
end $$;

-- ---------------------------------------------------------------------
-- Présence aux entraînements
-- Le parent prévient (présent / absent) jusqu'au début de la séance ;
-- l'éducateur fait l'appel pendant ou après, ce qui donne l'assiduité.
-- ---------------------------------------------------------------------

create table training_players (
  training_id  uuid not null references trainings (id) on delete cascade,
  player_id    uuid not null references players (id) on delete cascade,
  response     conv_response not null default 'pending',
  responded_by uuid references profiles (id) on delete set null,
  responded_at timestamptz,
  primary key (training_id, player_id)
);

-- Appel fait par l'éducateur : table à part, car l'assiduité ne regarde que l'encadrement
-- (les réponses, elles, sont visibles de l'équipe comme pour une convocation)
create table training_attendance (
  training_id uuid not null references trainings (id) on delete cascade,
  player_id   uuid not null references players (id) on delete cascade,
  attended    boolean not null,
  checked_by  uuid references profiles (id) on delete set null,
  checked_at  timestamptz not null default now(),
  primary key (training_id, player_id)
);
alter table training_players enable row level security;
alter table training_attendance enable row level security;

create or replace function training_team(p_training uuid) returns uuid
language sql stable security definer set search_path = public as $$
  select team_id from trainings where id = p_training;
$$;

create policy training_players_select on training_players for select using (is_team_member(training_team(training_id)));
create policy training_players_write on training_players for all
  using (is_staff(training_team(training_id))) with check (is_staff(training_team(training_id)));
create policy training_attendance_staff on training_attendance for all
  using (is_staff(training_team(training_id))) with check (is_staff(training_team(training_id)));

create or replace function respond_training(p_training uuid, p_player uuid, p_response conv_response)
returns void language plpgsql security definer set search_path = public as $$
declare v_tr trainings;
begin
  if not is_active() then raise exception 'Compte non validé'; end if;
  select * into v_tr from trainings where id = p_training;
  if v_tr.id is null then raise exception 'Séance introuvable'; end if;
  if not player_in_team(p_player, v_tr.team_id) then raise exception 'Ce joueur n''est pas dans l''équipe'; end if;
  if not is_staff(v_tr.team_id) then
    if p_player not in (select my_player_ids()) then
      raise exception 'Vous ne pouvez pas répondre pour ce joueur';
    end if;
    if v_tr.cancelled then raise exception 'Cette séance est annulée'; end if;
    if now() >= v_tr.starts_at then raise exception 'La séance a commencé'; end if;
  end if;
  insert into training_players (training_id, player_id, response, responded_by, responded_at)
  values (p_training, p_player, p_response, auth.uid(), now())
  on conflict (training_id, player_id) do update
    set response = excluded.response, responded_by = excluded.responded_by, responded_at = excluded.responded_at;
end $$;

-- Assiduité de la saison : séances dont l'appel a été fait, réservée à l'encadrement
create or replace function team_attendance(p_team uuid)
returns table (player_id uuid, sessions int, attended int)
language sql stable security definer set search_path = public as $$
  with pointed as (
    select t.id from trainings t
    where t.team_id = p_team and not t.cancelled and t.starts_at < now()
      and exists (select 1 from training_attendance x where x.training_id = t.id)
  )
  select tp.player_id,
         (select count(*) from pointed)::int,
         (select count(*) from training_attendance x join pointed p on p.id = x.training_id
           where x.player_id = tp.player_id and x.attended)::int
  from team_players tp
  where tp.team_id = p_team and is_staff(p_team);
$$;

-- ---------------------------------------------------------------------
-- Droits d'exécution
-- ---------------------------------------------------------------------

revoke execute on function players_image_consent() from public, anon, authenticated;
revoke execute on function players_image_consent_log() from public, anon, authenticated;
revoke execute on function carpool_offer_seats() from public, anon, authenticated;
revoke execute on function set_image_consent(uuid, boolean) from public, anon;
revoke execute on function carpool_join(uuid, uuid) from public, anon;
revoke execute on function respond_training(uuid, uuid, conv_response) from public, anon;
revoke execute on function team_attendance(uuid) from public, anon;
grant execute on function set_image_consent(uuid, boolean) to authenticated;
grant execute on function carpool_join(uuid, uuid) to authenticated;
grant execute on function respond_training(uuid, uuid, conv_response) to authenticated;
grant execute on function team_attendance(uuid) to authenticated;
-- Qui joue dans quelle équipe : pas pour les visiteurs (utilisée seulement par des écritures)
revoke execute on function player_in_team(uuid, uuid) from public, anon;
grant execute on function player_in_team(uuid, uuid) to authenticated;
-- carpool_open, training_team : appelées par la RLS des lectures, y compris
-- pour les visiteurs ; elles ne renvoient qu'un identifiant ou l'état d'un match.
