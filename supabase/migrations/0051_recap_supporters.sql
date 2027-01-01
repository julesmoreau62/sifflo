-- Récap du lundi (suite de 0048) : engagement_digest dit si le compte est un supporter, pour lui
-- appliquer ses paliers de niveau réduits (SUPPORTER_SCALE, src/lib/engagement.ts).

drop function engagement_digest(timestamptz, timestamptz, timestamptz);
create function engagement_digest(p_since timestamptz, p_from timestamptz, p_to timestamptz)
returns table(club_id uuid, user_id uuid, weeks date[], xp_total int, xp_week int, prono_points int, goals int, assists int, supporter boolean)
language sql stable security definer set search_path = public as $$
  with ev as (select * from activity_events(null, null, p_since)),
  per_user as (
    select e.club_id, e.user_id,
           array_agg(distinct paris_week(e.at) order by paris_week(e.at)) as weeks,
           sum(e.xp)::int as xp_total,
           coalesce(sum(e.xp) filter (where e.at >= p_from and e.at < p_to), 0)::int as xp_week,
           (count(*) filter (where e.kind = 'but' and e.at >= p_from and e.at < p_to))::int as goals,
           (count(*) filter (where e.kind = 'passe' and e.at >= p_from and e.at < p_to))::int as assists
    from ev e group by e.club_id, e.user_id
  ),
  pronos as (
    select p.club_id, p.user_id,
           sum(prediction_points(p.score_for, p.score_against, m.score_for, m.score_against) + scorer_bonus(p.match_id, p.scorer_id))::int as pts
    from predictions p join matches m on m.id = p.match_id
    where m.status = 'played' and m.score_for is not null and m.kickoff >= p_from and m.kickoff < p_to
    group by p.club_id, p.user_id
  )
  select u.club_id, u.user_id, u.weeks, u.xp_total, u.xp_week, coalesce(pr.pts, 0), u.goals, u.assists,
         -- Supporter : ni joueur, ni parent, ni encadrement, pas dirigeant (paliers réduits, src/lib/engagement.ts)
         not cm.is_admin
           and not exists (select 1 from players p where p.club_id = u.club_id and p.user_id = u.user_id)
           and not exists (select 1 from guardians g where g.club_id = u.club_id and g.user_id = u.user_id)
           and not exists (select 1 from team_staff ts where ts.club_id = u.club_id and ts.user_id = u.user_id)
  from per_user u
  join club_members cm on cm.club_id = u.club_id and cm.user_id = u.user_id and cm.status = 'active'
  left join pronos pr on pr.club_id = u.club_id and pr.user_id = u.user_id
  where u.weeks[array_upper(u.weeks, 1)] >= paris_week(p_from) - 21; -- actif dans le dernier mois
$$;
revoke execute on function engagement_digest(timestamptz, timestamptz, timestamptz) from public, anon, authenticated;
grant execute on function engagement_digest(timestamptz, timestamptz, timestamptz) to service_role;
