-- Tours de rôle d'une équipe, match par match : lavage des maillots, goûter, etc.
-- Chaque tâche est confiée à la famille d'un joueur de l'équipe (player_id), ou reste « à prendre ».
-- Lues par les membres de l'équipe (noms abrégés via team_roster), écrites par l'encadrement.
-- Une famille prend une tâche libre pour son enfant (take_duty) ou rend la sienne (release_duty),
-- jusqu'au coup d'envoi. Rappel la veille par la tâche planifiée (reminded_at).

create table match_duties (
  id          uuid primary key default gen_random_uuid(),
  club_id     uuid not null default current_club_id() references clubs (id) on delete cascade,
  match_id    uuid not null,
  label       text not null check (char_length(btrim(label)) between 1 and 60),
  player_id   uuid,
  reminded_at timestamptz,
  created_at  timestamptz not null default now(),
  unique (club_id, id),
  unique (match_id, label),
  constraint match_duties_match_id_fkey foreign key (club_id, match_id) references matches (club_id, id) on delete cascade,
  constraint match_duties_player_id_fkey foreign key (club_id, player_id) references players (club_id, id) on delete set null (player_id)
);
create index on match_duties (club_id);
create index on match_duties (player_id);

alter table match_duties enable row level security;
create policy club_scope on match_duties as restrictive for all
  using (club_id = (select current_club_id()))
  with check (club_id = (select current_club_id()));
create policy match_duties_select on match_duties for select using (is_team_member(match_team(match_id)));
create policy match_duties_write on match_duties for all
  using (is_staff(match_team(match_id))) with check (is_staff(match_team(match_id)));

-- Le joueur chargé de la tâche doit être dans l'effectif de l'équipe du match.
create function match_duty_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.player_id is not null and not exists (
    select 1 from team_players tp join matches m on m.team_id = tp.team_id
    where m.id = new.match_id and tp.player_id = new.player_id) then
    raise exception 'Ce joueur n''est pas dans l''effectif de l''équipe';
  end if;
  if tg_op = 'UPDATE' and new.player_id is distinct from old.player_id then
    new.reminded_at := null;
  end if;
  return new;
end;
$$;
create trigger match_duty_guard before insert or update on match_duties
  for each row execute function match_duty_guard();

-- Une famille prend une tâche libre pour l'un de ses enfants. Renvoie l'identifiant du match.
create function take_duty(p_duty uuid, p_player uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare d record;
begin
  select md.*, m.kickoff, m.status into d
  from match_duties md join matches m on m.id = md.match_id
  where md.id = p_duty and md.club_id = current_club_id();
  if not found then raise exception 'Tâche introuvable'; end if;
  if p_player not in (select my_player_ids()) then raise exception 'Réservé à la famille du joueur'; end if;
  if d.status <> 'scheduled' or d.kickoff <= now() then raise exception 'Le match a commencé'; end if;
  if d.player_id is not null then raise exception 'Déjà prise par une autre famille'; end if;
  update match_duties set player_id = p_player where id = p_duty;
  return d.match_id;
end;
$$;

-- Une famille rend la tâche confiée à son enfant (l'encadrement est prévenu par l'appli).
create function release_duty(p_duty uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare d record;
begin
  select md.*, m.kickoff, m.status into d
  from match_duties md join matches m on m.id = md.match_id
  where md.id = p_duty and md.club_id = current_club_id();
  if not found then raise exception 'Tâche introuvable'; end if;
  if d.player_id is null or d.player_id not in (select my_player_ids()) then raise exception 'Réservé à la famille chargée de la tâche'; end if;
  if d.status <> 'scheduled' or d.kickoff <= now() then raise exception 'Le match a commencé'; end if;
  update match_duties set player_id = null where id = p_duty;
  return d.match_id;
end;
$$;

revoke execute on function take_duty(uuid, uuid), release_duty(uuid) from public, anon;
grant execute on function take_duty(uuid, uuid), release_duty(uuid) to authenticated;
revoke execute on function match_duty_guard() from public, anon, authenticated;
