-- Le dossier d'inscription vu par la famille.
-- 1. family_licence() : la famille d'un joueur (parents, le joueur lui-même) lit l'état de son dossier
--    de la saison (licence, santé, cotisation), sans la note interne de l'encadrement.
-- 2. licence_claims : la famille signale « c'est fait » pour une pièce manquante (licence remplie en
--    ligne, questionnaire de santé, cotisation réglée). Ce n'est qu'un signalement : seuls l'encadrement
--    et le bureau cochent le dossier (licence_guard inchangé). Lu par la famille, l'encadrement du joueur
--    et le bureau ; effacé par eux (pièce reçue ou signalement erroné).
-- 3. clubs.fee_payment_url : lien de paiement en ligne de la cotisation (HelloAsso…), réglé par le
--    trésorier, proposé aux familles qui ont un reste dû.

alter table clubs add column fee_payment_url text check (fee_payment_url is null or (fee_payment_url ~ '^https://[^\s]{4,}$' and length(fee_payment_url) <= 500));

create function admin_set_fee_payment_url(p_url text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_treasurer() then raise exception 'Réservé au trésorier et aux dirigeants'; end if;
  if nullif(trim(coalesce(p_url, '')), '') is not null and (trim(p_url) !~ '^https://[^\s]{4,}$' or length(trim(p_url)) > 500) then
    raise exception 'Le lien doit commencer par https://';
  end if;
  update clubs set fee_payment_url = nullif(trim(coalesce(p_url, '')), '') where id = current_club_id();
end $$;
revoke execute on function admin_set_fee_payment_url(text) from public, anon;
grant execute on function admin_set_fee_payment_url(text) to authenticated;

-- État du dossier pour la famille du joueur. Pas de ligne : rien n'a encore été coché.
create function family_licence(p_player uuid, p_season text)
returns table (licence_ok boolean, fee_paid boolean, health health_doc)
language sql stable security definer set search_path = public as $$
  select coalesce(l.licence_ok, false), coalesce(l.fee_paid, false), coalesce(l.health, 'missing'::health_doc)
  from players p
  left join player_licences l on l.player_id = p.id and l.season = p_season
  where p.id = p_player and p.club_id = current_club_id() and p.id in (select my_player_ids());
$$;
revoke execute on function family_licence(uuid, text) from public, anon;
grant execute on function family_licence(uuid, text) to authenticated;

create table licence_claims (
  club_id    uuid not null default current_club_id() references clubs (id) on delete cascade,
  player_id  uuid not null,
  season     text not null check (season ~ '^\d{4}-\d{4}$'),
  item       text not null check (item in ('licence', 'sante', 'cotisation')),
  claimed_by uuid references profiles (id) on delete set null,
  claimed_at timestamptz not null default now(),
  primary key (player_id, season, item),
  constraint licence_claims_player_id_fkey foreign key (club_id, player_id) references players (club_id, id) on delete cascade
);
create index on licence_claims (club_id, season);

alter table licence_claims enable row level security;
create policy club_scope on licence_claims as restrictive for all
  using (club_id = (select current_club_id())) with check (club_id = (select current_club_id()));
create policy licence_claims_select on licence_claims for select
  using (player_id in (select my_player_ids()) or is_staff_of_player(player_id) or is_treasurer() or is_secretary());
create policy licence_claims_delete on licence_claims for delete
  using (is_staff_of_player(player_id) or is_treasurer() or is_secretary());

-- La famille signale qu'une pièce manquante est faite. Refusé si la pièce est déjà cochée.
create function claim_licence_item(p_player uuid, p_season text, p_item text) returns void
language plpgsql security definer set search_path = public as $$
declare l record;
begin
  if p_player not in (select my_player_ids()) then raise exception 'Réservé à la famille du joueur'; end if;
  if p_item not in ('licence', 'sante', 'cotisation') then raise exception 'Pièce inconnue'; end if;
  if p_season is distinct from (select season from clubs where id = current_club_id()) then
    raise exception 'Seule la saison en cours peut être signalée';
  end if;
  select * into l from family_licence(p_player, p_season);
  if (p_item = 'licence' and l.licence_ok) or (p_item = 'sante' and l.health <> 'missing') or (p_item = 'cotisation' and l.fee_paid) then
    raise exception 'C''est déjà noté dans le dossier';
  end if;
  insert into licence_claims (player_id, season, item, claimed_by) values (p_player, p_season, p_item, auth.uid())
  on conflict (player_id, season, item) do update set claimed_by = auth.uid(), claimed_at = now();
end $$;
revoke execute on function claim_licence_item(uuid, text, text) from public, anon;
grant execute on function claim_licence_item(uuid, text, text) to authenticated;
