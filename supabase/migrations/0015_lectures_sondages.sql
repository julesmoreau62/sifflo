-- =====================================================================
-- SIFFLO · accusés de lecture des messages et annonces, sondages.
-- =====================================================================

-- Destinataires d'une diffusion : l'équipe (selon le public visé) ou tout le club,
-- comptes validés seulement. Usage interne (fonctions ci-dessous).
create or replace function audience_users(p_team uuid, p_audience msg_audience)
returns table (user_id uuid)
language sql stable security definer set search_path = public as $$
  select a.user_id from team_audience(p_team, p_audience, false) a where p_team is not null
  union
  select pr.id from profiles pr where p_team is null and pr.status = 'active';
$$;

-- ---------------------------------------------------------------------
-- Accusés de lecture
-- ---------------------------------------------------------------------

alter table messages add column reminded_at timestamptz; -- dernière relance des non-lecteurs

create table message_reads (
  message_id uuid not null references messages (id) on delete cascade,
  user_id    uuid not null references profiles (id) on delete cascade,
  read_at    timestamptz not null default now(),
  primary key (message_id, user_id)
);
alter table message_reads enable row level security;

-- Qui gère un message : l'encadrement de l'équipe, les dirigeants pour une annonce au club
create or replace function can_manage_message(p_message uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from messages m where m.id = p_message
                 and (is_admin() or (m.team_id is not null and is_staff(m.team_id))));
$$;

-- Je marque comme lu un message que je peux voir (la RLS de messages filtre la sous-requête)
create policy reads_insert on message_reads for insert with check (
  user_id = auth.uid() and exists (select 1 from messages m where m.id = message_id));
create policy reads_select on message_reads for select using (
  user_id = auth.uid() or can_manage_message(message_id));

-- Suivi des lectures d'un message (encadrement / dirigeants) : noms « Prénom N. »
create or replace function message_read_status(p_message uuid)
returns table (user_id uuid, display_name text, read_at timestamptz)
language sql stable security definer set search_path = public as $$
  select a.user_id, trim(pr.first_name || ' ' || left(pr.last_name, 1) || '.'), r.read_at
  from messages m
  cross join lateral audience_users(m.team_id, m.audience) a
  join profiles pr on pr.id = a.user_id
  left join message_reads r on r.message_id = m.id and r.user_id = a.user_id
  where m.id = p_message and can_manage_message(p_message)
    and a.user_id is distinct from m.author_id
  order by r.read_at is not null, pr.first_name, pr.last_name;
$$;

-- Compteurs pour une liste de messages (seulement ceux que je gère)
create or replace function message_read_counts(p_ids uuid[])
returns table (message_id uuid, recipients bigint, readers bigint)
language sql stable security definer set search_path = public as $$
  select m.id, count(a.user_id), count(r.user_id)
  from messages m
  cross join lateral audience_users(m.team_id, m.audience) a
  left join message_reads r on r.message_id = m.id and r.user_id = a.user_id
  where m.id = any (p_ids) and can_manage_message(m.id)
    and a.user_id is distinct from m.author_id
  group by m.id;
$$;

-- Relance des non-lecteurs : une fois toutes les 12 h au plus. Renvoie les comptes à prévenir.
create or replace function message_remind(p_message uuid)
returns table (user_id uuid)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
begin
  if not can_manage_message(p_message) then
    raise exception 'Réservé à l''encadrement';
  end if;
  update messages set reminded_at = now()
  where id = p_message and (reminded_at is null or reminded_at < now() - interval '12 hours');
  if not found then
    return;
  end if;
  return query
  select s.user_id from message_read_status(p_message) s where s.read_at is null;
end $$;

-- ---------------------------------------------------------------------
-- Sondages : une question, des choix, une réponse par compte (modifiable)
-- ---------------------------------------------------------------------

create table polls (
  id          uuid primary key default gen_random_uuid(),
  team_id     uuid references teams (id) on delete cascade, -- null = tout le club
  audience    msg_audience not null default 'all',
  question    text not null check (length(question) between 3 and 200),
  details     text check (details is null or length(details) <= 1000),
  multiple    boolean not null default false,  -- plusieurs choix possibles
  allow_comment boolean not null default false, -- précision libre (taille par enfant…)
  closes_at   timestamptz,
  reminded_at timestamptz,
  created_by  uuid references profiles (id) on delete set null,
  created_at  timestamptz not null default now()
);
create index on polls (team_id, created_at desc);

create table poll_options (
  id       uuid primary key default gen_random_uuid(),
  poll_id  uuid not null references polls (id) on delete cascade,
  label    text not null check (length(label) between 1 and 80),
  position smallint not null default 0
);
create index on poll_options (poll_id, position);

create table poll_votes (
  poll_id   uuid not null references polls (id) on delete cascade,
  option_id uuid not null references poll_options (id) on delete cascade,
  user_id   uuid not null references profiles (id) on delete cascade,
  primary key (poll_id, option_id, user_id)
);
create table poll_answers ( -- une ligne par répondant : date et précision libre
  poll_id     uuid not null references polls (id) on delete cascade,
  user_id     uuid not null references profiles (id) on delete cascade,
  comment     text check (comment is null or length(comment) <= 200),
  answered_at timestamptz not null default now(),
  primary key (poll_id, user_id)
);

-- Visibilité calculée sur les colonnes du sondage (pas de relecture de la table :
-- un INSERT … RETURNING ne voit pas encore la nouvelle ligne)
create or replace function poll_visible(p_team uuid, p_audience msg_audience) returns boolean
language sql stable security definer set search_path = public as $$
  select (p_team is null and is_active())
      or (p_team is not null and (
            is_staff(p_team)
            or (p_audience in ('all', 'parents') and is_parent_in_team(p_team))
            or (p_audience in ('all', 'players') and is_player_in_team(p_team))));
$$;

create or replace function poll_manager(p_team uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select (p_team is null and is_admin()) or (p_team is not null and is_staff(p_team));
$$;

create or replace function can_see_poll(p_poll uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from polls p where p.id = p_poll and poll_visible(p.team_id, p.audience));
$$;

create or replace function can_manage_poll(p_poll uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from polls p where p.id = p_poll and poll_manager(p.team_id));
$$;

alter table polls enable row level security;
alter table poll_options enable row level security;
alter table poll_votes enable row level security;
alter table poll_answers enable row level security;

create policy polls_select on polls for select using (poll_visible(team_id, audience));
create policy polls_insert on polls for insert with check (created_by = auth.uid() and poll_manager(team_id));
create policy polls_update on polls for update using (poll_manager(team_id)) with check (poll_manager(team_id));
create policy polls_delete on polls for delete using (poll_manager(team_id));

create policy options_select on poll_options for select using (can_see_poll(poll_id));
create policy options_write on poll_options for all using (can_manage_poll(poll_id)) with check (can_manage_poll(poll_id));

-- Votes : chacun voit les siens, l'encadrement voit tout ; écriture par poll_vote() seulement
create policy votes_select on poll_votes for select using (user_id = auth.uid() or can_manage_poll(poll_id));
create policy answers_select on poll_answers for select using (user_id = auth.uid() or can_manage_poll(poll_id));

-- Répondre (ou changer sa réponse) tant que le sondage est ouvert
create or replace function poll_vote(p_poll uuid, p_options uuid[], p_comment text default null)
returns void
language plpgsql security definer set search_path = public as $$
declare v_poll polls%rowtype; v_n int;
begin
  select * into v_poll from polls where id = p_poll;
  if not found or not can_see_poll(p_poll) then
    raise exception 'Sondage introuvable';
  end if;
  if v_poll.closes_at is not null and now() >= v_poll.closes_at then
    raise exception 'Ce sondage est clos';
  end if;
  select count(distinct o.id) into v_n from poll_options o where o.poll_id = p_poll and o.id = any (p_options);
  if v_n = 0 or v_n <> coalesce(array_length(p_options, 1), 0) then
    raise exception 'Choix invalide';
  end if;
  if v_n > 1 and not v_poll.multiple then
    raise exception 'Un seul choix possible';
  end if;
  delete from poll_votes where poll_id = p_poll and user_id = auth.uid();
  insert into poll_votes (poll_id, option_id, user_id) select p_poll, unnest(p_options), auth.uid();
  insert into poll_answers (poll_id, user_id, comment)
  values (p_poll, auth.uid(), case when v_poll.allow_comment then nullif(left(trim(p_comment), 200), '') end)
  on conflict (poll_id, user_id) do update set comment = excluded.comment, answered_at = now();
end $$;

-- Résultats agrégés, visibles de ceux qui voient le sondage
create or replace function poll_results(p_poll uuid)
returns table (option_id uuid, label text, votes bigint, mine boolean)
language sql stable security definer set search_path = public as $$
  select o.id, o.label, count(v.user_id), bool_or(v.user_id = auth.uid()) is true
  from poll_options o left join poll_votes v on v.option_id = o.id
  where o.poll_id = p_poll and can_see_poll(p_poll)
  group by o.id, o.label, o.position
  order by o.position;
$$;

-- Réponses détaillées et personnes sans réponse (encadrement / dirigeants)
create or replace function poll_responses(p_poll uuid)
returns table (user_id uuid, display_name text, choices text, comment text, answered_at timestamptz)
language sql stable security definer set search_path = public as $$
  select a.user_id, trim(pr.first_name || ' ' || left(pr.last_name, 1) || '.'),
         (select string_agg(o.label, ', ' order by o.position)
            from poll_votes v join poll_options o on o.id = v.option_id
           where v.poll_id = p.id and v.user_id = a.user_id),
         ans.comment, ans.answered_at
  from polls p
  cross join lateral audience_users(p.team_id, p.audience) a
  join profiles pr on pr.id = a.user_id
  left join poll_answers ans on ans.poll_id = p.id and ans.user_id = a.user_id
  where p.id = p_poll and can_manage_poll(p_poll)
  order by ans.answered_at is not null, pr.first_name, pr.last_name;
$$;

-- Relance des personnes sans réponse : sondage ouvert, une fois toutes les 12 h au plus
create or replace function poll_remind(p_poll uuid)
returns table (user_id uuid)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
begin
  if not can_manage_poll(p_poll) then
    raise exception 'Réservé à l''encadrement';
  end if;
  update polls set reminded_at = now()
  where id = p_poll and (closes_at is null or closes_at > now())
    and (reminded_at is null or reminded_at < now() - interval '12 hours');
  if not found then
    return;
  end if;
  return query
  select r.user_id from poll_responses(p_poll) r where r.answered_at is null and r.user_id is distinct from auth.uid();
end $$;

revoke execute on function audience_users(uuid, msg_audience) from public, anon, authenticated;
revoke execute on function message_read_status(uuid) from public, anon;
revoke execute on function message_read_counts(uuid[]) from public, anon;
revoke execute on function message_remind(uuid) from public, anon;
revoke execute on function poll_vote(uuid, uuid[], text) from public, anon;
revoke execute on function poll_results(uuid) from public, anon;
revoke execute on function poll_responses(uuid) from public, anon;
revoke execute on function poll_remind(uuid) from public, anon;
grant execute on function message_read_status(uuid) to authenticated;
grant execute on function message_read_counts(uuid[]) to authenticated;
grant execute on function message_remind(uuid) to authenticated;
grant execute on function poll_vote(uuid, uuid[], text) to authenticated;
grant execute on function poll_results(uuid) to authenticated;
grant execute on function poll_responses(uuid) to authenticated;
grant execute on function poll_remind(uuid) to authenticated;
-- can_manage_message, poll_visible, poll_manager, can_see_poll, can_manage_poll :
-- appelées par la RLS, ne renvoient qu'un booléen
