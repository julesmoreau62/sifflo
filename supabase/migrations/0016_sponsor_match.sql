-- Partenaire qui « présente » un match (encadré sur la fiche et le direct).
-- Table à part : les éducateurs modifient leurs matchs, mais seuls les dirigeants
-- attribuent un partenaire (c'est un engagement commercial du club).
-- Sans partenaire choisi, l'app affiche le partenaire de la semaine.

create table match_sponsors (
  match_id   uuid primary key references matches(id) on delete cascade,
  partner_id uuid not null references partners(id) on delete cascade,
  created_at timestamptz not null default now()
);
create index on match_sponsors (partner_id);

alter table match_sponsors enable row level security;
create policy match_sponsors_select on match_sponsors for select using (true);
create policy match_sponsors_write on match_sponsors for all using (is_admin()) with check (is_admin());
