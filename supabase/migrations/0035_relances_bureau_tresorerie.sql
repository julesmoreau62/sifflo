-- Bureau : relances depuis la vue d'ensemble des dossiers, et livre de trésorerie.
--
-- 1. Relances : le trésorier relance les cotisations dues, le secrétariat les dossiers incomplets,
--    pour tout le club ou une équipe. Même garde-fou que la relance de l'éducateur (une par 20 heures
--    et par joueur, colonne reminded_at partagée) ; une ligne au journal par envoi.
-- 2. Trésorerie : recettes et dépenses hors cotisations (buvette, arbitrage, engagements…), réservées
--    au trésorier, inscrites au journal.

-- ---------------------------------------------------------------------------
-- Relances du bureau
-- ---------------------------------------------------------------------------

create function bureau_reminders(p_season text, p_kind text, p_team uuid default null)
returns table (player_id uuid, licence_ok boolean, fee_paid boolean, health health_doc, fee_left numeric)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare
  v_club uuid := current_club_id();
  v_count int;
begin
  if p_kind = 'cotisation' then
    if not is_treasurer() then raise exception 'Relance des cotisations : réservé au trésorier'; end if;
  elsif p_kind = 'dossier' then
    if not is_secretary() then raise exception 'Relance des dossiers : réservé au secrétariat'; end if;
  else
    raise exception 'Relance inconnue';
  end if;
  if p_team is not null and not exists (select 1 from teams t where t.id = p_team and t.club_id = v_club) then
    raise exception 'Équipe introuvable';
  end if;

  -- Un dossier (vide) pour chaque joueur des effectifs concernés
  insert into player_licences (club_id, player_id, season, updated_by)
  select distinct tp.club_id, tp.player_id, p_season, auth.uid()
  from team_players tp
  where tp.club_id = v_club and (p_team is null or tp.team_id = p_team)
  on conflict do nothing;

  return query
  with sent as (
    update player_licences l set reminded_at = now()
    where l.club_id = v_club and l.season = p_season
      and exists (select 1 from team_players tp
                  where tp.player_id = l.player_id and tp.club_id = v_club and (p_team is null or tp.team_id = p_team))
      and case p_kind when 'cotisation' then not l.fee_paid
                      else not (l.licence_ok and l.health <> 'missing') end
      and (l.reminded_at is null or l.reminded_at < now() - interval '20 hours')
    returning l.player_id, l.licence_ok, l.fee_paid, l.health, l.fee_amount
  )
  select s.player_id, s.licence_ok, s.fee_paid, s.health,
         -- Reste dû, inconnu sans tarif
         case when fee_expected(s.player_id, p_season) is null then null
              else greatest(fee_expected(s.player_id, p_season) - coalesce(s.fee_amount, 0), 0) end
  from sent s;

  get diagnostics v_count = row_count;
  if v_count > 0 then
    perform audit(v_club, 'relance',
      case p_kind when 'cotisation' then 'Relance des cotisations dues' else 'Relance des dossiers incomplets' end
        || ' : ' || v_count || ' joueur' || case when v_count > 1 then 's' else '' end
        || coalesce(' (' || (select short_name from teams where id = p_team) || ')', ''),
      jsonb_build_object('kind', p_kind, 'season', p_season, 'team_id', p_team, 'players', v_count));
  end if;
end $$;
revoke execute on function bureau_reminders(text, text, uuid) from public, anon;
grant execute on function bureau_reminders(text, text, uuid) to authenticated;

-- La vue d'ensemble du bureau indique la dernière relance
drop function licence_overview(text);
create function licence_overview(p_season text)
returns table (player_id uuid, first_name text, last_name text, teams text, licence_ok boolean, fee_paid boolean,
               fee_amount numeric, fee_method text, fee_paid_on date, health health_doc, note text,
               fee_due numeric, fee_expected numeric, payments int, reminded_at timestamptz)
language sql stable security definer set search_path = public as $$
  select p.id, p.first_name, p.last_name,
         (select string_agg(t.short_name, ', ' order by t.sort_order)
            from team_players tp join teams t on t.id = tp.team_id where tp.player_id = p.id),
         coalesce(l.licence_ok, false), coalesce(l.fee_paid, false), l.fee_amount, l.fee_method, l.fee_paid_on,
         coalesce(l.health, 'missing'), l.note, l.fee_due, fee_expected(p.id, p_season),
         (select count(*)::int from fee_payments f where f.player_id = p.id and f.season = p_season),
         l.reminded_at
  from players p
  left join player_licences l on l.player_id = p.id and l.season = p_season
  where p.club_id = current_club_id() and (is_treasurer() or is_secretary())
    and exists (select 1 from team_players tp where tp.player_id = p.id)
  order by p.last_name, p.first_name;
$$;
revoke execute on function licence_overview(text) from public, anon;
grant execute on function licence_overview(text) to authenticated;

-- ---------------------------------------------------------------------------
-- Livre de trésorerie
-- ---------------------------------------------------------------------------

create table ledger_entries (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null default current_club_id() references clubs (id) on delete cascade,
  season text not null check (season ~ '^\d{4}-\d{4}$'),
  entry_date date not null default current_date,
  direction text not null check (direction in ('recette', 'depense')),
  category text not null check (category in ('buvette', 'evenement', 'partenariat', 'subvention', 'don', 'arbitrage',
                                             'engagement', 'equipement', 'deplacement', 'assurance', 'entretien', 'autre')),
  label text not null check (length(label) between 1 and 120),
  amount numeric(9, 2) not null check (amount > 0),
  method text check (method is null or method in ('especes', 'cheque', 'virement', 'carte', 'autre')),
  note text check (note is null or length(note) <= 200),
  created_by uuid default auth.uid() references profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
create index ledger_entries_club_idx on ledger_entries (club_id, season, entry_date);
alter table ledger_entries enable row level security;
create policy club_scope on ledger_entries as restrictive for all
  using (club_id = (select current_club_id())) with check (club_id = (select current_club_id()));
create policy ledger_entries_treasurer on ledger_entries for all using (is_treasurer()) with check (is_treasurer());

create function audit_ledger_entries() returns trigger
language plpgsql security definer set search_path = public as $$
declare r ledger_entries;
begin
  if tg_op = 'DELETE' then r := old; else r := new; end if;
  perform audit(r.club_id, 'tresorerie',
    case r.direction when 'recette' then 'Recette' else 'Dépense' end
      || case tg_op when 'INSERT' then ' ajoutée' when 'DELETE' then ' supprimée' else ' modifiée' end
      || ' : ' || r.label || ' (' || replace(r.amount::text, '.', ',') || ' €)',
    jsonb_build_object('entry_id', r.id, 'direction', r.direction, 'category', r.category, 'amount', r.amount));
  return null;
end $$;
create trigger ledger_entries_audit after insert or update or delete on ledger_entries
  for each row execute function audit_ledger_entries();
