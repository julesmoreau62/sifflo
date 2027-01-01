-- =====================================================================
-- SIFFLO · composition, changements et temps de jeu ;
-- arbitre, assistant et délégué du club pour les matchs à domicile.
-- (Les suspensions se déduisent des cartons de match_events : pas de table.)
-- =====================================================================

-- ---------------------------------------------------------------------
-- Composition : système de jeu, titulaires placés sur le terrain, remplaçants.
-- Réservée à l'encadrement de l'équipe (outil d'éducateur).
-- ---------------------------------------------------------------------

alter table matches add column formation text
  check (formation is null or formation ~ '^[1-6](-[1-6]){1,4}$');

create type lineup_role as enum ('starter', 'sub');

create table match_lineups (
  match_id  uuid not null references matches (id) on delete cascade,
  player_id uuid not null references players (id) on delete cascade,
  role      lineup_role not null,
  slot      smallint check (slot between 0 and 10), -- place sur le schéma (0 = gardien), titulaires seulement
  primary key (match_id, player_id),
  check ((role = 'starter') = (slot is not null))
);
create unique index match_lineups_slot on match_lineups (match_id, slot) where slot is not null;

-- Changements (y compris les changements « volants » des jeunes : un joueur peut ressortir puis revenir)
create table match_substitutions (
  id         uuid primary key default gen_random_uuid(),
  match_id   uuid not null references matches (id) on delete cascade,
  minute     int not null check (minute between 0 and 200),
  player_out uuid not null references players (id) on delete cascade,
  player_in  uuid not null references players (id) on delete cascade,
  created_by uuid references profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  check (player_out <> player_in)
);
create index on match_substitutions (match_id, minute);

-- Pas de composition pour un plateau, et seulement des joueurs de l'équipe
create or replace function lineup_guard() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_team uuid;
begin
  select team_id into v_team from matches where id = new.match_id and kind = 'match';
  if v_team is null then
    raise exception 'Composition réservée aux matchs (pas aux plateaux)';
  end if;
  if tg_table_name = 'match_lineups' then
    if not exists (select 1 from team_players where team_id = v_team and player_id = new.player_id) then
      raise exception 'Ce joueur n''est pas dans l''effectif';
    end if;
  elsif not exists (select 1 from team_players where team_id = v_team and player_id = new.player_in)
     or not exists (select 1 from team_players where team_id = v_team and player_id = new.player_out) then
    raise exception 'Ce joueur n''est pas dans l''effectif';
  end if;
  return new;
end $$;
create trigger match_lineups_guard before insert or update on match_lineups
  for each row execute function lineup_guard();
create trigger match_substitutions_guard before insert or update on match_substitutions
  for each row execute function lineup_guard();

alter table match_lineups enable row level security;
alter table match_substitutions enable row level security;

create policy lineups_staff on match_lineups for all
  using (is_staff(match_team(match_id))) with check (is_staff(match_team(match_id)));
create policy subs_staff on match_substitutions for all
  using (is_staff(match_team(match_id))) with check (is_staff(match_team(match_id)));

-- ---------------------------------------------------------------------
-- Arbitre bénévole, assistant et délégué du club (matchs à domicile)
-- ---------------------------------------------------------------------

create type official_role as enum ('referee', 'assistant', 'delegate');

create table match_officials (
  match_id    uuid not null references matches (id) on delete cascade,
  role        official_role not null,
  user_id     uuid not null references profiles (id) on delete cascade,
  assigned_by uuid references profiles (id) on delete set null,
  reminded_at timestamptz,             -- rappel de la veille envoyé
  created_at  timestamptz not null default now(),
  primary key (match_id, role)
);
create index on match_officials (user_id);

create or replace function is_home_match(p_match uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from matches where id = p_match and is_home and kind = 'match');
$$;

-- Compte validé ? (l'éducateur ne lit pas les profils des autres : security definer)
create or replace function is_active_member(p_user uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = p_user and status = 'active');
$$;

alter table match_officials enable row level security;

-- Visibles des comptes validés (la personne désignée et l'équipe savent qui officie)
create policy officials_select on match_officials for select using (is_active());
create policy officials_insert on match_officials for insert with check (
  is_staff(match_team(match_id)) and is_home_match(match_id)
  and is_active_member(user_id));
create policy officials_update on match_officials for update
  using (is_staff(match_team(match_id)))
  with check (is_staff(match_team(match_id)) and is_home_match(match_id)
              and is_active_member(user_id));
create policy officials_delete on match_officials for delete using (is_staff(match_team(match_id)));

-- Comptes validés que l'encadrement peut désigner (noms « Prénom N. » seulement)
create or replace function assignable_members()
returns table (id uuid, display_name text)
language sql stable security definer set search_path = public as $$
  select pr.id, trim(pr.first_name || ' ' || left(pr.last_name, 1) || '.')
  from profiles pr
  where pr.status = 'active' and is_any_staff()
  order by pr.first_name, pr.last_name;
$$;

revoke execute on function lineup_guard() from public, anon, authenticated;
revoke execute on function assignable_members() from public, anon;
grant execute on function assignable_members() to authenticated;
revoke execute on function is_active_member(uuid) from public, anon;
grant execute on function is_active_member(uuid) to authenticated;
-- is_home_match : appelée par la RLS, ne renvoie qu'un booléen sur un match public
