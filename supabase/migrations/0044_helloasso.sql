-- Paiements HelloAsso importés dans les versements.
-- 1. helloasso_accounts : compte HelloAsso du club (organisation, formulaire, clés d'API), un par club.
--    Aucune politique de lecture : la clé secrète n'est lue que par le serveur (clé secrète Supabase).
--    Le trésorier règle le compte par helloasso_save() et lit l'état par helloasso_settings(), sans la clé.
--    hook_token : partie secrète de l'adresse de notification donnée à HelloAsso.
-- 2. helloasso_payments : une ligne par part de paiement HelloAsso (un paiement × un adhérent). Écrite par
--    le serveur seul (helloasso_ingest), lue par le trésorier. La notification de HelloAsso ne fait que
--    déclencher une relecture par l'API : son contenu n'est jamais cru.
-- 3. fee_payments.helloasso_ref : le versement créé pour une ligne (« <paiement>-<adhérent> »). Une ligne
--    rattachée à un joueur unique (nom de l'adhérent) devient un versement « en ligne » ; sinon le trésorier
--    la rattache (helloasso_attach) ou l'écarte (helloasso_ignore).

alter table fee_payments add column helloasso_ref text check (helloasso_ref is null or helloasso_ref ~ '^\d+-\d+$');
create unique index fee_payments_helloasso_idx on fee_payments (club_id, helloasso_ref) where helloasso_ref is not null;

create table helloasso_accounts (
  club_id uuid primary key default current_club_id() references clubs (id) on delete cascade,
  org_slug text not null check (org_slug ~ '^[a-z0-9][a-z0-9-]{0,149}$'),
  form_slug text check (form_slug is null or form_slug ~ '^[a-z0-9][a-z0-9-]{0,199}$'),
  client_id text not null check (length(client_id) between 8 and 200 and client_id !~ '\s'),
  client_secret text not null check (length(client_secret) between 8 and 300 and client_secret !~ '\s'),
  hook_token text not null unique default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
  last_sync_at timestamptz,
  last_error text check (last_error is null or length(last_error) <= 300),
  updated_at timestamptz not null default now()
);
alter table helloasso_accounts enable row level security;
create policy club_scope on helloasso_accounts as restrictive for all
  using (club_id = (select current_club_id())) with check (club_id = (select current_club_id()));
-- Pas d'autre politique : ni lecture ni écriture directe par les comptes. Droits retirés en plus (clé secrète).
revoke all on helloasso_accounts from anon, authenticated;

create table helloasso_payments (
  club_id uuid not null default current_club_id() references clubs (id) on delete cascade,
  payment_id bigint not null,
  item_id bigint not null,
  order_id bigint not null,
  form_slug text,
  amount numeric(8, 2) not null check (amount > 0),
  paid_on date not null,
  beneficiary text check (beneficiary is null or length(beneficiary) <= 200),
  payer text check (payer is null or length(payer) <= 200),
  answers text check (answers is null or length(answers) <= 1000),
  season text not null check (season ~ '^\d{4}-\d{4}$'),
  ignored boolean not null default false,
  created_at timestamptz not null default now(),
  primary key (club_id, payment_id, item_id)
);
alter table helloasso_payments enable row level security;
create policy club_scope on helloasso_payments as restrictive for all
  using (club_id = (select current_club_id())) with check (club_id = (select current_club_id()));
create policy helloasso_payments_treasurer on helloasso_payments for select using (is_treasurer());

-- Nom comparable : minuscules, sans accents, sans espaces ni tirets. Fonction interne.
create function ha_norm(p text) returns text
language sql immutable set search_path = public as $$
  select regexp_replace(
    translate(lower(coalesce(p, '')), 'àâäáãåçéèêëíìîïñóòôöõúùûüýÿ', 'aaaaaaceeeeiiiinooooouuuuyy'),
    '[^a-z]', '', 'g');
$$;
revoke execute on function ha_norm(text) from public, anon, authenticated;

-- Joueur d'un nom (« Prénom Nom » ou « Nom Prénom »), dans les effectifs du club : seulement s'il est unique.
create function ha_match_player(p_club uuid, p_name text) returns uuid
language plpgsql stable security definer set search_path = public as $$
declare v_ids uuid[]; v_n text := ha_norm(p_name);
begin
  if length(v_n) < 4 then return null; end if;
  select array_agg(p.id) into v_ids from players p
   where p.club_id = p_club
     and exists (select 1 from team_players tp where tp.player_id = p.id)
     and v_n in (ha_norm(p.first_name || p.last_name), ha_norm(p.last_name || p.first_name));
  return case when cardinality(v_ids) = 1 then v_ids[1] end;
end $$;
revoke execute on function ha_match_player(uuid, text) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Réglage par le trésorier
-- ---------------------------------------------------------------------------

create function helloasso_settings()
returns table (org_slug text, form_slug text, client_id text, hook_token text, last_sync_at timestamptz, last_error text)
language sql stable security definer set search_path = public as $$
  select a.org_slug, a.form_slug, a.client_id, a.hook_token, a.last_sync_at, a.last_error
  from helloasso_accounts a where a.club_id = current_club_id() and is_treasurer();
$$;
revoke execute on function helloasso_settings() from public, anon;
grant execute on function helloasso_settings() to authenticated;

-- Clé secrète vide : on garde celle déjà enregistrée.
create function helloasso_save(p_org text, p_form text, p_client_id text, p_secret text) returns void
language plpgsql security definer set search_path = public as $$
declare v_club uuid := current_club_id();
begin
  if not is_treasurer() then raise exception 'Réservé au trésorier et aux dirigeants'; end if;
  p_org := lower(trim(coalesce(p_org, '')));
  p_form := nullif(lower(trim(coalesce(p_form, ''))), '');
  p_client_id := trim(coalesce(p_client_id, ''));
  p_secret := nullif(trim(coalesce(p_secret, '')), '');
  if p_org !~ '^[a-z0-9][a-z0-9-]{0,149}$' then raise exception 'Organisation HelloAsso invalide'; end if;
  if p_form is not null and p_form !~ '^[a-z0-9][a-z0-9-]{0,199}$' then raise exception 'Formulaire HelloAsso invalide'; end if;
  if length(p_client_id) < 8 or p_client_id ~ '\s' then raise exception 'Identifiant client HelloAsso invalide'; end if;
  if p_secret is not null and (length(p_secret) < 8 or p_secret ~ '\s') then raise exception 'Clé secrète HelloAsso invalide'; end if;
  if exists (select 1 from helloasso_accounts where club_id = v_club) then
    update helloasso_accounts set org_slug = p_org, form_slug = p_form, client_id = p_client_id,
      client_secret = coalesce(p_secret, client_secret), last_error = null, updated_at = now()
    where club_id = v_club;
  else
    if p_secret is null then raise exception 'Indiquez la clé secrète HelloAsso'; end if;
    insert into helloasso_accounts (club_id, org_slug, form_slug, client_id, client_secret)
    values (v_club, p_org, p_form, p_client_id, p_secret);
  end if;
  perform audit(v_club, 'helloasso.reglage', 'Compte HelloAsso relié (' || p_org || ')', jsonb_build_object('org', p_org, 'form', p_form));
end $$;
revoke execute on function helloasso_save(text, text, text, text) from public, anon;
grant execute on function helloasso_save(text, text, text, text) to authenticated;

-- Délier le compte : les lignes et versements déjà importés restent.
create function helloasso_disconnect() returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_treasurer() then raise exception 'Réservé au trésorier et aux dirigeants'; end if;
  delete from helloasso_accounts where club_id = current_club_id();
  perform audit(current_club_id(), 'helloasso.reglage', 'Compte HelloAsso délié');
end $$;
revoke execute on function helloasso_disconnect() from public, anon;
grant execute on function helloasso_disconnect() to authenticated;

-- ---------------------------------------------------------------------------
-- Import (serveur seul, clé secrète)
-- ---------------------------------------------------------------------------

-- p_lines : [{payment_id, item_id, order_id, form_slug, amount (euros), paid_on, beneficiary, payer, answers, names: [..]}]
-- names : noms à essayer pour trouver le joueur (adhérent, puis réponses aux questions du formulaire).
-- Idempotent : une ligne déjà connue n'est pas reprise. Renvoie le nombre de lignes nouvelles.
create function helloasso_ingest(p_club uuid, p_lines jsonb) returns int
language plpgsql security definer set search_path = public as $$
declare
  l jsonb; v_season text; v_new int := 0; v_player uuid; v_name text; v_ref text;
begin
  select season into v_season from clubs where id = p_club;
  if v_season is null then raise exception 'Club inconnu'; end if;
  for l in select * from jsonb_array_elements(coalesce(p_lines, '[]'::jsonb)) loop
    insert into helloasso_payments (club_id, payment_id, item_id, order_id, form_slug, amount, paid_on,
                                    beneficiary, payer, answers, season)
    values (p_club, (l->>'payment_id')::bigint, (l->>'item_id')::bigint, (l->>'order_id')::bigint,
            left(l->>'form_slug', 200), (l->>'amount')::numeric, (l->>'paid_on')::date,
            left(l->>'beneficiary', 200), left(l->>'payer', 200), left(l->>'answers', 1000), v_season)
    on conflict do nothing;
    if not found then continue; end if;
    v_new := v_new + 1;
    v_player := null;
    for v_name in select jsonb_array_elements_text(coalesce(l->'names', '[]'::jsonb)) loop
      v_player := ha_match_player(p_club, v_name);
      exit when v_player is not null;
    end loop;
    if v_player is not null then
      v_ref := (l->>'payment_id') || '-' || (l->>'item_id');
      insert into fee_payments (club_id, player_id, season, amount, method, paid_on, cashed, note, helloasso_ref, created_by)
      values (p_club, v_player, v_season, (l->>'amount')::numeric, 'en_ligne', (l->>'paid_on')::date, true,
              left('HelloAsso, commande n° ' || (l->>'order_id'), 200), v_ref, null)
      on conflict do nothing;
    end if;
  end loop;
  update helloasso_accounts set last_sync_at = now(), last_error = null where club_id = p_club;
  return v_new;
end $$;
revoke execute on function helloasso_ingest(uuid, jsonb) from public, anon, authenticated;
grant execute on function helloasso_ingest(uuid, jsonb) to service_role;

-- ---------------------------------------------------------------------------
-- Lignes non rattachées : le trésorier choisit le joueur, ou écarte la ligne
-- ---------------------------------------------------------------------------

create function helloasso_attach(p_payment bigint, p_item bigint, p_player uuid) returns void
language plpgsql security definer set search_path = public as $$
declare r helloasso_payments; v_ref text := p_payment || '-' || p_item;
begin
  if not is_treasurer() then raise exception 'Réservé au trésorier et aux dirigeants'; end if;
  select * into r from helloasso_payments where club_id = current_club_id() and payment_id = p_payment and item_id = p_item;
  if not found then raise exception 'Paiement HelloAsso introuvable'; end if;
  if not exists (select 1 from players where id = p_player and club_id = r.club_id) then raise exception 'Joueur introuvable'; end if;
  if exists (select 1 from fee_payments where club_id = r.club_id and helloasso_ref = v_ref) then
    raise exception 'Ce paiement est déjà enregistré';
  end if;
  insert into fee_payments (club_id, player_id, season, amount, method, paid_on, cashed, note, helloasso_ref)
  values (r.club_id, p_player, r.season, r.amount, 'en_ligne', r.paid_on, true,
          left('HelloAsso, commande n° ' || r.order_id, 200), v_ref);
  update helloasso_payments set ignored = false where club_id = r.club_id and payment_id = p_payment and item_id = p_item;
  perform audit(r.club_id, 'helloasso.rattachement',
    'Paiement HelloAsso de ' || r.amount || ' € rattaché à ' || (select first_name || ' ' || last_name from players where id = p_player),
    jsonb_build_object('payment', p_payment, 'item', p_item, 'player', p_player));
end $$;
revoke execute on function helloasso_attach(bigint, bigint, uuid) from public, anon;
grant execute on function helloasso_attach(bigint, bigint, uuid) to authenticated;

create function helloasso_ignore(p_payment bigint, p_item bigint, p_ignored boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_treasurer() then raise exception 'Réservé au trésorier et aux dirigeants'; end if;
  update helloasso_payments set ignored = coalesce(p_ignored, true)
   where club_id = current_club_id() and payment_id = p_payment and item_id = p_item;
  if not found then raise exception 'Paiement HelloAsso introuvable'; end if;
end $$;
revoke execute on function helloasso_ignore(bigint, bigint, boolean) from public, anon;
grant execute on function helloasso_ignore(bigint, bigint, boolean) to authenticated;

-- Lignes de la saison, avec leur versement s'il existe (trésorier)
create function helloasso_lines(p_season text)
returns table (payment_id bigint, item_id bigint, order_id bigint, amount numeric, paid_on date, beneficiary text,
               payer text, answers text, ignored boolean, player_id uuid, player_name text)
language sql stable security definer set search_path = public as $$
  select h.payment_id, h.item_id, h.order_id, h.amount, h.paid_on, h.beneficiary, h.payer, h.answers, h.ignored,
         f.player_id, case when f.player_id is not null then p.first_name || ' ' || p.last_name end
  from helloasso_payments h
  left join fee_payments f on f.club_id = h.club_id and f.helloasso_ref = h.payment_id || '-' || h.item_id
  left join players p on p.id = f.player_id
  where h.club_id = current_club_id() and h.season = p_season and is_treasurer()
  order by h.paid_on desc, h.payment_id desc, h.item_id;
$$;
revoke execute on function helloasso_lines(text) from public, anon;
grant execute on function helloasso_lines(text) to authenticated;
