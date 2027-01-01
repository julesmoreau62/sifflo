-- Bureau du club, cotisations détaillées, journal des actions sensibles, réglages et passage de saison.
--
-- Rôles de bureau (club_members.roles) : « tresorier » et « secretaire », cumulables, en plus du
-- statut de dirigeant (is_admin), qui garde tous les droits.
--   · trésorier : cotisations de tous les joueurs (montant, mode, date), suivi des partenaires en lecture ;
--   · secrétaire : validation des comptes (hors dirigeants), licences et pièces de santé de tous les joueurs.
-- Aucun des deux ne lit la table players (dates de naissance) : la vue d'ensemble passe par licence_overview().
--
-- Les éducateurs cochent toujours « cotisation payée » pour leurs équipes, sauf si le club
-- le réserve au trésorier (clubs.fees_by_staff = false).

-- ---------------------------------------------------------------------------
-- Rôles de bureau
-- ---------------------------------------------------------------------------

alter table club_members
  add column roles text[] not null default '{}'
    check (roles <@ array['tresorier', 'secretaire']::text[]);

create function is_treasurer() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from club_members
                 where club_id = current_club_id() and user_id = auth.uid() and status = 'active'
                   and (is_admin or 'tresorier' = any (roles)));
$$;

create function is_secretary() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from club_members
                 where club_id = current_club_id() and user_id = auth.uid() and status = 'active'
                   and (is_admin or 'secretaire' = any (roles)));
$$;

-- Le secrétariat voit les membres et leur fiche pour valider les comptes
drop policy club_members_select on club_members;
create policy club_members_select on club_members for select
  using (club_id = (select current_club_id()) and (user_id = auth.uid() or is_admin() or is_secretary()));
drop policy profiles_select on profiles;
create policy profiles_select on profiles for select
  using (id = auth.uid() or ((is_admin() or is_secretary()) and is_current_member(id)));

-- Statut d'un compte : dirigeants, et secrétariat pour les comptes qui ne sont pas dirigeants
create or replace function admin_set_member(p_user uuid, p_status member_status, p_is_admin boolean) returns void
language plpgsql security definer set search_path = public as $$
declare v_old club_members;
begin
  if not is_admin() and not is_secretary() then raise exception 'Réservé aux dirigeants'; end if;
  select * into v_old from club_members where club_id = current_club_id() and user_id = p_user;
  if not found then raise exception 'Ce compte n''est pas membre du club'; end if;
  if not is_admin() and (v_old.is_admin or p_is_admin) then
    raise exception 'Le secrétariat ne modifie pas les comptes des dirigeants';
  end if;
  if p_user = auth.uid() and (p_status <> 'active' or p_is_admin <> v_old.is_admin) then
    raise exception 'Vous ne pouvez pas retirer vos propres droits';
  end if;
  update club_members set status = p_status, is_admin = p_is_admin
   where club_id = current_club_id() and user_id = p_user;
end $$;

-- Rôles de bureau : dirigeants seulement
create function admin_set_roles(p_user uuid, p_roles text[]) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'Réservé aux dirigeants'; end if;
  update club_members set roles = (select coalesce(array_agg(distinct r order by r), '{}') from unnest(p_roles) r)
   where club_id = current_club_id() and user_id = p_user;
  if not found then raise exception 'Ce compte n''est pas membre du club'; end if;
end $$;
revoke execute on function admin_set_roles(uuid, text[]) from public, anon;
grant execute on function admin_set_roles(uuid, text[]) to authenticated;

-- ---------------------------------------------------------------------------
-- Cotisations et dossiers de licence
-- ---------------------------------------------------------------------------

alter table clubs add column fees_by_staff boolean not null default true;

alter table player_licences
  add column fee_amount  numeric(8, 2) check (fee_amount is null or fee_amount >= 0),
  add column fee_method  text check (fee_method in ('especes', 'cheque', 'virement', 'carte', 'en_ligne', 'autre')),
  add column fee_paid_on date;

drop policy licences_select on player_licences;
drop policy licences_insert on player_licences;
drop policy licences_update on player_licences;
create policy licences_select on player_licences for select
  using (is_staff_of_player(player_id) or is_treasurer() or is_secretary());
create policy licences_insert on player_licences for insert
  with check (is_staff_of_player(player_id) or is_treasurer() or is_secretary());
create policy licences_update on player_licences for update
  using (is_staff_of_player(player_id) or is_treasurer() or is_secretary())
  with check (is_staff_of_player(player_id) or is_treasurer() or is_secretary());

-- Qui modifie quoi dans un dossier : la cotisation au trésorier (et à l'encadrement si le club le permet),
-- la licence et la santé à l'encadrement et au secrétariat. La note reste libre.
create function licence_guard() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_fee boolean; v_doc boolean;
begin
  if auth.uid() is null then return new; end if; -- clé secrète
  if tg_op = 'INSERT' then
    v_fee := new.fee_paid or new.fee_amount is not null or new.fee_method is not null or new.fee_paid_on is not null;
    v_doc := new.licence_ok or new.health <> 'missing';
  else
    v_fee := (new.fee_paid, new.fee_amount, new.fee_method, new.fee_paid_on)
             is distinct from (old.fee_paid, old.fee_amount, old.fee_method, old.fee_paid_on);
    v_doc := (new.licence_ok, new.health) is distinct from (old.licence_ok, old.health);
  end if;
  if v_fee and not (is_treasurer() or (is_staff_of_player(new.player_id)
                    and exists (select 1 from clubs where id = new.club_id and fees_by_staff))) then
    raise exception 'Cotisations : réservé au trésorier';
  end if;
  if v_doc and not (is_secretary() or is_staff_of_player(new.player_id)) then
    raise exception 'Licence et santé : réservé à l''encadrement et au secrétariat';
  end if;
  return new;
end $$;
create trigger player_licences_guard before insert or update on player_licences
  for each row execute function licence_guard();

-- Vue d'ensemble pour le bureau : noms et équipes, jamais la date de naissance.
create function licence_overview(p_season text)
returns table (player_id uuid, first_name text, last_name text, teams text, licence_ok boolean, fee_paid boolean,
               fee_amount numeric, fee_method text, fee_paid_on date, health health_doc, note text)
language sql stable security definer set search_path = public as $$
  select p.id, p.first_name, p.last_name,
         (select string_agg(t.short_name, ', ' order by t.sort_order)
            from team_players tp join teams t on t.id = tp.team_id where tp.player_id = p.id),
         coalesce(l.licence_ok, false), coalesce(l.fee_paid, false), l.fee_amount, l.fee_method, l.fee_paid_on,
         coalesce(l.health, 'missing'), l.note
  from players p
  left join player_licences l on l.player_id = p.id and l.season = p_season
  where p.club_id = current_club_id() and (is_treasurer() or is_secretary())
    and exists (select 1 from team_players tp where tp.player_id = p.id)
  order by p.last_name, p.first_name;
$$;
revoke execute on function licence_overview(text) from public, anon;
grant execute on function licence_overview(text) to authenticated;

-- Le trésorier lit le suivi des partenaires (montants, échéances), sans le modifier
create policy partner_private_treasurer on partner_private for select using (is_treasurer());

-- ---------------------------------------------------------------------------
-- Réglages du club et passage de saison (la table clubs ne s'écrit qu'avec la clé secrète)
-- ---------------------------------------------------------------------------

create function admin_update_club(p_name text, p_short_name text, p_motto text, p_primary text, p_accent text,
                                  p_stadium_name text, p_stadium_address text, p_stadium_access text,
                                  p_home_team text, p_fees_by_staff boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'Réservé aux dirigeants'; end if;
  if length(trim(coalesce(p_name, ''))) not between 2 and 80 then raise exception 'Nom du club : 2 à 80 caractères'; end if;
  if length(trim(coalesce(p_short_name, ''))) not between 1 and 8 then raise exception 'Nom court : 1 à 8 caractères'; end if;
  if p_primary !~ '^#[0-9a-fA-F]{6}$' or p_accent !~ '^#[0-9a-fA-F]{6}$' then
    raise exception 'Couleurs au format #RRVVBB';
  end if;
  update clubs set
    name = trim(p_name), short_name = trim(p_short_name), motto = left(trim(coalesce(p_motto, '')), 80),
    primary_color = lower(p_primary), accent_color = lower(p_accent),
    stadium_name = left(trim(coalesce(p_stadium_name, '')), 120),
    stadium_address = left(trim(coalesce(p_stadium_address, '')), 200),
    stadium_access = left(trim(coalesce(p_stadium_access, '')), 500),
    home_team_short_name = nullif(trim(coalesce(p_home_team, '')), ''),
    fees_by_staff = coalesce(p_fees_by_staff, true)
  where id = current_club_id();
end $$;
revoke execute on function admin_update_club(text, text, text, text, text, text, text, text, text, boolean) from public, anon;
grant execute on function admin_update_club(text, text, text, text, text, text, text, text, text, boolean) to authenticated;

-- Saison suivante uniquement. Les dossiers de licence repartent de zéro (ils sont rangés par saison) ;
-- vider les effectifs et l'encadrement est facultatif (les joueurs restent dans le club).
create function admin_start_season(p_season text, p_clear_rosters boolean, p_clear_staff boolean) returns void
language plpgsql security definer set search_path = public as $$
declare v_current text;
begin
  if not is_admin() then raise exception 'Réservé aux dirigeants'; end if;
  select season into v_current from clubs where id = current_club_id();
  if p_season !~ '^\d{4}-\d{4}$'
     or split_part(p_season, '-', 1)::int <> split_part(v_current, '-', 1)::int + 1
     or split_part(p_season, '-', 2)::int <> split_part(p_season, '-', 1)::int + 1 then
    raise exception 'Saison suivante attendue : %', (split_part(v_current, '-', 1)::int + 1) || '-' || (split_part(v_current, '-', 1)::int + 2);
  end if;
  update clubs set season = p_season where id = current_club_id();
  if p_clear_rosters then delete from team_players where club_id = current_club_id(); end if;
  if p_clear_staff then delete from team_staff where club_id = current_club_id(); end if;
end $$;
revoke execute on function admin_start_season(text, boolean, boolean) from public, anon;
grant execute on function admin_start_season(text, boolean, boolean) to authenticated;

-- ---------------------------------------------------------------------------
-- Journal des actions sensibles : écrit par des déclencheurs, lu par les dirigeants, jamais modifié.
-- ---------------------------------------------------------------------------

create table audit_log (
  id bigint generated always as identity primary key,
  club_id uuid not null default current_club_id() references clubs (id) on delete cascade,
  at timestamptz not null default now(),
  actor_id uuid references profiles (id) on delete set null,
  action text not null,
  summary text not null,
  details jsonb not null default '{}'
);
create index audit_log_club_at_idx on audit_log (club_id, at desc);
alter table audit_log enable row level security;
create policy club_scope on audit_log as restrictive for all
  using (club_id = (select current_club_id())) with check (club_id = (select current_club_id()));
create policy audit_log_select on audit_log for select using (is_admin());
-- Ni insertion, ni modification, ni suppression par les comptes : seules les fonctions ci-dessous écrivent.

-- Écriture d'une ligne. Ignorée si le club disparaît (suppression en cascade). Fonction interne.
create function audit(p_club uuid, p_action text, p_summary text, p_details jsonb default '{}') returns void
language plpgsql security definer set search_path = public as $$
begin
  insert into audit_log (club_id, actor_id, action, summary, details)
  select p_club, (select id from profiles where id = auth.uid()), p_action, p_summary, coalesce(p_details, '{}')
  where exists (select 1 from clubs where id = p_club);
end $$;
revoke execute on function audit(uuid, text, text, jsonb) from public, anon, authenticated;

create function person_name(p_user uuid) returns text
language sql stable security definer set search_path = public as $$
  select coalesce((select trim(first_name || ' ' || last_name) from profiles where id = p_user), 'Compte supprimé');
$$;
revoke execute on function person_name(uuid) from public, anon, authenticated;

create function audit_club_members() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_who text := person_name(new.user_id);
  v_label jsonb := '{"pending": "en attente", "active": "validé", "rejected": "refusé"}';
begin
  if new.status is distinct from old.status then
    perform audit(new.club_id, 'membre.statut',
      format('Compte de %s : %s → %s', v_who, v_label ->> old.status::text, v_label ->> new.status::text),
      jsonb_build_object('user_id', new.user_id));
  end if;
  if new.is_admin is distinct from old.is_admin then
    perform audit(new.club_id, 'membre.dirigeant',
      case when new.is_admin then v_who || ' devient dirigeant' else v_who || ' n''est plus dirigeant' end,
      jsonb_build_object('user_id', new.user_id));
  end if;
  if new.roles is distinct from old.roles then
    perform audit(new.club_id, 'membre.bureau',
      format('Bureau, %s : %s', v_who,
        coalesce(nullif(array_to_string(array(select case r when 'tresorier' then 'trésorier' when 'secretaire' then 'secrétaire' end
                                               from unnest(new.roles) r), ', '), ''), 'aucun rôle')),
      jsonb_build_object('user_id', new.user_id, 'roles', new.roles));
  end if;
  return null;
end $$;
create trigger club_members_audit after update on club_members
  for each row execute function audit_club_members();

create function audit_team_staff() returns trigger
language plpgsql security definer set search_path = public as $$
declare r team_staff; v_team text;
begin
  if tg_op = 'DELETE' then r := old; else r := new; end if;
  select short_name into v_team from teams where id = r.team_id;
  perform audit(r.club_id, 'encadrement',
    format('%s %s l''encadrement de %s', person_name(r.user_id),
           case when tg_op = 'INSERT' then 'rejoint' else 'quitte' end, coalesce(v_team, 'une équipe supprimée')),
    jsonb_build_object('user_id', r.user_id, 'team_id', r.team_id));
  return null;
end $$;
create trigger team_staff_audit after insert or delete on team_staff
  for each row execute function audit_team_staff();

create function audit_guardians() returns trigger
language plpgsql security definer set search_path = public as $$
declare r guardians; v_player text;
begin
  if tg_op = 'DELETE' then r := old; else r := new; end if;
  select trim(first_name || ' ' || last_name) into v_player from players where id = r.player_id;
  perform audit(r.club_id, 'rattachement',
    format('%s %s parent de %s', person_name(r.user_id),
           case when tg_op = 'INSERT' then 'rattaché comme' else 'n''est plus' end, coalesce(v_player, 'un joueur supprimé')),
    jsonb_build_object('user_id', r.user_id, 'player_id', r.player_id));
  return null;
end $$;
create trigger guardians_audit after insert or delete on guardians
  for each row execute function audit_guardians();

create function audit_field_closures() returns trigger
language plpgsql security definer set search_path = public as $$
declare r field_closures;
begin
  if tg_op = 'DELETE' then r := old; else r := new; end if;
  perform audit(r.club_id, 'terrain',
    case when tg_op = 'INSERT' then format('Terrains fermés le %s : %s', to_char(r.day, 'DD/MM/YYYY'), r.reason)
         else format('Terrains rouverts le %s', to_char(r.day, 'DD/MM/YYYY')) end,
    jsonb_build_object('day', r.day));
  return null;
end $$;
create trigger field_closures_audit after insert or delete on field_closures
  for each row execute function audit_field_closures();

create function audit_messages() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform audit(new.club_id, 'annonce', 'Annonce à tout le club : ' || new.title, jsonb_build_object('message_id', new.id));
  return null;
end $$;
create trigger messages_audit after insert on messages
  for each row when (new.team_id is null) execute function audit_messages();

create function audit_clubs() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.season is distinct from old.season then
    perform audit(new.id, 'saison', format('Passage de la saison %s à %s', old.season, new.season));
  end if;
  if (new.name, new.short_name, new.motto, new.primary_color, new.accent_color, new.stadium_name, new.stadium_address,
      new.stadium_access, new.home_team_short_name, new.fees_by_staff)
     is distinct from
     (old.name, old.short_name, old.motto, old.primary_color, old.accent_color, old.stadium_name, old.stadium_address,
      old.stadium_access, old.home_team_short_name, old.fees_by_staff) then
    perform audit(new.id, 'reglages', 'Réglages du club modifiés');
  end if;
  return null;
end $$;
create trigger clubs_audit after update on clubs
  for each row execute function audit_clubs();

create function audit_licences() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_player text; v_method jsonb := '{"especes": "espèces", "cheque": "chèque", "virement": "virement", "carte": "carte", "en_ligne": "en ligne", "autre": "autre"}';
begin
  if tg_op = 'UPDATE' and (new.fee_paid, new.fee_amount, new.fee_method, new.fee_paid_on)
                          is not distinct from (old.fee_paid, old.fee_amount, old.fee_method, old.fee_paid_on) then
    return null;
  end if;
  if tg_op = 'INSERT' and not new.fee_paid and new.fee_amount is null then return null; end if;
  select trim(first_name || ' ' || last_name) into v_player from players where id = new.player_id;
  perform audit(new.club_id, 'cotisation',
    format('Cotisation %s de %s : %s', new.season, v_player,
      case when new.fee_paid then 'payée' else 'non payée' end
      || coalesce(' · ' || to_char(new.fee_amount, 'FM999990.00') || ' €', '')
      || coalesce(' · ' || (v_method ->> new.fee_method), '')),
    jsonb_build_object('player_id', new.player_id, 'season', new.season));
  return null;
end $$;
create trigger player_licences_audit after insert or update on player_licences
  for each row execute function audit_licences();

create function audit_players_account() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform audit(new.club_id, 'rattachement',
    case when new.user_id is null
         then format('Le joueur %s n''est plus rattaché à %s', trim(new.first_name || ' ' || new.last_name), person_name(old.user_id))
         else format('Le joueur %s est rattaché au compte de %s', trim(new.first_name || ' ' || new.last_name), person_name(new.user_id)) end,
    jsonb_build_object('player_id', new.id, 'user_id', coalesce(new.user_id, old.user_id)));
  return null;
end $$;
create trigger players_account_audit after update of user_id on players
  for each row when (new.user_id is distinct from old.user_id) execute function audit_players_account();
