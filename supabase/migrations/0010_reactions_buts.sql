-- ---------------------------------------------------------------------
-- Réactions aux buts du club pendant et après le direct
-- Un compte validé peut poser chaque réaction une fois par but.
-- Les compteurs sont publics, on ne voit pas qui a réagi.
-- ---------------------------------------------------------------------

create table goal_reactions (
  event_id   uuid not null references match_events (id) on delete cascade,
  user_id    uuid not null references profiles (id) on delete cascade,
  reaction   text not null check (reaction in ('clap', 'fire', 'muscle', 'heart')),
  created_at timestamptz not null default now(),
  primary key (event_id, user_id, reaction)
);
create index on goal_reactions (user_id);

-- Seuls les buts marqués pour le club, sur un match en direct ou joué
create or replace function goal_reactable(p_event uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from match_events e join matches m on m.id = e.match_id
    where e.id = p_event and e.side = 'club'
      and e.kind in ('goal', 'penalty_goal', 'own_goal')
      and m.status in ('live', 'played'));
$$;

-- Compteurs d'un match : par but et par réaction, avec « la mienne »
create or replace function goal_reaction_counts(p_match uuid)
returns table (event_id uuid, reaction text, total bigint, mine boolean)
language sql stable security definer set search_path = public as $$
  select r.event_id, r.reaction, count(*), coalesce(bool_or(r.user_id = auth.uid()), false)
  from goal_reactions r join match_events e on e.id = r.event_id
  where e.match_id = p_match
  group by r.event_id, r.reaction;
$$;

alter table goal_reactions enable row level security;
create policy reactions_select_own on goal_reactions for select using (user_id = auth.uid());
create policy reactions_insert on goal_reactions for insert with check (
  user_id = auth.uid() and is_active() and goal_reactable(event_id));
create policy reactions_delete_own on goal_reactions for delete using (user_id = auth.uid());

revoke execute on function goal_reactable(uuid) from public, anon;
grant execute on function goal_reactable(uuid) to authenticated;
-- goal_reaction_counts : public (compteurs du direct, sans identité).
