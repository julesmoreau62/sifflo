-- Statistiques des partenaires du club : affichages et clics, par jour, par emplacement.
-- Servent au « Bilan partenaire » que le dirigeant imprime et envoie à son sponsor.
--
-- Emplacements :
--   accueil : logo du partenaire de la semaine et « présenté par » du direct sur l'accueil
--   match   : « Match présenté par » sur la fiche d'un match
--   liste   : page « Nos partenaires »
--   fiche   : fiche du partenaire ouverte
-- Clics : liens de la fiche vers le site, Facebook, Instagram ou l'itinéraire (comptés sur « fiche »).
--
-- Qui voit quoi : dirigeants et trésorier du club (comme partner_private). Personne n'écrit
-- directement : seules partner_seen et partner_link comptent, pour un partenaire du club de la requête.
-- Aucun compte n'est enregistré : on ne sait pas qui a vu ni qui a cliqué.

create table partner_stats (
  club_id    uuid not null default current_club_id() references clubs (id) on delete cascade,
  partner_id uuid not null,
  day        date not null,
  placement  text not null check (placement in ('accueil', 'match', 'liste', 'fiche')),
  views      int not null default 0 check (views >= 0),
  clicks     int not null default 0 check (clicks >= 0),
  primary key (club_id, partner_id, day, placement),
  constraint partner_stats_partner_id_fkey foreign key (club_id, partner_id) references partners (club_id, id) on delete cascade
);

alter table partner_stats enable row level security;
create policy club_scope on partner_stats as restrictive for all
  using (club_id = (select current_club_id()))
  with check (club_id = (select current_club_id()));
create policy partner_stats_select on partner_stats for select
  using ((select is_admin()) or (select is_treasurer()));
revoke insert, update, delete, truncate on partner_stats from anon, authenticated;

-- Affichage d'un ou plusieurs partenaires à un emplacement. p_weight vaut 1 (compté un par un)
-- ou 10 (l'appli n'appelle qu'une page sur dix, comme pour les pubs des pronostics).
-- Un partenaire d'un autre club est ignoré sans erreur.
create function partner_seen(p_partners uuid[], p_placement text, p_weight int) returns void
language sql volatile security definer set search_path = public as $$
  insert into partner_stats (club_id, partner_id, day, placement, views)
  select p.club_id, p.id, (now() at time zone 'Europe/Paris')::date, p_placement, p_weight
    from partners p
   where p.club_id = current_club_id() and p.id = any (p_partners[1:30])
     and p_placement in ('accueil', 'match', 'liste', 'fiche') and p_weight in (1, 10)
  on conflict (club_id, partner_id, day, placement) do update set views = partner_stats.views + excluded.views;
$$;
revoke execute on function partner_seen(uuid[], text, int) from public;
grant execute on function partner_seen(uuid[], text, int) to anon, authenticated;

-- Clic sur un lien de la fiche : compté, puis l'adresse est renvoyée (null si le lien n'existe pas).
-- p_kind : site, facebook, instagram. L'itinéraire est construit par l'appli depuis l'adresse (plan).
create function partner_link(p_partner uuid, p_kind text) returns text
language plpgsql volatile security definer set search_path = public as $$
declare v_link text;
begin
  select case p_kind when 'site' then website when 'facebook' then facebook when 'instagram' then instagram when 'plan' then address end
    into v_link
    from partners where id = p_partner and club_id = current_club_id();
  if v_link is null or btrim(v_link) = '' then return null; end if;
  insert into partner_stats (club_id, partner_id, day, placement, clicks)
  values (current_club_id(), p_partner, (now() at time zone 'Europe/Paris')::date, 'fiche', 1)
  on conflict (club_id, partner_id, day, placement) do update set clicks = partner_stats.clicks + 1;
  return v_link;
end $$;
revoke execute on function partner_link(uuid, text) from public;
grant execute on function partner_link(uuid, text) to anon, authenticated;
