-- Chat d'équipe, réservé aux majeurs, pour les équipes seniors et vétérans seulement.
-- Participants : l'encadrement validé de l'équipe (team_staff) et les joueurs majeurs validés de
-- l'effectif (team_players → players.user_id, not is_minor). Un mineur n'y a jamais accès, même avec
-- son propre compte ; une date de naissance inconnue compte comme mineur (is_minor).
-- Personne d'autre ne lit le chat : ni les parents, ni un dirigeant hors de l'équipe. Un dirigeant
-- ne lit un message que s'il a été signalé (team_chat_reported).
-- Lecture et écriture uniquement par fonctions ; aucune lecture directe des messages, pour que le
-- texte d'un message supprimé ne soit jamais renvoyé (il reste en base jusqu'à la purge, 12 mois,
-- pour répondre à une réquisition judiciaire).

-- ---------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------
create table team_chat_messages (
  id            uuid primary key default gen_random_uuid(),
  club_id       uuid not null default current_club_id() references clubs (id) on delete cascade,
  team_id       uuid not null,
  author_id     uuid references profiles (id) on delete set null,
  body          text not null check (char_length(btrim(body)) between 1 and 1000),
  created_at    timestamptz not null default now(),
  deleted_at    timestamptz,
  deleted_by    uuid references profiles (id) on delete set null,
  hidden_reason text check (hidden_reason is null or char_length(hidden_reason) <= 200),
  unique (club_id, id),
  constraint team_chat_messages_team_id_fkey foreign key (club_id, team_id) references teams (club_id, id) on delete cascade
);
create index team_chat_messages_team_idx on team_chat_messages (club_id, team_id, created_at desc);
create index team_chat_messages_created_idx on team_chat_messages (created_at);
create index team_chat_messages_author_idx on team_chat_messages (author_id);
create index team_chat_messages_deleted_by_idx on team_chat_messages (deleted_by);

-- État de chaque membre dans un chat : lu jusqu'à, dernière notification, notifications coupées.
create table team_chat_state (
  club_id     uuid not null default current_club_id() references clubs (id) on delete cascade,
  team_id     uuid not null,
  user_id     uuid not null references profiles (id) on delete cascade,
  read_at     timestamptz,
  notified_at timestamptz,
  muted       boolean not null default false,
  primary key (team_id, user_id),
  constraint team_chat_state_team_id_fkey foreign key (club_id, team_id) references teams (club_id, id) on delete cascade
);
create index team_chat_state_team_idx on team_chat_state (club_id, team_id);
create index team_chat_state_user_idx on team_chat_state (user_id);

create table team_chat_reports (
  id          uuid primary key default gen_random_uuid(),
  club_id     uuid not null default current_club_id() references clubs (id) on delete cascade,
  message_id  uuid not null,
  reporter_id uuid references profiles (id) on delete set null,
  reason      text check (reason is null or char_length(reason) <= 300),
  created_at  timestamptz not null default now(),
  resolved_at timestamptz,
  resolved_by uuid references profiles (id) on delete set null,
  outcome     text check (outcome in ('ok', 'hidden')),
  unique (message_id, reporter_id),
  constraint team_chat_reports_message_id_fkey foreign key (club_id, message_id) references team_chat_messages (club_id, id) on delete cascade
);
create index team_chat_reports_message_idx on team_chat_reports (club_id, message_id);
create index team_chat_reports_reporter_idx on team_chat_reports (reporter_id);
create index team_chat_reports_resolved_by_idx on team_chat_reports (resolved_by);

alter table team_chat_messages enable row level security;
alter table team_chat_state enable row level security;
alter table team_chat_reports enable row level security;
create policy club_scope on team_chat_messages as restrictive for all
  using (club_id = (select current_club_id())) with check (club_id = (select current_club_id()));
create policy club_scope on team_chat_state as restrictive for all
  using (club_id = (select current_club_id())) with check (club_id = (select current_club_id()));
create policy club_scope on team_chat_reports as restrictive for all
  using (club_id = (select current_club_id())) with check (club_id = (select current_club_id()));
-- Messages : aucune règle permissive, donc aucune lecture directe (passer par team_chat_feed).
create policy team_chat_state_select on team_chat_state for select
  using (user_id = (select auth.uid()));
create policy team_chat_reports_select on team_chat_reports for select
  using (reporter_id = (select auth.uid()));

-- ---------------------------------------------------------------------
-- Droits
-- ---------------------------------------------------------------------
-- Équipe adulte : « Senior » ou « Vétéran » dans la catégorie ou le nom, sans catégorie de jeunes (U17, U 20…).
create function is_senior_team(p_team uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from teams t
    where t.id = p_team and t.club_id = current_club_id()
      and (coalesce(t.category, '') || ' ' || t.name || ' ' || t.short_name) ~* '(s[eé]nior|v[eé]t[eé]ran)'
      and (coalesce(t.category, '') || ' ' || t.name || ' ' || t.short_name) !~* '\mu ?[0-9]');
$$;

-- Membre du chat : compte validé, équipe senior, et encadrement de l'équipe ou joueur majeur de l'effectif.
create function is_team_chat_member(p_team uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select is_active() and is_senior_team(p_team) and (
    exists (select 1 from team_staff ts
            where ts.team_id = p_team and ts.user_id = auth.uid() and ts.club_id = current_club_id())
    or exists (select 1 from team_players tp join players p on p.id = tp.player_id and p.club_id = tp.club_id
               where tp.team_id = p_team and tp.club_id = current_club_id()
                 and p.user_id = auth.uid() and not is_minor(p.birth_date)));
$$;

create function chat_author_name(p_user uuid) returns text
language sql stable security definer set search_path = public as $$
  select coalesce((select trim(first_name || ' ' || last_name) from profiles where id = p_user), 'Ancien membre');
$$;

-- ---------------------------------------------------------------------
-- Lecture
-- ---------------------------------------------------------------------
-- Les messages du chat, du plus récent au plus ancien (p_before pour « Voir plus »).
-- Le texte d'un message supprimé ou masqué n'est jamais renvoyé.
create function team_chat_feed(p_team uuid, p_before timestamptz default null, p_limit int default 100)
returns table (id uuid, author_id uuid, author_name text, body text, created_at timestamptz,
               is_deleted boolean, hidden_by_other boolean, is_mine boolean)
language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
begin
  if not is_team_chat_member(p_team) then
    raise exception 'Chat réservé aux joueurs majeurs et à l''encadrement de l''équipe';
  end if;
  return query
    select m.id, m.author_id, chat_author_name(m.author_id),
           case when m.deleted_at is null then m.body end,
           m.created_at, m.deleted_at is not null,
           m.deleted_at is not null and m.deleted_by is distinct from m.author_id,
           coalesce(m.author_id = auth.uid(), false)
    from team_chat_messages m
    where m.club_id = current_club_id() and m.team_id = p_team
      and (p_before is null or m.created_at < p_before)
    order by m.created_at desc
    limit least(greatest(coalesce(p_limit, 100), 1), 200);
end $$;

-- Mes chats d'équipe (pastille « Nouveau », liste dans Messages) : nom de l'équipe, messages non lus
-- (hors les miens et les supprimés) et date du dernier message.
create function my_team_chats()
returns table (team_id uuid, team_name text, unread int, last_message_at timestamptz)
language sql stable security definer set search_path = public as $$
  with mine as (
    select ts.team_id from team_staff ts where ts.user_id = auth.uid() and ts.club_id = current_club_id()
    union
    select tp.team_id from team_players tp join players p on p.id = tp.player_id and p.club_id = tp.club_id
    where p.user_id = auth.uid() and tp.club_id = current_club_id()
  )
  select t.id, t.name,
    (select count(*)::int from team_chat_messages m
      where m.club_id = t.club_id and m.team_id = t.id and m.deleted_at is null
        and m.author_id is distinct from auth.uid()
        and m.created_at > coalesce((select s.read_at from team_chat_state s where s.team_id = t.id and s.user_id = auth.uid()), '-infinity'::timestamptz)),
    (select max(m.created_at) from team_chat_messages m where m.club_id = t.club_id and m.team_id = t.id)
  from mine join teams t on t.id = mine.team_id and t.club_id = current_club_id()
  where is_team_chat_member(t.id)
  order by t.sort_order, t.name;
$$;

-- ---------------------------------------------------------------------
-- Écriture
-- ---------------------------------------------------------------------
create function post_team_chat(p_team uuid, p_body text) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  if not is_team_chat_member(p_team) then
    raise exception 'Chat réservé aux joueurs majeurs et à l''encadrement de l''équipe';
  end if;
  if (select count(*) from team_chat_messages
      where club_id = current_club_id() and author_id = auth.uid() and created_at > now() - interval '1 minute') >= 20 then
    raise exception 'Trop de messages d''un coup : attends une minute';
  end if;
  insert into team_chat_messages (team_id, author_id, body) values (p_team, auth.uid(), btrim(p_body))
  returning id into v_id;
  insert into team_chat_state (team_id, user_id, read_at) values (p_team, auth.uid(), now())
  on conflict (team_id, user_id) do update set read_at = now();
  return v_id;
end $$;

-- L'auteur supprime son message ; l'encadrement de l'équipe masque n'importe quel message, avec un motif.
create function delete_team_chat(p_message uuid, p_reason text default null) returns void
language plpgsql security definer set search_path = public as $$
declare m team_chat_messages; v_team text;
begin
  select * into m from team_chat_messages where id = p_message and club_id = current_club_id();
  if m.id is null or not is_team_chat_member(m.team_id) then
    raise exception 'Message introuvable';
  end if;
  if m.deleted_at is not null then return; end if;
  if m.author_id = auth.uid() then
    update team_chat_messages set deleted_at = now(), deleted_by = auth.uid() where id = m.id;
  elsif exists (select 1 from team_staff ts where ts.team_id = m.team_id and ts.user_id = auth.uid() and ts.club_id = current_club_id()) then
    update team_chat_messages
    set deleted_at = now(), deleted_by = auth.uid(),
        hidden_reason = coalesce(nullif(left(btrim(p_reason), 200), ''), 'Masqué par l''encadrement')
    where id = m.id;
    select short_name into v_team from teams where id = m.team_id;
    perform audit(m.club_id, 'chat', 'Chat ' || v_team || ' : message de ' || chat_author_name(m.author_id) || ' masqué par l''encadrement',
                  jsonb_build_object('message_id', m.id, 'team_id', m.team_id, 'reason', p_reason));
  else
    raise exception 'Seul l''auteur ou l''encadrement de l''équipe peut retirer ce message';
  end if;
end $$;

create function report_team_chat(p_message uuid, p_reason text default null) returns void
language plpgsql security definer set search_path = public as $$
declare m team_chat_messages;
begin
  select * into m from team_chat_messages where id = p_message and club_id = current_club_id();
  if m.id is null or not is_team_chat_member(m.team_id) or m.deleted_at is not null then
    raise exception 'Message introuvable';
  end if;
  if m.author_id = auth.uid() then
    raise exception 'Tu ne peux pas signaler ton propre message : supprime-le si besoin';
  end if;
  insert into team_chat_reports (message_id, reporter_id, reason)
  values (m.id, auth.uid(), nullif(left(btrim(coalesce(p_reason, '')), 300), ''))
  on conflict (message_id, reporter_id) do nothing;
end $$;

create function mark_team_chat_read(p_team uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_team_chat_member(p_team) then return; end if;
  insert into team_chat_state (team_id, user_id, read_at) values (p_team, auth.uid(), now())
  on conflict (team_id, user_id) do update set read_at = now();
end $$;

create function set_team_chat_muted(p_team uuid, p_muted boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_team_chat_member(p_team) then
    raise exception 'Chat réservé aux joueurs majeurs et à l''encadrement de l''équipe';
  end if;
  insert into team_chat_state (team_id, user_id, muted) values (p_team, auth.uid(), coalesce(p_muted, false))
  on conflict (team_id, user_id) do update set muted = coalesce(p_muted, false);
end $$;

-- ---------------------------------------------------------------------
-- Signalements (dirigeants)
-- ---------------------------------------------------------------------
-- Messages signalés et pas encore examinés : seule lecture possible d'un message hors de l'équipe.
create function team_chat_reported()
returns table (message_id uuid, team_id uuid, team_name text, author_name text, body text, created_at timestamptz,
               is_deleted boolean, reports int, reasons text[], first_reported_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
begin
  if not is_admin() then raise exception 'Réservé aux dirigeants'; end if;
  return query
    select m.id, m.team_id, t.name, chat_author_name(m.author_id), m.body, m.created_at, m.deleted_at is not null,
           count(r.id)::int, array_remove(array_agg(r.reason order by r.created_at), null), min(r.created_at)
    from team_chat_reports r
    join team_chat_messages m on m.id = r.message_id and m.club_id = r.club_id
    join teams t on t.id = m.team_id and t.club_id = m.club_id
    where r.club_id = current_club_id() and r.resolved_at is null
    group by m.id, t.name
    order by min(r.created_at);
end $$;

-- Un dirigeant classe les signalements d'un message : « rien à redire » ou masquage.
create function resolve_team_chat_report(p_message uuid, p_hide boolean) returns void
language plpgsql security definer set search_path = public as $$
declare m team_chat_messages; v_team text;
begin
  if not is_admin() then raise exception 'Réservé aux dirigeants'; end if;
  select * into m from team_chat_messages where id = p_message and club_id = current_club_id();
  if m.id is null then raise exception 'Message introuvable'; end if;
  update team_chat_reports set resolved_at = now(), resolved_by = auth.uid(),
         outcome = case when p_hide then 'hidden' else 'ok' end
  where message_id = m.id and club_id = m.club_id and resolved_at is null;
  if p_hide and m.deleted_at is null then
    update team_chat_messages set deleted_at = now(), deleted_by = auth.uid(),
           hidden_reason = 'Masqué par un dirigeant après signalement'
    where id = m.id;
  end if;
  select short_name into v_team from teams where id = m.team_id;
  perform audit(m.club_id, 'chat',
    'Chat ' || v_team || ' : signalement du message de ' || chat_author_name(m.author_id)
      || case when p_hide then ' → message masqué' else ' → rien à redire' end,
    jsonb_build_object('message_id', m.id, 'team_id', m.team_id, 'hidden', p_hide));
end $$;

-- ---------------------------------------------------------------------
-- Pour l'appli (clé secrète) et la tâche planifiée
-- ---------------------------------------------------------------------
-- Comptes à prévenir d'un nouveau message : membres du chat (sauf l'auteur et ceux qui ont coupé),
-- au plus une notification par chat toutes les 15 minutes tant qu'ils n'ont pas rouvert le chat.
-- Note l'heure de la notification pour ceux qui sont retenus.
create function team_chat_notify(p_message uuid) returns table (user_id uuid)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare m team_chat_messages;
begin
  select * into m from team_chat_messages where id = p_message;
  if m.id is null then return; end if;
  return query
  with members as (
    select ts.user_id from team_staff ts
    join club_members cm on cm.club_id = m.club_id and cm.user_id = ts.user_id and cm.status = 'active'
    where ts.team_id = m.team_id and ts.club_id = m.club_id
    union
    select p.user_id from team_players tp
    join players p on p.id = tp.player_id and p.club_id = tp.club_id
    join club_members cm on cm.club_id = m.club_id and cm.user_id = p.user_id and cm.status = 'active'
    where tp.team_id = m.team_id and tp.club_id = m.club_id and p.user_id is not null and not is_minor(p.birth_date)
  ), targets as (
    select mb.user_id from members mb
    left join team_chat_state s on s.team_id = m.team_id and s.user_id = mb.user_id
    where mb.user_id is distinct from m.author_id
      and not coalesce(s.muted, false)
      and (s.notified_at is null or s.notified_at < now() - interval '15 minutes'
           or (s.read_at is not null and s.read_at > s.notified_at))
  ), marked as (
    insert into team_chat_state as s (club_id, team_id, user_id, notified_at)
    select m.club_id, m.team_id, t.user_id, now() from targets t
    on conflict (team_id, user_id) do update set notified_at = now()
    returning s.user_id
  )
  select marked.user_id from marked;
end $$;

-- Conservation : messages (et leurs signalements) supprimés 12 mois après leur envoi.
create function purge_team_chat() returns int
language sql security definer set search_path = public as $$
  with d as (delete from team_chat_messages where created_at < now() - interval '12 months' returning 1)
  select count(*)::int from d;
$$;

revoke execute on function is_senior_team(uuid), is_team_chat_member(uuid), chat_author_name(uuid),
  team_chat_feed(uuid, timestamptz, int), my_team_chats(), post_team_chat(uuid, text),
  delete_team_chat(uuid, text), report_team_chat(uuid, text), mark_team_chat_read(uuid),
  set_team_chat_muted(uuid, boolean), team_chat_reported(), resolve_team_chat_report(uuid, boolean)
  from public, anon;
grant execute on function is_team_chat_member(uuid), team_chat_feed(uuid, timestamptz, int), my_team_chats(),
  post_team_chat(uuid, text), delete_team_chat(uuid, text), report_team_chat(uuid, text), mark_team_chat_read(uuid),
  set_team_chat_muted(uuid, boolean), team_chat_reported(), resolve_team_chat_report(uuid, boolean)
  to authenticated;
revoke execute on function team_chat_notify(uuid), purge_team_chat() from public, anon, authenticated;
grant execute on function team_chat_notify(uuid), purge_team_chat() to service_role;
