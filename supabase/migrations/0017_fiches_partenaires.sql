-- Fiche partenaire : informations publiques en plus (activité, offre aux licenciés,
-- e-mail, horaires, réseaux), et un suivi réservé aux dirigeants dans une table à part
-- (interlocuteur, contrat, notes) : la table partners est lisible par tous.

alter table partners
  add column activity     text,
  add column member_offer text,
  add column email        text,
  add column hours        text,
  add column facebook     text,
  add column instagram    text;

create table partner_private (
  partner_id     uuid primary key references partners(id) on delete cascade,
  contact_name   text,
  contact_role   text,
  contact_phone  text,
  contact_email  text,
  amount         numeric(10, 2) check (amount is null or amount >= 0),
  contract_start date,
  contract_end   date,
  notes          text,
  updated_at     timestamptz not null default now(),
  check (contract_end is null or contract_start is null or contract_end >= contract_start)
);

create trigger partner_private_touch before update on partner_private
  for each row execute function touch_updated_at();

alter table partner_private enable row level security;
create policy partner_private_admin on partner_private for all using (is_admin()) with check (is_admin());
