-- Relance automatique des convocations sans réponse.
-- La tâche planifiée du soir (18 h à Paris) relance une seule fois les familles des convoqués
-- qui n'ont pas répondu, pour les matchs et plateaux du lendemain et du surlendemain.
-- Pas de relance dans les 6 h qui suivent la convocation (publication ou ajout du joueur).

alter table convocations add column published_at timestamptz;
update convocations set published_at = created_at where published;

create or replace function convocation_published_at() returns trigger
language plpgsql set search_path = public as $$
begin
  if new.published and new.published_at is null then
    new.published_at := now();
  end if;
  return new;
end $$;

create trigger convocations_published_at before insert or update of published on convocations
  for each row execute function convocation_published_at();

alter table convocation_players
  add column added_at    timestamptz not null default now(),
  add column reminded_at timestamptz;

-- Réservée à la tâche planifiée (clé secrète) : choisit les convoqués à relancer, les marque
-- comme relancés et renvoie une ligne par compte à prévenir (parent, ou le joueur lui-même).
-- Le prénom est abrégé (« Lucas M. ») : il part dans une notification.
create or replace function convocation_reminders(p_from timestamptz, p_to timestamptz)
returns table (user_id uuid, match_id uuid, player_name text)
language sql volatile security definer set search_path = public as $$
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
    returning cp.player_id, c.match_id
  )
  select distinct x.u, d.match_id, trim(p.first_name || ' ' || left(p.last_name, 1) || '.')
    from due d
    join players p on p.id = d.player_id
    join lateral (
      select p.user_id as u where p.user_id is not null
      union
      select g.user_id from guardians g where g.player_id = d.player_id
    ) x on true
    join profiles pr on pr.id = x.u and pr.status = 'active';
$$;

revoke execute on function convocation_reminders(timestamptz, timestamptz) from public, anon, authenticated;
grant execute on function convocation_reminders(timestamptz, timestamptz) to service_role;
