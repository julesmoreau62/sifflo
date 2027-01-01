-- ---------------------------------------------------------------------
-- Terrain impraticable / arrêté municipal
-- Un dirigeant ferme les terrains pour une journée : les matchs à domicile
-- choisis sont reportés (ou annulés) et les entraînements choisis annulés,
-- en une seule opération. La fermeture garde la liste de ce qu'elle a changé
-- pour pouvoir tout rétablir en cas d'erreur.
-- ---------------------------------------------------------------------

create table field_closures (
  id            uuid primary key default gen_random_uuid(),
  day           date not null unique,                 -- journée, heure de Paris
  reason        text not null check (length(reason) between 1 and 120),
  match_status  match_status not null check (match_status in ('postponed', 'cancelled')),
  match_ids     uuid[] not null default '{}',
  training_ids  uuid[] not null default '{}',
  created_by    uuid references profiles (id) on delete set null,
  created_at    timestamptz not null default now()
);

alter table field_closures enable row level security;
-- Détail (qui, quels identifiants) réservé aux dirigeants ; écriture par les fonctions ci-dessous
create policy field_closures_select on field_closures for select using (is_admin());

-- Bandeau public : journées fermées à partir d'une date, sans identité
create or replace function field_closures_from(p_day date)
returns table (day date, reason text)
language sql stable security definer set search_path = public as $$
  select c.day, c.reason from field_closures c where c.day >= p_day order by c.day limit 7;
$$;

-- Ferme les terrains : renvoie ce qui a réellement été changé
create or replace function close_fields(
  p_day date, p_reason text, p_match_status match_status, p_matches uuid[], p_trainings uuid[])
returns table (kind text, item_id uuid, team_id uuid)
language plpgsql security definer set search_path = public as $$
declare
  v_reason text := nullif(trim(p_reason), '');
  v_m uuid[];
  v_t uuid[];
begin
  if not is_admin() then raise exception 'Réservé aux dirigeants'; end if;
  if v_reason is null or length(v_reason) > 120 then raise exception 'Motif obligatoire (120 caractères au plus)'; end if;
  if p_match_status not in ('postponed', 'cancelled') then raise exception 'Statut de match invalide'; end if;
  if p_day < (now() at time zone 'Europe/Paris')::date then raise exception 'Cette journée est passée'; end if;
  if exists (select 1 from field_closures where day = p_day) then
    raise exception 'Les terrains sont déjà fermés ce jour-là';
  end if;

  -- Seulement les matchs à domicile encore prévus ce jour-là, et les séances non annulées
  with u as (
    update matches m set status = p_match_status, score_for = null, score_against = null
     where m.id = any (coalesce(p_matches, '{}')) and m.is_home and m.status = 'scheduled'
       and (m.kickoff at time zone 'Europe/Paris')::date = p_day
    returning m.id)
  select coalesce(array_agg(u.id), '{}') into v_m from u;

  with u as (
    update trainings t set cancelled = true, cancel_reason = v_reason
     where t.id = any (coalesce(p_trainings, '{}')) and not t.cancelled
       and (t.starts_at at time zone 'Europe/Paris')::date = p_day
    returning t.id)
  select coalesce(array_agg(u.id), '{}') into v_t from u;

  if cardinality(v_m) + cardinality(v_t) = 0 then
    raise exception 'Aucun match ni entraînement à annuler ce jour-là';
  end if;

  insert into field_closures (day, reason, match_status, match_ids, training_ids, created_by)
  values (p_day, v_reason, p_match_status, v_m, v_t, auth.uid());

  return query
    select 'match', m.id, m.team_id from matches m where m.id = any (v_m)
    union all
    select 'training', t.id, t.team_id from trainings t where t.id = any (v_t);
end $$;

-- Rouvre les terrains : rétablit ce que la fermeture avait changé (et rien d'autre)
create or replace function reopen_fields(p_day date)
returns table (kind text, item_id uuid, team_id uuid)
language plpgsql security definer set search_path = public as $$
declare
  v_c field_closures;
  v_m uuid[];
  v_t uuid[];
begin
  if not is_admin() then raise exception 'Réservé aux dirigeants'; end if;
  select * into v_c from field_closures where day = p_day;
  if not found then raise exception 'Aucune fermeture ce jour-là'; end if;

  -- Un match déjà joué, rétabli ou modifié entre-temps n'est pas touché
  with u as (
    update matches m set status = 'scheduled'
     where m.id = any (v_c.match_ids) and m.status = v_c.match_status
       and (m.kickoff at time zone 'Europe/Paris')::date = p_day
       and m.kickoff > now()
    returning m.id)
  select coalesce(array_agg(u.id), '{}') into v_m from u;

  with u as (
    update trainings t set cancelled = false, cancel_reason = null
     where t.id = any (v_c.training_ids) and t.cancelled and t.cancel_reason is not distinct from v_c.reason
       and t.starts_at > now()
    returning t.id)
  select coalesce(array_agg(u.id), '{}') into v_t from u;

  delete from field_closures where id = v_c.id;

  return query
    select 'match', m.id, m.team_id from matches m where m.id = any (v_m)
    union all
    select 'training', t.id, t.team_id from trainings t where t.id = any (v_t);
end $$;

revoke execute on function close_fields(date, text, match_status, uuid[], uuid[]) from public, anon;
revoke execute on function reopen_fields(date) from public, anon;
grant execute on function close_fields(date, text, match_status, uuid[], uuid[]) to authenticated;
grant execute on function reopen_fields(date) to authenticated;
-- field_closures_from : public (bandeau de l'accueil, visible des visiteurs).
