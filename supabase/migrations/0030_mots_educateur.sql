-- Mots de l'éducateur au joueur (objectif, encouragement), dans son espace privé.
-- Lus par : l'encadrement du joueur et les dirigeants, le joueur lui-même, ses parents (my_player_ids).
-- Écrits par : l'encadrement du joueur et les dirigeants, en leur nom. Pas de modification, suppression par l'auteur ou un dirigeant.

create table player_notes (
  id         uuid primary key default gen_random_uuid(),
  club_id    uuid not null default current_club_id() references clubs (id) on delete cascade,
  player_id  uuid not null,
  author_id  uuid references profiles (id) on delete set null,
  body       text not null check (char_length(btrim(body)) between 1 and 1000),
  created_at timestamptz not null default now(),
  constraint player_notes_player_id_fkey foreign key (club_id, player_id) references players (club_id, id) on delete cascade
);
create index on player_notes (player_id, created_at desc);

alter table player_notes enable row level security;
create policy club_scope on player_notes as restrictive for all
  using (club_id = (select current_club_id()))
  with check (club_id = (select current_club_id()));
create policy player_notes_select on player_notes for select
  using (is_staff_of_player(player_id) or player_id in (select my_player_ids()));
create policy player_notes_insert on player_notes for insert
  with check (is_staff_of_player(player_id) and author_id = auth.uid());
create policy player_notes_delete on player_notes for delete
  using (author_id = auth.uid() or is_admin());
