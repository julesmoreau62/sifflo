-- Tarifs de cotisation, versements, attestations de paiement, invitations par équipe.
--
-- Tarifs : un montant par équipe (teams.fee_amount, public comme le reste de la fiche équipe) et une
-- réduction fratrie (clubs.sibling_discount) appliquée à partir du 2e enfant d'un même parent. Un montant
-- convenu par joueur et par saison (player_licences.fee_due) remplace le calcul (aide, exonération).
--
-- Versements (fee_payments) : plusieurs par joueur et par saison, réservés au trésorier. Ils mettent à jour
-- le dossier de licence (total payé, dernier mode et date, « payée » quand le total atteint l'attendu).
--
-- Attestation de paiement : fee_certificate(), lisible par la famille du joueur et le trésorier.
--
-- Invitations : un code par équipe (team_invites, lisible de l'encadrement et du secrétariat seulement). Le parent qui ouvre le lien crée son compte
-- (ou se connecte) et nomme son enfant ; la demande (link_requests) est traitée par le secrétariat,
-- qui choisit le joueur dans l'effectif : le compte est validé et rattaché en une fois.

-- ---------------------------------------------------------------------------
-- Tarifs
-- ---------------------------------------------------------------------------

alter table teams add column fee_amount numeric(8, 2) check (fee_amount is null or fee_amount >= 0);
alter table clubs add column sibling_discount numeric(8, 2) not null default 0 check (sibling_discount >= 0);
alter table player_licences add column fee_due numeric(8, 2) check (fee_due is null or fee_due >= 0);

alter table player_licences drop constraint player_licences_fee_method_check;
alter table player_licences add constraint player_licences_fee_method_check
  check (fee_method in ('especes', 'cheque', 'virement', 'carte', 'en_ligne', 'pass_sport', 'coupon_sport', 'autre'));

-- Le montant convenu se modifie comme la cotisation (trésorier, ou encadrement si le club le permet)
create or replace function licence_guard() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_fee boolean; v_doc boolean;
begin
  if auth.uid() is null then return new; end if; -- clé secrète
  if tg_op = 'INSERT' then
    v_fee := new.fee_paid or new.fee_amount is not null or new.fee_method is not null or new.fee_paid_on is not null
             or new.fee_due is not null;
    v_doc := new.licence_ok or new.health <> 'missing';
  else
    v_fee := (new.fee_paid, new.fee_amount, new.fee_method, new.fee_paid_on, new.fee_due)
             is distinct from (old.fee_paid, old.fee_amount, old.fee_method, old.fee_paid_on, old.fee_due);
    v_doc := (new.licence_ok, new.health) is distinct from (old.licence_ok, old.health);
  end if;
  if v_fee and not (is_treasurer() or (is_staff_of_player(new.player_id)
                    and exists (select 1 from clubs where id = new.club_id and fees_by_staff))) then
    raise exception 'Cotisations : réservé au trésorier';
  end if;
  if v_doc and not (is_secretary() or is_staff_of_player(new.player_id)) then
    raise exception 'Licence et santé : réservé à l''encadrement et au secrétariat';
  end if;
  return new;
end $$;

-- Tarif d'un joueur : la plus chère de ses équipes
create function player_rate(p_player uuid) returns numeric
language sql stable security definer set search_path = public as $$
  select max(t.fee_amount) from team_players tp join teams t on t.id = tp.team_id where tp.player_id = p_player;
$$;
revoke execute on function player_rate(uuid) from public, anon, authenticated;

-- Montant attendu : montant convenu, sinon tarif moins la réduction fratrie (pas pour l'aîné le plus cher)
create function fee_expected(p_player uuid, p_season text) returns numeric
language plpgsql stable security definer set search_path = public as $$
declare v_due numeric; v_rate numeric; v_discount numeric; v_younger boolean;
begin
  select fee_due into v_due from player_licences where player_id = p_player and season = p_season;
  if v_due is not null then return v_due; end if;
  v_rate := player_rate(p_player);
  if v_rate is null then return null; end if;
  select c.sibling_discount into v_discount from players p join clubs c on c.id = p.club_id where p.id = p_player;
  if coalesce(v_discount, 0) = 0 then return v_rate; end if;
  -- Un frère ou une sœur (même parent, dans un effectif) passe avant : plus cher, ou même tarif et identifiant plus petit
  select exists (
    select 1 from guardians g1 join guardians g2 on g2.user_id = g1.user_id and g2.player_id <> g1.player_id
    where g1.player_id = p_player and player_rate(g2.player_id) is not null
      and (player_rate(g2.player_id) > v_rate or (player_rate(g2.player_id) = v_rate and g2.player_id < p_player))
  ) into v_younger;
  return case when v_younger then greatest(0, v_rate - v_discount) else v_rate end;
end $$;
revoke execute on function fee_expected(uuid, text) from public, anon, authenticated;

-- Tarifs du club : trésorier
create function set_fee_rates(p_rates jsonb, p_sibling_discount numeric) returns void
language plpgsql security definer set search_path = public as $$
declare r record;
begin
  if not is_treasurer() then raise exception 'Réservé au trésorier'; end if;
  if coalesce(p_sibling_discount, 0) < 0 then raise exception 'Réduction fratrie négative'; end if;
  for r in select key::uuid as team_id, value from jsonb_each(coalesce(p_rates, '{}')) loop
    if jsonb_typeof(r.value) not in ('number', 'null') or (jsonb_typeof(r.value) = 'number' and (r.value)::numeric < 0) then
      raise exception 'Tarif invalide';
    end if;
    update teams set fee_amount = case when jsonb_typeof(r.value) = 'null' then null else (r.value)::numeric end
     where id = r.team_id and club_id = current_club_id();
  end loop;
  update clubs set sibling_discount = coalesce(p_sibling_discount, 0) where id = current_club_id();
end $$;
revoke execute on function set_fee_rates(jsonb, numeric) from public, anon;
grant execute on function set_fee_rates(jsonb, numeric) to authenticated;

-- ---------------------------------------------------------------------------
-- Versements
-- ---------------------------------------------------------------------------

create table fee_payments (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null default current_club_id() references clubs (id) on delete cascade,
  player_id uuid not null,
  season text not null check (season ~ '^\d{4}-\d{4}$'),
  amount numeric(8, 2) not null check (amount > 0),
  method text not null check (method in ('especes', 'cheque', 'virement', 'carte', 'en_ligne', 'pass_sport', 'coupon_sport', 'autre')),
  paid_on date not null default current_date,
  cash_on date,             -- chèque : encaissement prévu (paiement en plusieurs fois)
  cashed boolean not null default false,
  note text check (note is null or length(note) <= 200),
  created_by uuid default auth.uid() references profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  foreign key (club_id, player_id) references players (club_id, id) on delete cascade
);
create index fee_payments_player_idx on fee_payments (player_id, season);
create index fee_payments_club_idx on fee_payments (club_id);
alter table fee_payments enable row level security;
create policy club_scope on fee_payments as restrictive for all
  using (club_id = (select current_club_id())) with check (club_id = (select current_club_id()));
create policy fee_payments_treasurer on fee_payments for all using (is_treasurer()) with check (is_treasurer());

-- Le dossier suit les versements : total payé, dernier mode et date, « payée » quand l'attendu est atteint
create function fee_payments_sync() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  r fee_payments;
  v_total numeric;
  v_last fee_payments;
  v_expected numeric;
begin
  if tg_op = 'DELETE' then r := old; else r := new; end if;
  -- Joueur ou club en cours de suppression : rien à mettre à jour
  if not exists (select 1 from players where id = r.player_id) then return null; end if;
  select coalesce(sum(amount), 0) into v_total from fee_payments where player_id = r.player_id and season = r.season;
  select * into v_last from fee_payments where player_id = r.player_id and season = r.season
   order by paid_on desc, created_at desc limit 1;
  v_expected := fee_expected(r.player_id, r.season);
  insert into player_licences as l (club_id, player_id, season, fee_amount, fee_method, fee_paid_on, fee_paid, updated_by)
  values (r.club_id, r.player_id, r.season, nullif(v_total, 0), v_last.method, v_last.paid_on,
          v_total > 0 and (v_expected is null or v_total >= v_expected), auth.uid())
  on conflict (player_id, season) do update set
    fee_amount = excluded.fee_amount, fee_method = excluded.fee_method, fee_paid_on = excluded.fee_paid_on,
    -- Sans tarif connu : payée dès qu'il y a un versement
    fee_paid = case when v_expected is null then v_total > 0 else v_total >= v_expected end,
    updated_by = excluded.updated_by, updated_at = now();
  return null;
end $$;
create trigger fee_payments_sync after insert or update or delete on fee_payments
  for each row execute function fee_payments_sync();

-- Vue d'ensemble du bureau, avec l'attendu et le reste dû
drop function licence_overview(text);
create function licence_overview(p_season text)
returns table (player_id uuid, first_name text, last_name text, teams text, licence_ok boolean, fee_paid boolean,
               fee_amount numeric, fee_method text, fee_paid_on date, health health_doc, note text,
               fee_due numeric, fee_expected numeric, payments int)
language sql stable security definer set search_path = public as $$
  select p.id, p.first_name, p.last_name,
         (select string_agg(t.short_name, ', ' order by t.sort_order)
            from team_players tp join teams t on t.id = tp.team_id where tp.player_id = p.id),
         coalesce(l.licence_ok, false), coalesce(l.fee_paid, false), l.fee_amount, l.fee_method, l.fee_paid_on,
         coalesce(l.health, 'missing'), l.note, l.fee_due, fee_expected(p.id, p_season),
         (select count(*)::int from fee_payments f where f.player_id = p.id and f.season = p_season)
  from players p
  left join player_licences l on l.player_id = p.id and l.season = p_season
  where p.club_id = current_club_id() and (is_treasurer() or is_secretary())
    and exists (select 1 from team_players tp where tp.player_id = p.id)
  order by p.last_name, p.first_name;
$$;
revoke execute on function licence_overview(text) from public, anon;
grant execute on function licence_overview(text) to authenticated;

-- ---------------------------------------------------------------------------
-- Attestation de paiement : la famille du joueur (parent, joueur lui-même) et le trésorier
-- ---------------------------------------------------------------------------

create function fee_certificate(p_player uuid, p_season text)
returns table (first_name text, last_name text, teams text, expected numeric, total numeric, treasurer text,
               payments jsonb)
language sql stable security definer set search_path = public as $$
  select p.first_name, p.last_name,
         (select string_agg(t.name, ', ' order by t.sort_order) from team_players tp join teams t on t.id = tp.team_id where tp.player_id = p.id),
         fee_expected(p.id, p_season),
         coalesce((select sum(amount) from fee_payments f where f.player_id = p.id and f.season = p_season), 0),
         (select string_agg(trim(pr.first_name || ' ' || pr.last_name), ', ' order by pr.last_name)
            from club_members cm join profiles pr on pr.id = cm.user_id
           where cm.club_id = p.club_id and cm.status = 'active' and 'tresorier' = any (cm.roles)),
         coalesce((select jsonb_agg(jsonb_build_object('amount', f.amount, 'method', f.method, 'paid_on', f.paid_on) order by f.paid_on, f.created_at)
                     from fee_payments f where f.player_id = p.id and f.season = p_season), '[]')
  from players p
  where p.id = p_player and p.club_id = current_club_id()
    and (is_treasurer() or p.id in (select my_player_ids()));
$$;
revoke execute on function fee_certificate(uuid, text) from public, anon;
grant execute on function fee_certificate(uuid, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Invitations par équipe et demandes de rattachement
-- ---------------------------------------------------------------------------

-- Table à part : la fiche équipe est publique, le code ne doit pas l'être
create table team_invites (
  team_id uuid primary key,
  club_id uuid not null default current_club_id() references clubs (id) on delete cascade,
  code text not null unique check (code ~ '^[a-z0-9]{10}$'),
  created_at timestamptz not null default now(),
  foreign key (club_id, team_id) references teams (club_id, id) on delete cascade
);
alter table team_invites enable row level security;
create policy club_scope on team_invites as restrictive for all
  using (club_id = (select current_club_id())) with check (club_id = (select current_club_id()));
create policy team_invites_select on team_invites for select using (is_staff(team_id) or is_secretary());
-- Écriture par team_invite_code() seulement

-- Code d'invitation d'une équipe (créé au besoin, renouvelé sur demande) : encadrement de l'équipe et secrétariat
create function team_invite_code(p_team uuid, p_renew boolean default false) returns text
language plpgsql security definer set search_path = public as $$
declare v_code text;
begin
  if not exists (select 1 from teams where id = p_team and club_id = current_club_id()) then
    raise exception 'Équipe introuvable';
  end if;
  if not (is_staff(p_team) or is_secretary()) then raise exception 'Réservé à l''encadrement et au secrétariat'; end if;
  select code into v_code from team_invites where team_id = p_team;
  if v_code is null or p_renew then
    -- gen_random_uuid() est natif (pas besoin de pgcrypto) : 10 caractères hexadécimaux
    v_code := substr(replace(gen_random_uuid()::text, '-', ''), 1, 10);
    while exists (select 1 from team_invites where code = v_code) loop
      v_code := substr(replace(gen_random_uuid()::text, '-', ''), 1, 10);
    end loop;
    insert into team_invites (club_id, team_id, code) values (current_club_id(), p_team, v_code)
    on conflict (team_id) do update set code = excluded.code, created_at = now();
  end if;
  return v_code;
end $$;
revoke execute on function team_invite_code(uuid, boolean) from public, anon;
grant execute on function team_invite_code(uuid, boolean) to authenticated;

-- Équipe d'un code, dans le club de la requête : seule information publique d'une invitation
create function invite_team(p_code text) returns table (team_id uuid, team_name text)
language sql stable security definer set search_path = public as $$
  select t.id, t.name from team_invites i join teams t on t.id = i.team_id
  where i.code = lower(p_code) and i.club_id = current_club_id() and p_code ~* '^[a-z0-9]{10}$';
$$;
grant execute on function invite_team(text) to anon, authenticated;

create table link_requests (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null default current_club_id() references clubs (id) on delete cascade,
  user_id uuid not null references profiles (id) on delete cascade,
  team_id uuid not null,
  kind text not null default 'parent' check (kind in ('parent', 'self')),
  child_name text not null check (length(trim(child_name)) between 2 and 80),
  created_at timestamptz not null default now(),
  foreign key (club_id, team_id) references teams (club_id, id) on delete cascade,
  unique (user_id, team_id, child_name)
);
create index link_requests_club_idx on link_requests (club_id);
alter table link_requests enable row level security;
create policy club_scope on link_requests as restrictive for all
  using (club_id = (select current_club_id())) with check (club_id = (select current_club_id()));
create policy link_requests_select on link_requests for select
  using (user_id = auth.uid() or is_secretary());
create policy link_requests_delete on link_requests for delete
  using (user_id = auth.uid() or is_secretary());
-- Création par request_link() ou à l'inscription, traitement par approve_link_request()

-- Un compte connecté (validé ou non) demande à être rattaché via le lien d'une équipe. Rejoint le club au besoin.
create function request_link(p_code text, p_child text, p_kind text default 'parent') returns void
language plpgsql security definer set search_path = public as $$
declare v_team uuid;
begin
  if auth.uid() is null then raise exception 'Connexion requise'; end if;
  select team_id into v_team from invite_team(p_code);
  if v_team is null then raise exception 'Lien d''invitation invalide ou renouvelé'; end if;
  if p_kind not in ('parent', 'self') then raise exception 'Demande invalide'; end if;
  if length(trim(coalesce(p_child, ''))) not between 2 and 80 then raise exception 'Nom du joueur : 2 à 80 caractères'; end if;
  insert into club_members (club_id, user_id, request_note)
  values (current_club_id(), auth.uid(), 'Lien d''invitation')
  on conflict (club_id, user_id) do nothing;
  insert into link_requests (club_id, user_id, team_id, kind, child_name)
  values (current_club_id(), auth.uid(), v_team, p_kind, trim(p_child))
  on conflict (user_id, team_id, child_name) do nothing;
end $$;
revoke execute on function request_link(text, text, text) from public, anon;
grant execute on function request_link(text, text, text) to authenticated;

-- Joueurs proposés pour une demande : l'effectif de l'équipe, noms complets, sans date de naissance
create function link_request_candidates(p_request uuid) returns table (player_id uuid, full_name text, linked boolean)
language sql stable security definer set search_path = public as $$
  select p.id, trim(p.first_name || ' ' || p.last_name),
         exists (select 1 from guardians g where g.player_id = p.id) or p.user_id is not null
  from link_requests r
  join team_players tp on tp.team_id = r.team_id
  join players p on p.id = tp.player_id
  where r.id = p_request and r.club_id = current_club_id() and is_secretary()
  order by p.last_name, p.first_name;
$$;
revoke execute on function link_request_candidates(uuid) from public, anon;
grant execute on function link_request_candidates(uuid) to authenticated;

-- Le secrétariat accepte : compte validé (s'il était en attente) et rattaché au joueur choisi
create function approve_link_request(p_request uuid, p_player uuid) returns void
language plpgsql security definer set search_path = public as $$
declare r link_requests;
begin
  if not is_secretary() then raise exception 'Réservé au secrétariat'; end if;
  select * into r from link_requests where id = p_request and club_id = current_club_id();
  if not found then raise exception 'Demande introuvable'; end if;
  if not exists (select 1 from team_players where team_id = r.team_id and player_id = p_player) then
    raise exception 'Ce joueur n''est pas dans l''effectif de l''équipe';
  end if;
  if exists (select 1 from club_members where club_id = r.club_id and user_id = r.user_id and status = 'rejected') then
    raise exception 'Ce compte a été refusé : à revoir avec un dirigeant';
  end if;
  update club_members set status = 'active' where club_id = r.club_id and user_id = r.user_id and status = 'pending';
  if r.kind = 'self' then
    if exists (select 1 from players where id = p_player and user_id is not null and user_id <> r.user_id) then
      raise exception 'Ce joueur est déjà rattaché à un autre compte';
    end if;
    update players set user_id = r.user_id where id = p_player;
  else
    insert into guardians (club_id, player_id, user_id) values (r.club_id, p_player, r.user_id) on conflict do nothing;
  end if;
  delete from link_requests where id = p_request;
end $$;
revoke execute on function approve_link_request(uuid, uuid) from public, anon;
grant execute on function approve_link_request(uuid, uuid) to authenticated;

-- Inscription par un lien d'invitation : la demande de rattachement est créée avec le compte
create or replace function handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_club uuid; v_team uuid; v_child text;
begin
  insert into profiles (id, first_name, last_name, phone)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'first_name', ''),
    coalesce(new.raw_user_meta_data ->> 'last_name', ''),
    new.raw_user_meta_data ->> 'phone'
  );
  -- Métadonnées choisies à l'inscription : au pire, une demande en attente dans un club qui existe.
  if new.raw_user_meta_data ->> 'club_id' ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    select id into v_club from clubs where id = (new.raw_user_meta_data ->> 'club_id')::uuid and active;
    if v_club is not null then
      insert into club_members (club_id, user_id, request_note)
      values (v_club, new.id, new.raw_user_meta_data ->> 'request_note');
      -- Lien d'invitation : l'équipe doit appartenir au même club
      select team_id into v_team from team_invites
       where club_id = v_club and code = lower(new.raw_user_meta_data ->> 'invite_code')
         and new.raw_user_meta_data ->> 'invite_code' ~* '^[a-z0-9]{10}$';
      v_child := trim(coalesce(new.raw_user_meta_data ->> 'child_name', ''));
      if v_team is not null and length(v_child) between 2 and 80 then
        insert into link_requests (club_id, user_id, team_id, kind, child_name)
        values (v_club, new.id, v_team,
                case when new.raw_user_meta_data ->> 'link_kind' = 'self' then 'self' else 'parent' end, v_child)
        on conflict do nothing;
      end if;
    end if;
  end if;
  return new;
end $$;
revoke execute on function handle_new_user() from public, anon, authenticated;
