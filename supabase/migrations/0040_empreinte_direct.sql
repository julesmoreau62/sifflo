-- Empreinte du direct en une seule requête (src/lib/live-version.ts).
-- Avant : trois requêtes à chaque vérification (matchs, nombre de buts et cartons, nombre de changements).
-- live_version() renvoie un condensé qui change dès qu'un match en direct du club, ou un des matchs
-- demandés, change : ligne du match, ou n'importe quel événement ou changement (ajout, correction, retrait).
-- security invoker : la RLS s'applique comme pour une lecture directe. Les matchs et la chronologie sont
-- publics dans le club, les changements réservés à l'encadrement : l'empreinte d'un visiteur, d'un parent
-- ou d'un joueur est donc la même, ce qui permet de la partager entre tous les spectateurs.

create function live_version(p_ids uuid[] default '{}')
returns text
language sql stable security invoker set search_path = public as $$
  with m as (
    select * from matches
    where status = 'live' or id = any (coalesce(p_ids[1:10], '{}'))
  )
  select case when not exists (select 1 from m) then 'aucun' else md5(concat_ws('#',
    (select string_agg(m::text, ';' order by m.id) from m),
    (select string_agg(e::text, ';' order by e.id) from match_events e where e.match_id in (select id from m)),
    (select string_agg(s::text, ';' order by s.id) from match_substitutions s where s.match_id in (select id from m))
  )) end;
$$;
revoke execute on function live_version(uuid[]) from public;
grant execute on function live_version(uuid[]) to anon, authenticated;
