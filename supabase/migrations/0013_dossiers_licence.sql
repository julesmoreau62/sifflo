-- =====================================================================
-- SIFFLO · dossier de licence par joueur et par saison :
-- licence validée, cotisation payée, santé (questionnaire ou certificat).
-- Réservé à l'encadrement : ni les parents ni le joueur ne le lisent.
-- =====================================================================

create type health_doc as enum ('missing', 'questionnaire', 'certificate');

create table player_licences (
  player_id   uuid not null references players (id) on delete cascade,
  season      text not null check (season ~ '^\d{4}-\d{4}$'),
  licence_ok  boolean not null default false,
  fee_paid    boolean not null default false,
  health      health_doc not null default 'missing',
  note        text check (note is null or length(note) <= 200),
  reminded_at timestamptz,                -- dernière relance envoyée à la famille
  updated_by  uuid references profiles (id) on delete set null,
  updated_at  timestamptz not null default now(),
  primary key (player_id, season)
);

alter table player_licences enable row level security;

create policy licences_select on player_licences for select using (is_staff_of_player(player_id));
create policy licences_insert on player_licences for insert with check (is_staff_of_player(player_id));
create policy licences_update on player_licences for update
  using (is_staff_of_player(player_id)) with check (is_staff_of_player(player_id));
create policy licences_delete on player_licences for delete using (is_staff_of_player(player_id));

-- Relance des dossiers incomplets d'une équipe : crée les dossiers absents,
-- horodate la relance et renvoie ce qui manque à chacun. Un joueur relancé
-- il y a moins de 20 h est ignoré, pour éviter les relances en rafale.
create or replace function licence_reminders(p_team uuid, p_season text)
returns table (player_id uuid, licence_ok boolean, fee_paid boolean, health health_doc)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
begin
  if not is_staff(p_team) then
    raise exception 'Réservé à l''encadrement de l''équipe';
  end if;

  insert into player_licences (player_id, season, updated_by)
  select tp.player_id, p_season, auth.uid() from team_players tp where tp.team_id = p_team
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

revoke execute on function licence_reminders(uuid, text) from public, anon;
grant execute on function licence_reminders(uuid, text) to authenticated;
