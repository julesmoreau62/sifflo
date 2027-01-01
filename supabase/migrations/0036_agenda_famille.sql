-- Agenda familial : un lien d'abonnement privé par compte et par club.
-- Il regroupe les matchs et les entraînements des équipes de ses enfants (et des siennes
-- s'il joue ou encadre), avec l'heure et le lieu du rendez-vous des convocations publiées
-- où l'un d'eux est convoqué. Les applis Agenda lisent le lien sans session : le jeton
-- identifie le compte, la fonction family_calendar() ne répond que dans le club du jeton
-- et tant que le compte y est validé. Renouveler le lien (supprimer puis recréer) coupe l'ancien.

create table calendar_feeds (
  club_id    uuid not null default current_club_id() references clubs (id) on delete cascade,
  user_id    uuid not null default auth.uid() references profiles (id) on delete cascade,
  token      text not null default replace(gen_random_uuid()::text, '-', '') check (token ~ '^[0-9a-f]{32}$'),
  created_at timestamptz not null default now(),
  primary key (club_id, user_id),
  unique (token)
);

alter table calendar_feeds enable row level security;
create policy club_scope on calendar_feeds as restrictive for all
  using (club_id = (select current_club_id()))
  with check (club_id = (select current_club_id()));
create policy calendar_feeds_select on calendar_feeds for select using (user_id = auth.uid() and is_active());
create policy calendar_feeds_insert on calendar_feeds for insert with check (user_id = auth.uid() and is_active());
create policy calendar_feeds_delete on calendar_feeds for delete using (user_id = auth.uid());

-- Contenu de l'agenda d'un jeton : { matches: [...], trainings: [...] }, ou null si le jeton
-- est inconnu, d'un autre club, ou si son compte n'est plus validé dans le club.
-- Seuls les prénoms des enfants du compte apparaissent (jamais ceux des autres joueurs).
create function family_calendar(p_token text)
returns jsonb
language sql stable security definer set search_path = public as $$
  with owner as (
    select f.user_id from calendar_feeds f
    join club_members cm on cm.club_id = f.club_id and cm.user_id = f.user_id and cm.status = 'active'
    where f.token = p_token and f.club_id = current_club_id()
  ),
  kids as (
    select p.id, p.first_name from players p join owner o on p.user_id = o.user_id
    where p.club_id = current_club_id()
    union
    select p.id, p.first_name from guardians g join owner o on g.user_id = o.user_id join players p on p.id = g.player_id
    where g.club_id = current_club_id()
  ),
  my_teams as (
    select tp.team_id from team_players tp where tp.player_id in (select id from kids) and tp.club_id = current_club_id()
    union
    select ts.team_id from team_staff ts join owner o on ts.user_id = o.user_id where ts.club_id = current_club_id()
  ),
  ms as (
    select m.*, t.name as team_name, t.short_name as team_short,
           c.meet_at, c.meet_place,
           (select string_agg(k.first_name, ', ' order by k.first_name)
              from convocation_players cp join kids k on k.id = cp.player_id
             where cp.convocation_id = c.id and cp.response <> 'absent') as convoked
    from matches m
    join teams t on t.id = m.team_id
    left join convocations c on c.match_id = m.id and c.published
    where m.club_id = current_club_id() and m.team_id in (select team_id from my_teams)
      and m.kickoff >= now() - interval '60 days'
    order by m.kickoff
    limit 500
  ),
  trs as (
    select tr.id, tr.starts_at, tr.ends_at, tr.place, tr.cancelled, t.short_name as team_short
    from trainings tr join teams t on t.id = tr.team_id
    where tr.club_id = current_club_id() and tr.team_id in (select team_id from my_teams)
      and tr.starts_at >= now() - interval '60 days'
    order by tr.starts_at
    limit 500
  )
  select case when exists (select 1 from owner) then jsonb_build_object(
    'matches', coalesce((select jsonb_agg(jsonb_build_object(
        'id', id, 'kind', kind, 'opponent', opponent, 'is_home', is_home, 'kickoff', kickoff, 'ends_at', ends_at,
        'time_tbc', time_tbc, 'venue', venue, 'address', address, 'competition', competition, 'status', status,
        'score_for', score_for, 'score_against', score_against, 'team_name', team_name, 'team_short', team_short,
        'meet_at', case when convoked is not null then meet_at end,
        'meet_place', case when convoked is not null then meet_place end,
        'convoked', convoked) order by kickoff) from ms), '[]'::jsonb),
    'trainings', coalesce((select jsonb_agg(to_jsonb(trs) order by trs.starts_at) from trs), '[]'::jsonb)
  ) end;
$$;

revoke execute on function family_calendar(text) from public;
grant execute on function family_calendar(text) to anon, authenticated;
