-- Assiduité d'un joueur aux entraînements, pour sa carte.
-- L'appel reste réservé à l'encadrement (0009) : le taux n'est rendu qu'au joueur majeur lui-même,
-- à son encadrement et aux dirigeants du club (mêmes droits que la gestion de la carte), jamais aux visiteurs.
-- Séances comptées : entraînements passés, non annulés, de ses équipes, où l'appel a été fait.

create or replace function player_attendance(p_player uuid, p_since timestamptz)
returns table(sessions int, attended int)
language sql stable security definer set search_path = public as $$
  with pl as (
    select id from players where id = p_player and club_id = current_club_id() and can_edit_player_card(id)
  ),
  pointed as (
    select distinct t.id
    from trainings t
    join team_players tp on tp.team_id = t.team_id
    join pl on pl.id = tp.player_id
    where not t.cancelled and t.starts_at < now() and t.starts_at >= p_since
      and exists (select 1 from training_attendance x where x.training_id = t.id)
  )
  select (select count(*) from pointed)::int,
         (select count(*) from training_attendance x join pointed p on p.id = x.training_id
           where x.player_id = p_player and x.attended)::int
  where exists (select 1 from pl);
$$;

revoke execute on function player_attendance(uuid, timestamptz) from public, anon;
grant execute on function player_attendance(uuid, timestamptz) to authenticated;
