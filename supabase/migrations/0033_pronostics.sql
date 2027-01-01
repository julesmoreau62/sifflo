-- Pronostics : avant le coup d'envoi, un membre validé donne son score pour un match du club.
-- 3 points pour le score exact, 1 point pour le bon résultat (victoire, nul, défaite), 0 sinon.
-- Chacun ne lit que ses pronostics ; les autres ne sortent qu'en totaux (prediction_stats)
-- ou en classement à noms abrégés, réservé aux membres validés (prediction_leaderboard).
-- Pas de pronostic sur un plateau (sans score), ni une fois le match commencé, reporté ou annulé.
-- Pas de pronostic non plus sur les matchs d'une équipe où l'on joue ou que l'on encadre :
-- on ne parie pas sur un match dont on peut changer l'issue. Les parents et les dirigeants restent libres.

create table predictions (
  club_id       uuid not null default current_club_id() references clubs (id) on delete cascade,
  match_id      uuid not null,
  user_id       uuid not null references profiles (id) on delete cascade,
  -- Du point de vue du club, comme matches.score_for / score_against
  score_for     int not null check (score_for between 0 and 30),
  score_against int not null check (score_against between 0 and 30),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  primary key (match_id, user_id),
  constraint predictions_match_id_fkey foreign key (club_id, match_id) references matches (club_id, id) on delete cascade
);
create index on predictions (user_id);
create trigger predictions_touch before update on predictions for each row execute function touch_updated_at();

-- Pronostic ouvert : match du club de la requête, programmé, pas encore commencé.
create function prediction_open(p_match uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from matches
                 where id = p_match and club_id = current_club_id()
                   and kind = 'match' and status = 'scheduled' and kickoff > now());
$$;

-- Équipes du club où je suis joueur ou membre de l'encadrement : leurs matchs me sont fermés.
create function prediction_barred_teams() returns setof uuid
language sql stable security definer set search_path = public as $$
  select team_id from team_staff where club_id = current_club_id() and user_id = auth.uid()
  union
  select tp.team_id from team_players tp join players p on p.id = tp.player_id and p.club_id = tp.club_id
  where tp.club_id = current_club_id() and p.user_id = auth.uid();
$$;

-- Je peux pronostiquer ce match : ouvert, et pas celui d'une de mes équipes.
create function prediction_allowed(p_match uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select prediction_open(p_match)
     and not exists (select 1 from matches m
                     where m.id = p_match and m.team_id in (select prediction_barred_teams()));
$$;

-- Même règle que predictionPoints (src/lib/predictions.ts).
create function prediction_points(p_for int, p_against int, s_for int, s_against int) returns int
language sql immutable set search_path = public as $$
  select case
    when p_for = s_for and p_against = s_against then 3
    when sign(p_for - p_against) = sign(s_for - s_against) then 1
    else 0
  end;
$$;

alter table predictions enable row level security;
create policy club_scope on predictions as restrictive for all
  using (club_id = (select current_club_id()))
  with check (club_id = (select current_club_id()));
create policy predictions_select_own on predictions for select using (user_id = auth.uid());
create policy predictions_insert on predictions for insert
  with check (user_id = auth.uid() and is_active() and prediction_allowed(match_id));
create policy predictions_update on predictions for update
  using (user_id = auth.uid() and is_active() and prediction_allowed(match_id))
  with check (user_id = auth.uid() and is_active() and prediction_allowed(match_id));
create policy predictions_delete on predictions for delete
  using (user_id = auth.uid() and prediction_open(match_id));

-- Tendance des pronostics d'un match : des totaux, jamais d'identité. Lecture publique.
create function prediction_stats(p_match uuid)
returns table(total bigint, wins bigint, draws bigint, losses bigint)
language sql stable security definer set search_path = public as $$
  select count(*),
         count(*) filter (where score_for > score_against),
         count(*) filter (where score_for = score_against),
         count(*) filter (where score_for < score_against)
  from predictions
  where match_id = p_match and club_id = current_club_id();
$$;

-- Classement des pronostiqueurs sur les matchs joués depuis p_since : membres validés du club seulement,
-- noms abrégés, sans identifiant (is_me repère sa propre ligne).
create function prediction_leaderboard(p_since timestamptz)
returns table(display_name text, points bigint, exact bigint, played bigint, is_me boolean)
language sql stable security definer set search_path = public as $$
  select pr.first_name || ' ' || left(pr.last_name, 1) || '.',
         sum(prediction_points(p.score_for, p.score_against, m.score_for, m.score_against))::bigint,
         count(*) filter (where p.score_for = m.score_for and p.score_against = m.score_against),
         count(*),
         p.user_id = auth.uid()
  from predictions p
  join matches m on m.id = p.match_id and m.club_id = p.club_id
  join club_members cm on cm.club_id = p.club_id and cm.user_id = p.user_id and cm.status = 'active'
  join profiles pr on pr.id = p.user_id
  where p.club_id = current_club_id() and is_active()
    and m.kind = 'match' and m.status = 'played' and m.score_for is not null and m.score_against is not null
    and m.kickoff >= p_since
  group by p.user_id, pr.first_name, pr.last_name
  order by 2 desc, 3 desc, 4, 1;
$$;

revoke execute on function prediction_leaderboard(timestamptz) from public, anon;
grant execute on function prediction_leaderboard(timestamptz) to authenticated;
revoke execute on function prediction_barred_teams(), prediction_allowed(uuid) from public, anon;
grant execute on function prediction_barred_teams(), prediction_allowed(uuid) to authenticated;
grant execute on function prediction_open(uuid), prediction_points(int, int, int, int), prediction_stats(uuid) to anon, authenticated;
