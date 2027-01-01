-- Points du bénévolat (suite de 0049) : un créneau de bénévole (buvette, table de marque…) rapporte 10 points
-- une fois commencé. Ouvert à tous, supporters compris. Même liste que KINDS dans src/lib/engagement.ts.

create or replace function activity_events(p_club uuid, p_user uuid, p_since timestamptz)
returns table(club_id uuid, user_id uuid, at timestamptz, kind text, xp int)
language sql stable security definer set search_path = public as $$
  with mine as ( -- comptes rattachés à chaque joueur
    select p.club_id, p.id as player_id, p.user_id from players p where p.user_id is not null
    union
    select g.club_id, g.player_id, g.user_id from guardians g
  )
  select * from (
    select cp.club_id, cp.responded_by, cp.responded_at, 'convocation', 10
      from convocation_players cp where cp.responded_by is not null and cp.responded_at >= p_since
    union all
    select tp.club_id, tp.responded_by, tp.responded_at, 'seance', 5
      from training_players tp where tp.responded_by is not null and tp.responded_at >= p_since
    union all
    select mn.club_id, mn.user_id, tr.starts_at, 'presence', 10
      from training_attendance ta join trainings tr on tr.id = ta.training_id
      join mine mn on mn.player_id = ta.player_id
      where ta.attended and tr.starts_at >= p_since
    union all
    select f.club_id, f.author_id, f.updated_at, 'ressenti', 10
      from match_feedback f where f.author_id is not null and f.updated_at >= p_since
    union all
    select pr.club_id, pr.user_id, pr.created_at, 'prono', 5
      from predictions pr where pr.created_at >= p_since
    union all
    select v.club_id, v.voter_id, v.created_at, 'vote', 5
      from motm_votes v where v.created_at >= p_since
    union all
    select a.club_id, a.user_id, a.answered_at, 'sondage', 5
      from poll_answers a where a.answered_at >= p_since
    union all
    select c.club_id, c.author_id, c.created_at, 'objectif', 5
      from goal_checkins c where c.author_id is not null and c.created_at >= p_since
    union all
    select mn.club_id, mn.user_id, m.kickoff, 'but', 20
      from match_events e join matches m on m.id = e.match_id
      join mine mn on mn.player_id = e.player_id
      where e.kind in ('goal', 'penalty_goal') and e.side = 'club' and m.status = 'played' and m.kickoff >= p_since
    union all
    select mn.club_id, mn.user_id, m.kickoff, 'passe', 10
      from match_events e join matches m on m.id = e.match_id
      join mine mn on mn.player_id = e.assist_player_id
      where e.side = 'club' and m.status = 'played' and m.kickoff >= p_since
    union all
    -- Encadrement : compté une fois par séance, par convocation ou par match, quel que soit le nombre de joueurs
    select ta.club_id, ta.checked_by, min(ta.checked_at), 'appel', 3
      from training_attendance ta where ta.checked_by is not null and ta.checked_at >= p_since
      group by ta.club_id, ta.checked_by, ta.training_id
    union all
    select c.club_id, c.created_by, coalesce(c.published_at, c.created_at), 'convocation_publiee', 3
      from convocations c where c.published and c.created_by is not null and coalesce(c.published_at, c.created_at) >= p_since
    union all
    select e.club_id, e.created_by, min(m.kickoff), 'direct', 5
      from match_events e join matches m on m.id = e.match_id
      where e.created_by is not null and m.kickoff >= p_since
      group by e.club_id, e.created_by, e.match_id
    union all
    -- Bénévolat (buvette, table de marque…) : compté une fois le créneau commencé, pour ne rien gagner
    -- en s'inscrivant puis en se désinscrivant
    select s.club_id, vs.user_id, s.starts_at, 'benevole', 10
      from volunteer_signups vs join volunteer_slots s on s.id = vs.slot_id
      where s.starts_at >= p_since and s.starts_at <= now()
  ) x(club_id, user_id, at, kind, xp)
  where (p_club is null or x.club_id = p_club) and (p_user is null or x.user_id = p_user);
$$;
revoke execute on function activity_events(uuid, uuid, timestamptz) from public, anon, authenticated;
