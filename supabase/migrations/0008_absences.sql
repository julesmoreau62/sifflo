-- Disponibilités à l'avance : « Lucas est absent du 15 au 30 novembre ».
-- Déclarées par le parent (ou le joueur lui-même, ou l'encadrement), visibles des
-- mêmes personnes. Les convocations des matchs concernés passent à « absent ».

create table player_absences (
  id         uuid primary key default gen_random_uuid(),
  player_id  uuid not null references players (id) on delete cascade,
  starts_on  date not null,
  ends_on    date not null,
  reason     text check (reason is null or length(reason) <= 120),
  created_by uuid references profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  check (ends_on >= starts_on),
  check (ends_on - starts_on <= 366)
);
create index on player_absences (player_id, ends_on);

alter table player_absences enable row level security;

-- Encadrement d'au moins une équipe du joueur
create or replace function is_staff_of_player(p_player uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select is_admin() or exists (
    select 1 from team_players tp where tp.player_id = p_player and is_staff(tp.team_id));
$$;

-- Le motif peut être personnel : uniquement le parent, le joueur et l'encadrement
create policy absences_select on player_absences for select using (
  player_id in (select my_player_ids()) or is_staff_of_player(player_id));
create policy absences_insert on player_absences for insert with check (
  created_by = auth.uid()
  and (player_id in (select my_player_ids()) or is_staff_of_player(player_id)));
create policy absences_update on player_absences for update
  using (player_id in (select my_player_ids()) or is_staff_of_player(player_id))
  with check (player_id in (select my_player_ids()) or is_staff_of_player(player_id));
create policy absences_delete on player_absences for delete using (
  player_id in (select my_player_ids()) or is_staff_of_player(player_id));

-- ---------------------------------------------------------------------
-- Effet sur les convocations (matchs à venir, jour du match en heure de Paris)
-- ---------------------------------------------------------------------

-- Nouvelle absence : les convocations déjà créées passent à « absent »
-- (la dernière information donnée l'emporte, même si « présent » avait été répondu).
create or replace function absence_apply() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update convocation_players cp
     set response = 'absent', responded_by = new.created_by, responded_at = now()
    from convocations c join matches m on m.id = c.match_id
   where cp.convocation_id = c.id
     and cp.player_id = new.player_id
     and cp.response <> 'absent'
     and m.kickoff > now()
     and (m.kickoff at time zone 'Europe/Paris')::date between new.starts_on and new.ends_on;
  return new;
end $$;
create trigger absence_apply after insert or update of starts_on, ends_on on player_absences
  for each row execute function absence_apply();

-- Joueur ajouté à une convocation pendant une absence déclarée : « absent » d'office
create or replace function convocation_player_absence() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_by uuid;
begin
  if new.response <> 'pending' then return new; end if;
  select a.created_by into v_by
    from player_absences a, convocations c join matches m on m.id = c.match_id
   where c.id = new.convocation_id
     and a.player_id = new.player_id
     and (m.kickoff at time zone 'Europe/Paris')::date between a.starts_on and a.ends_on
   order by a.created_at desc
   limit 1;
  if found then
    new.response := 'absent';
    new.responded_by := v_by;
    new.responded_at := now();
  end if;
  return new;
end $$;
create trigger convocation_player_absence before insert on convocation_players
  for each row execute function convocation_player_absence();

-- Déclencheurs uniquement : personne ne doit les appeler via l'API
revoke execute on function absence_apply() from public, anon, authenticated;
revoke execute on function convocation_player_absence() from public, anon, authenticated;
