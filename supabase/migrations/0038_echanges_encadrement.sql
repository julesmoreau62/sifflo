-- Échanges privés entre une famille et l'encadrement d'une équipe, à propos d'un joueur.
-- Côté famille : les parents du joueur (guardians) et le joueur lui-même s'il est majeur.
-- Un mineur n'y participe jamais, même avec son propre compte : pas d'échange privé entre
-- un adulte et un enfant, ce sont ses parents qui écrivent et lisent.
-- Côté club : l'encadrement de l'équipe (team_staff), validé dans le club. Les dirigeants qui
-- n'encadrent pas l'équipe ne lisent pas ces échanges.
-- Écriture uniquement par les fonctions open_staff_thread / post_staff_message (fil et premier
-- message ensemble, contrôle des deux côtés) ; rien n'est modifiable ni effaçable après coup.

create table staff_threads (
  id              uuid primary key default gen_random_uuid(),
  club_id         uuid not null default current_club_id() references clubs (id) on delete cascade,
  team_id         uuid not null,
  player_id       uuid not null,
  subject         text not null check (char_length(btrim(subject)) between 1 and 120),
  created_by      uuid references profiles (id) on delete set null,
  created_at      timestamptz not null default now(),
  last_message_at timestamptz not null default now(),
  unique (club_id, id),
  constraint staff_threads_team_id_fkey foreign key (club_id, team_id) references teams (club_id, id) on delete cascade,
  constraint staff_threads_player_id_fkey foreign key (club_id, player_id) references players (club_id, id) on delete cascade
);
create index on staff_threads (club_id);
create index on staff_threads (team_id, last_message_at desc);
create index on staff_threads (player_id);

create table staff_thread_messages (
  id         uuid primary key default gen_random_uuid(),
  club_id    uuid not null default current_club_id() references clubs (id) on delete cascade,
  thread_id  uuid not null,
  author_id  uuid references profiles (id) on delete set null,
  body       text not null check (char_length(btrim(body)) between 1 and 2000),
  created_at timestamptz not null default now(),
  constraint staff_thread_messages_thread_id_fkey foreign key (club_id, thread_id) references staff_threads (club_id, id) on delete cascade
);
create index on staff_thread_messages (club_id);
create index on staff_thread_messages (thread_id, created_at);

create table staff_thread_reads (
  club_id   uuid not null default current_club_id() references clubs (id) on delete cascade,
  thread_id uuid not null,
  user_id   uuid not null references profiles (id) on delete cascade,
  read_at   timestamptz not null default now(),
  primary key (thread_id, user_id),
  constraint staff_thread_reads_thread_id_fkey foreign key (club_id, thread_id) references staff_threads (club_id, id) on delete cascade
);
create index on staff_thread_reads (club_id);

-- Côté famille d'un joueur : parent, ou le joueur lui-même s'il est majeur.
create function is_thread_family(p_player uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select is_active() and (
    exists (select 1 from guardians g where g.player_id = p_player and g.user_id = auth.uid() and g.club_id = current_club_id())
    or exists (select 1 from players p where p.id = p_player and p.user_id = auth.uid() and p.club_id = current_club_id()
               and not is_minor(p.birth_date)));
$$;

-- Côté club : éducateur de l'équipe (un dirigeant qui n'encadre pas l'équipe n'y a pas accès).
create function is_team_coach(p_team uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select is_active() and exists (
    select 1 from team_staff ts where ts.team_id = p_team and ts.user_id = auth.uid() and ts.club_id = current_club_id());
$$;

create function can_see_staff_thread(p_thread uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from staff_threads t
                 where t.id = p_thread and t.club_id = current_club_id()
                   and (is_team_coach(t.team_id) or is_thread_family(t.player_id)));
$$;

alter table staff_threads enable row level security;
alter table staff_thread_messages enable row level security;
alter table staff_thread_reads enable row level security;
create policy club_scope on staff_threads as restrictive for all
  using (club_id = (select current_club_id())) with check (club_id = (select current_club_id()));
create policy club_scope on staff_thread_messages as restrictive for all
  using (club_id = (select current_club_id())) with check (club_id = (select current_club_id()));
create policy club_scope on staff_thread_reads as restrictive for all
  using (club_id = (select current_club_id())) with check (club_id = (select current_club_id()));
create policy staff_threads_select on staff_threads for select
  using (is_team_coach(team_id) or is_thread_family(player_id));
create policy staff_thread_messages_select on staff_thread_messages for select
  using (can_see_staff_thread(thread_id));
create policy staff_thread_reads_select on staff_thread_reads for select
  using (user_id = auth.uid());

-- Ouvre un échange avec son premier message. Par la famille (pour son enfant ou pour soi s'il est
-- majeur) ou par l'encadrement de l'équipe ; le joueur doit être dans l'effectif de l'équipe.
create function open_staff_thread(p_team uuid, p_player uuid, p_subject text, p_body text) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  if not exists (select 1 from team_players tp where tp.team_id = p_team and tp.player_id = p_player and tp.club_id = current_club_id()) then
    raise exception 'Ce joueur n''est pas dans l''effectif de l''équipe';
  end if;
  if not (is_team_coach(p_team) or is_thread_family(p_player)) then
    raise exception 'Réservé aux parents du joueur et à l''encadrement de l''équipe';
  end if;
  if not exists (select 1 from team_staff ts where ts.team_id = p_team and ts.club_id = current_club_id()) then
    raise exception 'Cette équipe n''a pas encore d''éducateur dans l''appli';
  end if;
  insert into staff_threads (team_id, player_id, subject, created_by)
  values (p_team, p_player, btrim(p_subject), auth.uid()) returning id into v_id;
  insert into staff_thread_messages (thread_id, author_id, body) values (v_id, auth.uid(), btrim(p_body));
  insert into staff_thread_reads (thread_id, user_id) values (v_id, auth.uid());
  return v_id;
end;
$$;

-- Répond dans un échange qu'on peut lire.
create function post_staff_message(p_thread uuid, p_body text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not can_see_staff_thread(p_thread) then
    raise exception 'Échange introuvable';
  end if;
  insert into staff_thread_messages (thread_id, author_id, body) values (p_thread, auth.uid(), btrim(p_body));
  update staff_threads set last_message_at = now() where id = p_thread;
  insert into staff_thread_reads (thread_id, user_id) values (p_thread, auth.uid())
  on conflict (thread_id, user_id) do update set read_at = now();
end;
$$;

-- « Lu » : l'échange a été ouvert après son dernier message.
create function mark_staff_thread_read(p_thread uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not can_see_staff_thread(p_thread) then return; end if;
  insert into staff_thread_reads (thread_id, user_id) values (p_thread, auth.uid())
  on conflict (thread_id, user_id) do update set read_at = now();
end;
$$;

-- Comptes à prévenir d'un nouveau message (tous sauf l'auteur) : encadrement validé de l'équipe,
-- parents validés, joueur majeur validé. Pour l'appli (clé secrète), après l'écriture.
create function staff_thread_audience(p_thread uuid) returns table (user_id uuid)
language sql stable security definer set search_path = public as $$
  select ts.user_id from staff_threads t join team_staff ts on ts.team_id = t.team_id
  join club_members cm on cm.club_id = t.club_id and cm.user_id = ts.user_id and cm.status = 'active'
  where t.id = p_thread
  union
  select g.user_id from staff_threads t join guardians g on g.player_id = t.player_id
  join club_members cm on cm.club_id = t.club_id and cm.user_id = g.user_id and cm.status = 'active'
  where t.id = p_thread
  union
  select p.user_id from staff_threads t join players p on p.id = t.player_id
  join club_members cm on cm.club_id = t.club_id and cm.user_id = p.user_id and cm.status = 'active'
  where t.id = p_thread and p.user_id is not null and not is_minor(p.birth_date);
$$;

-- Les prédicats servent aux règles d'accès, évaluées aussi pour un visiteur (elles renvoient faux).
revoke execute on function open_staff_thread(uuid, uuid, text, text), post_staff_message(uuid, text), mark_staff_thread_read(uuid) from public, anon;
grant execute on function open_staff_thread(uuid, uuid, text, text), post_staff_message(uuid, text), mark_staff_thread_read(uuid) to authenticated;
revoke execute on function staff_thread_audience(uuid) from public, anon, authenticated;
grant execute on function staff_thread_audience(uuid) to service_role;
