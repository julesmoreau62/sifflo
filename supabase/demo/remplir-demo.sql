-- Club de démo, pour une installation d'ESSAI créée avec --nom="Demo" (jamais celle d'un vrai club) : fiche aux couleurs de Sifflo et données inventées.
-- À coller dans l'éditeur SQL de Supabase. Relançable : il efface puis recrée les données du club « demo »
-- (équipes, joueurs, matchs, actualités, événements, partenaires) ; les comptes et membres du club sont conservés.
-- Les dates sont calculées à partir d'aujourd'hui : relancer le script remet la démo à jour.
-- Testé par `npm run test:demo` (supabase/tests/demo.test.mjs).
begin;

do $$
declare
  v_club uuid;
  v_s1 uuid; v_s2 uuid; v_u15 uuid; v_u11 uuid;
  -- dimanche de la semaine en cours (heure de Paris)
  v_sun date := date_trunc('week', (now() at time zone 'Europe/Paris'))::date + 6;
  v_ids uuid[];
  v_match uuid;
  v_kick timestamptz;
  v_scorers uuid[];
  i int; k int;
  r record;
  -- Seniors 1 : 6 journées jouées (adversaire, à domicile, buts pour, buts contre), puis 4 à venir
  s1_played constant text[][] := array[
    ['SC Morvaine', 't', '3', '1'],
    ['US Pélissac', 'f', '2', '2'],
    ['ES Quenteuil', 't', '1', '0'],
    ['US Corbanne', 'f', '4', '2'],
    ['Entente Lorvanne', 't', '0', '1'],
    ['Olympique Barvignac', 'f', '2', '1']];
  s1_next constant text[][] := array[
    ['AS Ravenoux', 't'], ['FC Vallombre', 'f'], ['AS Tilleray', 't'], ['Saint-Évrin FC', 'f']];
begin
  select id into v_club from clubs where slug = 'demo';
  if v_club is null then
    raise exception 'Club « demo » introuvable : le créer d''abord avec scripts/creer-club.mjs --nom="Demo"';
  end if;
  -- Contexte de club, comme l'en-tête x-club-id de l'appli (lu par current_club_id() et les fonctions du club)
  perform set_config('request.headers', json_build_object('x-club-id', v_club)::text, true);
  perform setseed(0.42);

  -- Fiche du club aux couleurs de Sifflo
  update clubs set
    name = 'FC Sifflo', short_name = 'SIF', motto = 'Bienvenue sur la démo Sifflo',
    season = '2026-2027', home_team_short_name = 'S1',
    crest_url = '/icons/sifflo-ecusson.png',
    icon_url = '/icons/sifflo-ecusson.png',
    primary_color = '#0b0b0c', accent_color = '#ffffff',
    stadium_name = 'Stade des Tilleuls',
    stadium_address = 'Stade des Tilleuls, 1 allée du Stade',
    stadium_access = 'Parking gratuit devant le stade, vestiaires à gauche de l''entrée.'
  where id = v_club;

  -- Remise à zéro des données de démo (les tables liées suivent par cascade)
  delete from teams where club_id = v_club;
  delete from players where club_id = v_club;
  delete from news where club_id = v_club;
  delete from club_events where club_id = v_club;
  delete from partners where club_id = v_club;

  -- Équipes
  insert into teams (club_id, name, short_name, category, sort_order, half_minutes, standings_up, standings_down, competition)
  values (v_club, 'Seniors 1', 'S1', 'Seniors', 1, 45, 2, 2, 'Seniors D1') returning id into v_s1;
  insert into teams (club_id, name, short_name, category, sort_order, half_minutes, competition)
  values (v_club, 'Seniors 2', 'S2', 'Seniors', 2, 45, 'Seniors D3') returning id into v_s2;
  insert into teams (club_id, name, short_name, category, sort_order, half_minutes, standings_up, standings_down, competition)
  values (v_club, 'U15', 'U15', 'U15 - U14', 3, 35, 1, 2, 'U15 D2') returning id into v_u15;
  insert into teams (club_id, name, short_name, category, sort_order, half_minutes)
  values (v_club, 'U11', 'U11', 'Foot à 8 · plateaux', 4, 25) returning id into v_u11;

  insert into training_slots (club_id, team_id, weekday, start_time, end_time, place) values
    (v_club, v_s1, 2, '19:30', '21:00', 'Stade des Tilleuls'),
    (v_club, v_s1, 4, '19:30', '21:00', 'Stade des Tilleuls'),
    (v_club, v_s2, 3, '19:30', '21:00', 'Stade des Tilleuls'),
    (v_club, v_u15, 3, '14:00', '15:30', 'Stade des Tilleuls'),
    (v_club, v_u15, 5, '18:00', '19:30', 'Stade des Tilleuls'),
    (v_club, v_u11, 3, '10:00', '11:30', 'Stade des Tilleuls');

  -- Séances datées tirées des créneaux : 2 semaines passées et 4 à venir (weekday 1 = lundi, comme isodow)
  insert into trainings (club_id, team_id, slot_id, starts_at, ends_at, place)
  select v_club, s.team_id, s.id,
         (d + s.start_time) at time zone 'Europe/Paris', (d + s.end_time) at time zone 'Europe/Paris', s.place
  from training_slots s
  cross join generate_series(v_sun - 20, v_sun + 28, interval '1 day') g(day)
  cross join lateral (select g.day::date d) x
  where s.club_id = v_club and extract(isodow from d) = s.weekday;

  -- Joueurs (noms inventés). Adultes : visibles sur la page publique de l'équipe ; jeunes : réservés à l'encadrement.
  for r in
    select * from (values
      -- équipe, prénom, nom, numéro, poste, pied, naissance
      ('S1', 'Lucas', 'Verdier', 1, 'Gardien', 'droit', date '1996-03-14'),
      ('S1', 'Hugo', 'Marchal', 2, 'Défenseur', 'droit', date '1998-07-02'),
      ('S1', 'Nathan', 'Collard', 3, 'Défenseur', 'gauche', date '1999-01-21'),
      ('S1', 'Théo', 'Brunel', 4, 'Défenseur', 'droit', date '1995-11-09'),
      ('S1', 'Maxime', 'Delattre', 5, 'Défenseur', 'droit', date '2000-05-30'),
      ('S1', 'Antoine', 'Fournel', 6, 'Milieu', 'droit', date '1997-09-12'),
      ('S1', 'Julien', 'Carpentier', 7, 'Ailier', 'gauche', date '2001-02-17'),
      ('S1', 'Kévin', 'Lemaire', 8, 'Milieu', 'droit', date '1994-06-25'),
      ('S1', 'Yanis', 'Benali', 9, 'Attaquant', 'droit', date '2002-04-03'),
      ('S1', 'Romain', 'Delcourt', 10, 'Milieu offensif', 'deux', date '1998-12-01'),
      ('S1', 'Mehdi', 'Haddad', 11, 'Ailier', 'droit', date '2003-08-19'),
      ('S1', 'Thomas', 'Wallet', 12, 'Défenseur', 'gauche', date '1996-10-07'),
      ('S1', 'Florian', 'Dubreuil', 13, 'Milieu', 'droit', date '1999-03-28'),
      ('S1', 'Bastien', 'Leclercq', 14, 'Attaquant', 'gauche', date '2004-01-15'),
      ('S1', 'Alexis', 'Morel', 15, 'Milieu', 'droit', date '2000-09-09'),
      ('S1', 'Damien', 'Picard', 16, 'Gardien', 'droit', date '1993-05-22'),
      ('S2', 'Quentin', 'Lefebvre', 1, 'Gardien', 'droit', date '1990-02-11'),
      ('S2', 'Sébastien', 'Roussel', 2, 'Défenseur', 'droit', date '1988-08-30'),
      ('S2', 'Jérémy', 'Caron', 3, 'Défenseur', 'gauche', date '1992-04-18'),
      ('S2', 'Vincent', 'Hennebert', 4, 'Défenseur', 'droit', date '1991-12-24'),
      ('S2', 'Mathieu', 'Gosselin', 5, 'Défenseur', 'droit', date '1994-07-07'),
      ('S2', 'Arnaud', 'Desmet', 6, 'Milieu', 'droit', date '1989-03-03'),
      ('S2', 'Cédric', 'Vasseur', 7, 'Ailier', 'droit', date '1995-10-16'),
      ('S2', 'Guillaume', 'Pruvost', 8, 'Milieu', 'gauche', date '1993-01-29'),
      ('S2', 'Nicolas', 'Ducrocq', 9, 'Attaquant', 'droit', date '1990-06-12'),
      ('S2', 'Benoît', 'Lagache', 10, 'Milieu', 'droit', date '1987-11-05'),
      ('S2', 'Samuel', 'Bernard', 11, 'Attaquant', 'droit', date '1996-09-21'),
      ('S2', 'Loïc', 'Fontaine', 12, 'Défenseur', 'droit', date '1992-02-08'),
      ('S2', 'Adrien', 'Ledoux', 13, 'Milieu', 'deux', date '1997-05-14'),
      ('S2', 'Rémi', 'Bouchez', 14, 'Ailier', 'gauche', date '1998-08-27'),
      ('U15', 'Noah', 'Delannoy', 1, 'Gardien', 'droit', date '2012-02-10'),
      ('U15', 'Ethan', 'Sauvage', 2, 'Défenseur', 'droit', date '2012-05-19'),
      ('U15', 'Louis', 'Thery', 3, 'Défenseur', 'gauche', date '2013-01-07'),
      ('U15', 'Gabin', 'Masson', 4, 'Défenseur', 'droit', date '2012-09-23'),
      ('U15', 'Raphaël', 'Coulon', 5, 'Défenseur', 'droit', date '2012-11-30'),
      ('U15', 'Sacha', 'Bailleul', 6, 'Milieu', 'droit', date '2013-03-15'),
      ('U15', 'Timéo', 'Dupuis', 7, 'Ailier', 'gauche', date '2012-07-04'),
      ('U15', 'Adam', 'Kaci', 8, 'Milieu', 'droit', date '2012-04-26'),
      ('U15', 'Léo', 'Hautecoeur', 9, 'Attaquant', 'droit', date '2012-12-12'),
      ('U15', 'Mathis', 'Rivière', 10, 'Milieu offensif', 'droit', date '2013-02-01'),
      ('U15', 'Nolan', 'Cuvelier', 11, 'Ailier', 'droit', date '2012-08-18'),
      ('U15', 'Enzo', 'Bocquet', 12, 'Défenseur', 'gauche', date '2013-06-09'),
      ('U15', 'Paul', 'Vanhove', 13, 'Milieu', 'droit', date '2012-10-02'),
      ('U15', 'Tom', 'Lambin', 14, 'Attaquant', 'droit', date '2013-04-20'),
      ('U11', 'Jonas', 'Merlin', null, null, null, date '2016-03-11'),
      ('U11', 'Arthur', 'Claeys', null, null, null, date '2016-06-27'),
      ('U11', 'Lina', 'Desprez', null, null, null, date '2016-01-30'),
      ('U11', 'Malo', 'Hochart', null, null, null, date '2017-02-14'),
      ('U11', 'Nina', 'Bultel', null, null, null, date '2016-09-05'),
      ('U11', 'Liam', 'Ricouart', null, null, null, date '2016-11-19'),
      ('U11', 'Marius', 'Lebrun', null, null, null, date '2017-04-08'),
      ('U11', 'Zoé', 'Dhennin', null, null, null, date '2016-07-22'),
      ('U11', 'Elio', 'Tison', null, null, null, date '2016-05-03'),
      ('U11', 'Robin', 'Facon', null, null, null, date '2017-01-25')
    ) as t(team, first_name, last_name, shirt, pos, foot, birth)
  loop
    with p as (
      insert into players (club_id, first_name, last_name, shirt_number, position, strong_foot, birth_date, joined_year)
      values (v_club, r.first_name, r.last_name, r.shirt, r.pos, r.foot, r.birth, 2018 + (r.shirt % 7))
      returning id
    )
    insert into team_players (club_id, team_id, player_id)
    select v_club, case r.team when 'S1' then v_s1 when 'S2' then v_s2 when 'U15' then v_u15 else v_u11 end, p.id from p;
  end loop;

  -- Seniors 1 : journées jouées avec la chronologie (buts, passes, cartons), le score suit les buts
  select array_agg(p.id order by p.shirt_number) into v_ids
  from team_players tp join players p on p.id = tp.player_id
  where tp.team_id = v_s1 and p.position <> 'Gardien';
  for i in 1 .. array_length(s1_played, 1) loop
    v_kick := ((v_sun - 7 * (array_length(s1_played, 1) - i + 1)) + time '15:00') at time zone 'Europe/Paris';
    insert into matches (club_id, team_id, opponent, is_home, kickoff, venue, address, competition, status, period, live_started_at, second_half_at, ended_at)
    values (v_club, v_s1, s1_played[i][1], s1_played[i][2]::boolean, v_kick,
            case when s1_played[i][2]::boolean then 'Stade des Tilleuls' end,
            case when s1_played[i][2]::boolean then 'Stade des Tilleuls, 1 allée du Stade' end,
            'Seniors D1 · J' || i, 'played', 2, v_kick, v_kick + interval '60 minutes', v_kick + interval '110 minutes')
    returning id into v_match;
    -- buteurs tirés dans l'effectif (attaquants et milieux plus souvent), chacun avec un passeur différent
    v_scorers := array[v_ids[8], v_ids[9], v_ids[10], v_ids[6], v_ids[13], v_ids[5], v_ids[10], v_ids[8]];
    for k in 1 .. s1_played[i][3]::int loop
      insert into match_events (club_id, match_id, kind, side, minute, player_id, assist_player_id)
      values (v_club, v_match, 'goal', 'club', 5 + floor(random() * 85)::int,
              v_scorers[1 + floor(random() * 8)::int], null);
    end loop;
    for k in 1 .. s1_played[i][4]::int loop
      insert into match_events (club_id, match_id, kind, side, minute)
      values (v_club, v_match, 'goal', 'opp', 5 + floor(random() * 85)::int);
    end loop;
    insert into match_events (club_id, match_id, kind, side, minute, player_id)
    values (v_club, v_match, 'yellow', 'club', 30 + floor(random() * 55)::int, v_ids[2 + floor(random() * 5)::int]);
  end loop;
  -- Seniors 1 : convocation, composition en 4-4-2 et un changement sur chaque match joué (stats des cartes de joueur)
  for r in select id, kickoff from matches where club_id = v_club and team_id = v_s1 and status = 'played' loop
    update matches set formation = '4-4-2' where id = r.id;
    insert into convocations (club_id, match_id, meet_at, meet_place, published, published_at)
    values (v_club, r.id, r.kickoff - interval '75 minutes', 'Vestiaires', true, r.kickoff - interval '3 days');
    insert into convocation_players (club_id, convocation_id, player_id, response, responded_at)
    select v_club, c.id, p.id, (case when p.shirt_number = 16 then 'absent' else 'present' end)::conv_response, r.kickoff - interval '2 days'
    from convocations c, team_players tp join players p on p.id = tp.player_id
    where c.match_id = r.id and tp.team_id = v_s1 and p.shirt_number <= 16;
    insert into match_lineups (club_id, match_id, player_id, role, slot)
    select v_club, r.id, p.id, case when s.slot is null then 'sub' else 'starter' end::lineup_role, s.slot
    from team_players tp join players p on p.id = tp.player_id
    join (values (1, 0), (3, 1), (4, 2), (5, 3), (2, 4), (7, 5), (6, 6), (8, 7), (11, 8), (10, 9), (9, 10),
                 (13, null), (14, null), (15, null)) as s(shirt, slot) on s.shirt = p.shirt_number
    where tp.team_id = v_s1;
    insert into match_substitutions (club_id, match_id, minute, player_out, player_in)
    select v_club, r.id, 70, o.id, i.id
    from players o, players i, team_players a, team_players b
    where a.team_id = v_s1 and b.team_id = v_s1 and o.id = a.player_id and i.id = b.player_id
      and o.shirt_number = 7 and i.shirt_number = 14;
  end loop;

  -- passes décisives : un coéquipier différent du buteur sur la plupart des buts
  update match_events e set assist_player_id = (
      select x from unnest(v_ids) x where x is distinct from e.player_id order by random() limit 1)
  where e.club_id = v_club and e.kind = 'goal' and e.side = 'club' and random() < 0.7;

  -- Seniors 1 : prochaines journées et un match de coupe
  for i in 1 .. array_length(s1_next, 1) loop
    insert into matches (club_id, team_id, opponent, is_home, kickoff, venue, address, competition)
    values (v_club, v_s1, s1_next[i][1], s1_next[i][2]::boolean,
            ((v_sun + 7 * i) + time '15:00') at time zone 'Europe/Paris',
            case when s1_next[i][2]::boolean then 'Stade des Tilleuls' end,
            case when s1_next[i][2]::boolean then 'Stade des Tilleuls, 1 allée du Stade' end,
            'Seniors D1 · J' || (array_length(s1_played, 1) + i));
  end loop;
  -- ce dimanche (ou le suivant si on est déjà dimanche soir) : coupe à domicile
  v_kick := (v_sun + case when now() > ((v_sun + time '14:30') at time zone 'Europe/Paris') then 7 * 5 else 0 end + time '14:30') at time zone 'Europe/Paris';
  insert into matches (club_id, team_id, opponent, is_home, kickoff, venue, address, competition, formation)
  values (v_club, v_s1, 'JS Haute-Lande', true, v_kick,
          'Stade des Tilleuls', 'Stade des Tilleuls, 1 allée du Stade', 'Coupe du district · 4e tour', '4-4-2')
  returning id into v_match;

  -- Coupe : convocation publiée (13 présents, 1 absent, 2 sans réponse) et composition en 4-4-2
  insert into convocations (club_id, match_id, meet_at, meet_place, message, published, published_at)
  values (v_club, v_match, v_kick - interval '75 minutes', 'Vestiaires du Stade des Tilleuls',
          'Tenue du club, chaussures moulées et vissées.', true, now() - interval '2 days');
  insert into convocation_players (club_id, convocation_id, player_id, response, responded_at)
  select v_club, c.id, p.id,
         (case when p.shirt_number = 12 then 'absent' when p.shirt_number in (15, 16) then 'pending' else 'present' end)::conv_response,
         case when p.shirt_number not in (15, 16) then now() - interval '1 day' end
  from convocations c, team_players tp join players p on p.id = tp.player_id
  where c.match_id = v_match and tp.team_id = v_s1;
  -- place 0 = gardien, puis défense, milieu et attaque de gauche à droite (src/lib/lineup.ts)
  insert into match_lineups (club_id, match_id, player_id, role, slot)
  select v_club, v_match, p.id, case when s.slot is null then 'sub' else 'starter' end::lineup_role, s.slot
  from team_players tp join players p on p.id = tp.player_id
  join (values (1, 0), (3, 1), (4, 2), (5, 3), (2, 4), (7, 5), (6, 6), (8, 7), (11, 8), (10, 9), (9, 10),
               (13, null), (14, null)) as s(shirt, slot) on s.shirt = p.shirt_number
  where tp.team_id = v_s1;

  -- Même dimanche, même terrain : un amical des Seniors 2 qui chevauche la coupe (conflit du planning)
  insert into matches (club_id, team_id, opponent, is_home, kickoff, venue, competition)
  values (v_club, v_s2, 'US Brumières', true, v_kick - interval '90 minutes', 'Stade des Tilleuls', 'Match amical');
  -- Samedi : plateau U11 à domicile et amical U15 sur le même terrain
  insert into matches (club_id, team_id, opponent, is_home, kickoff, ends_at, venue, competition, kind)
  values (v_club, v_u11, 'US Corbanne, AS Tilleray, SC Morvaine', true,
          ((v_kick at time zone 'Europe/Paris')::date - 1 + time '10:00') at time zone 'Europe/Paris',
          ((v_kick at time zone 'Europe/Paris')::date - 1 + time '12:00') at time zone 'Europe/Paris',
          'Stade des Tilleuls', 'Plateau U11', 'plateau');
  insert into matches (club_id, team_id, opponent, is_home, kickoff, venue, competition)
  values (v_club, v_u15, 'ES Quenteuil', true,
          ((v_kick at time zone 'Europe/Paris')::date - 1 + time '11:00') at time zone 'Europe/Paris', 'Stade des Tilleuls', 'Match amical');

  -- Seniors 2 et U15 : résultats saisis sans chronologie, puis matchs à venir
  insert into matches (club_id, team_id, opponent, is_home, kickoff, venue, competition, status, score_for, score_against)
  select v_club, v_s2, t.opp, t.home, ((v_sun - 7 * t.w) + time '13:00') at time zone 'Europe/Paris',
         case when t.home then 'Stade des Tilleuls' end, 'Seniors D3 · J' || (6 - t.w), 'played', t.sf, t.sa
  from (values ('AS Ravenoux 2', true, 5, 2, 2), ('Entente Lorvanne 2', false, 4, 1, 3), ('FC Vallombre 2', true, 3, 3, 0),
               ('US Brumières', false, 2, 1, 1), ('SC Morvaine 2', true, 1, 4, 2)) as t(opp, home, w, sf, sa);
  insert into matches (club_id, team_id, opponent, is_home, kickoff, venue, competition)
  select v_club, v_s2, t.opp, t.home, ((v_sun + 7 * t.w) + time '13:00') at time zone 'Europe/Paris',
         case when t.home then 'Stade des Tilleuls' end, 'Seniors D3 · J' || (5 + t.w)
  from (values ('US Pélissac 2', false, 1), ('AS Tilleray 2', true, 2), ('ES Quenteuil 2', false, 3)) as t(opp, home, w);

  insert into matches (club_id, team_id, opponent, is_home, kickoff, venue, competition, status, score_for, score_against)
  select v_club, v_u15, t.opp, t.home, ((v_sun - 1 - 7 * t.w) + time '14:00') at time zone 'Europe/Paris',
         case when t.home then 'Stade des Tilleuls' end, 'U15 D2 · J' || (6 - t.w), 'played', t.sf, t.sa
  from (values ('US Pélissac', true, 5, 4, 1), ('Olympique Barvignac', false, 4, 2, 2), ('AS Ravenoux', true, 3, 5, 0),
               ('Entente Lorvanne', false, 2, 0, 3), ('US Corbanne', true, 1, 3, 1)) as t(opp, home, w, sf, sa);
  insert into matches (club_id, team_id, opponent, is_home, kickoff, venue, competition)
  select v_club, v_u15, t.opp, t.home, ((v_sun - 1 + 7 * t.w) + time '14:00') at time zone 'Europe/Paris',
         case when t.home then 'Stade des Tilleuls' end, 'U15 D2 · J' || (5 + t.w)
  from (values ('SC Morvaine', false, 1), ('FC Vallombre', true, 2), ('Saint-Évrin FC', false, 3)) as t(opp, home, w);

  -- U11 : plateaux du samedi matin (ni score ni direct) ; « opponent » = clubs présents
  insert into matches (club_id, team_id, opponent, is_home, kickoff, ends_at, venue, competition, kind)
  select v_club, v_u11, t.opp, t.home,
         ((v_sun - 1 + 7 * t.w) + time '10:00') at time zone 'Europe/Paris',
         ((v_sun - 1 + 7 * t.w) + time '12:00') at time zone 'Europe/Paris',
         t.venue, 'Plateau U11', 'plateau'
  from (values ('US Pélissac, AS Tilleray, FC Vallombre', false, -1, 'Stade de Pélissac'),
               ('SC Morvaine, US Corbanne, ES Quenteuil', true, 1, 'Stade des Tilleuls'),
               ('US Corbanne, Entente Lorvanne, AS Ravenoux', false, 2, 'Complexe sportif de Corbanne')) as t(opp, home, w, venue);

  -- Classements
  insert into standings (club_id, team_id, position, team_name, is_club, played, won, drawn, lost, goals_for, goals_against, points)
  select v_club, v_s1, t.* from (values
    (1, 'Entente Lorvanne', false, 6, 5, 1, 0, 15, 4, 16),
    (2, 'US Pélissac', false, 6, 4, 2, 0, 11, 5, 14),
    (3, 'FC Sifflo', true, 6, 4, 1, 1, 12, 7, 13),
    (4, 'AS Ravenoux', false, 6, 3, 2, 1, 10, 7, 11),
    (5, 'FC Vallombre', false, 6, 3, 1, 2, 9, 8, 10),
    (6, 'SC Morvaine', false, 6, 2, 3, 1, 8, 7, 9),
    (7, 'ES Quenteuil', false, 6, 2, 2, 2, 7, 8, 8),
    (8, 'Olympique Barvignac', false, 6, 2, 1, 3, 8, 10, 7),
    (9, 'AS Tilleray', false, 6, 1, 3, 2, 6, 8, 6),
    (10, 'US Corbanne', false, 6, 1, 2, 3, 5, 9, 5),
    (11, 'Saint-Évrin FC', false, 6, 1, 1, 4, 4, 11, 4),
    (12, 'JS Haute-Lande', false, 6, 0, 1, 5, 3, 14, 1)) as t;
  insert into standings (club_id, team_id, position, team_name, is_club, played, won, drawn, lost, goals_for, goals_against, points)
  select v_club, v_u15, t.* from (values
    (1, 'AS Ravenoux', false, 5, 4, 1, 0, 17, 4, 13),
    (2, 'FC Sifflo', true, 5, 3, 1, 1, 14, 7, 10),
    (3, 'Entente Lorvanne', false, 5, 3, 0, 2, 11, 8, 9),
    (4, 'US Corbanne', false, 5, 2, 2, 1, 9, 8, 8),
    (5, 'SC Morvaine', false, 5, 2, 1, 2, 8, 9, 7),
    (6, 'Olympique Barvignac', false, 5, 1, 2, 2, 7, 10, 5),
    (7, 'FC Vallombre', false, 5, 1, 1, 3, 6, 12, 4),
    (8, 'US Pélissac', false, 5, 0, 2, 3, 4, 13, 2)) as t;

  -- Actualités
  insert into news (club_id, title, body, category, important, published_at, featured_at) values
    (v_club, 'Bienvenue sur la démo Sifflo',
     'Ceci est un club fictif pour découvrir Sifflo : calendrier, résultats en direct, convocations, effectifs, actualités et vie du club, sur le téléphone de chaque licencié et de chaque parent. Les équipes, joueurs et adversaires sont inventés.',
     'Club', true, now() - interval '2 hours', now() - interval '2 hours'),
    (v_club, 'Les Seniors 1 s''imposent 2-1 à Barvignac',
     'Belle victoire à l''extérieur pour la Une, qui reste sur le podium. Prochain rendez-vous dimanche au Stade des Tilleuls : venez nombreux !',
     'Seniors', false, now() - interval '1 day', null),
    (v_club, 'Tournoi de Noël des U11',
     'Le traditionnel tournoi de Noël des U11 aura lieu au gymnase. Les parents qui souhaitent aider à la buvette peuvent s''inscrire comme bénévoles dans l''appli.',
     'École de foot', false, now() - interval '4 days', null);

  -- Événements du club
  insert into club_events (club_id, title, description, category, starts_at, ends_at, place, price, capacity) values
    (v_club, 'Loto du club', 'Grand loto annuel : nombreux lots, buvette et petite restauration sur place.', 'Animation',
     ((v_sun + 13) + time '14:00') at time zone 'Europe/Paris', ((v_sun + 13) + time '19:00') at time zone 'Europe/Paris',
     'Salle des fêtes', '3 € le carton', 200),
    (v_club, 'Repas de fin d''année', 'Repas convivial des licenciés, parents et bénévoles.', 'Repas',
     ((v_sun + 20) + time '19:30') at time zone 'Europe/Paris', null, 'Club-house du Stade des Tilleuls', '15 €', 80);

  -- Partenaires fictifs, logos servis par l'appli (public/partenaires-demo)
  insert into partners (club_id, name, tier, activity, description, member_offer, address, hours, logo_url, sort_order, sponsor_of_week) values
    (v_club, 'Boulangerie du Stade', 'major', 'Boulangerie', 'Partenaire maillot des Seniors 1 depuis 2019.',
     'Une viennoiserie offerte le samedi matin aux licenciés.', '3 rue du Stade', 'Du mardi au dimanche, 6 h 30 – 19 h 30', '/partenaires-demo/boulangerie-du-stade.svg', 1, true),
    (v_club, 'Garage des Tilleuls', 'major', 'Garage automobile', 'Partenaire des déplacements : le minibus du club est entretenu au garage.',
     '10 % sur l''entretien et les pneus.', '12 avenue des Tilleuls', 'Du lundi au vendredi, 8 h – 18 h 30', '/partenaires-demo/garage-des-tilleuls.svg', 2, false),
    (v_club, 'Delmotte Assurances', 'official', 'Assurances', 'Assure le club-house et les véhicules des bénévoles.',
     'Bilan d''assurance offert aux familles du club.', '5 rue de la République', null, '/partenaires-demo/delmotte-assurances.svg', 3, false),
    (v_club, 'Pizzeria La Lucarne', 'official', 'Restauration', 'Le rendez-vous d''après-match des Seniors.',
     'Une boisson offerte sur présentation de la carte de licencié.', '8 place de la Mairie', 'Tous les soirs sauf le lundi', '/partenaires-demo/pizzeria-la-lucarne.svg', 4, false),
    (v_club, 'Menuiserie Hennart', 'official', 'Menuiserie', 'A fabriqué les bancs de touche du Stade des Tilleuls.',
     null, 'Zone artisanale des Prés', null, '/partenaires-demo/menuiserie-hennart.svg', 5, false),
    (v_club, 'Pharmacie de la Place', 'supporter', 'Pharmacie', 'Fournit la trousse de secours de chaque équipe.',
     null, '1 place de la Mairie', null, '/partenaires-demo/pharmacie-de-la-place.svg', 6, false),
    (v_club, 'Le Café des Sports', 'supporter', 'Bar', 'Diffuse les matchs des Seniors 1 à l''extérieur.',
     'Le café à 1 € pour les licenciés.', '2 rue du Stade', null, '/partenaires-demo/cafe-des-sports.svg', 7, false),
    (v_club, 'Atelier Pétale', 'supporter', 'Fleuriste', 'Fleurit le club-house pour le repas de fin d''année.',
     null, '14 rue des Écoles', null, '/partenaires-demo/atelier-petale.svg', 8, false),
    (v_club, 'Transports Lemerle', 'supporter', 'Transport', 'Prête un car pour les grands déplacements des jeunes.',
     null, 'Route de Corbanne', null, '/partenaires-demo/transports-lemerle.svg', 9, false);

  -- « Match présenté par » : la coupe par le garage, le déplacement à Vallombre par la pizzeria
  insert into match_sponsors (match_id, partner_id)
  select m.id, p.id from matches m join partners p on p.club_id = m.club_id
  where m.club_id = v_club and m.team_id = v_s1
    and ((m.opponent = 'JS Haute-Lande' and p.name = 'Garage des Tilleuls')
      or (m.opponent = 'FC Vallombre' and p.name = 'Pizzeria La Lucarne'));

  -- Cotisations de la saison : tarif par équipe, réduction fratrie, dossiers plus ou moins complets
  update clubs set sibling_discount = 20 where id = v_club;
  update teams set fee_amount = case short_name when 'S1' then 160 when 'S2' then 140 when 'U15' then 130 else 110 end
  where club_id = v_club;
  insert into player_licences (club_id, player_id, season, licence_ok, health)
  select v_club, p.id, '2026-2027', random() < 0.8,
         (case when random() < 0.15 then 'missing' when random() < 0.55 then 'questionnaire' else 'certificate' end)::health_doc
  from players p where p.club_id = v_club;
  -- Versements : en une fois, en deux chèques (le second encaissé le 5 du mois prochain), Pass'Sport seul, ou rien
  for r in
    select p.id, fee_expected(p.id, '2026-2027') due, random() x from players p where p.club_id = v_club order by p.last_name
  loop
    continue when r.due is null;
    if r.x < 0.5 then
      insert into fee_payments (club_id, player_id, season, amount, method, paid_on, cashed)
      values (v_club, r.id, '2026-2027', r.due, (array['cheque', 'especes', 'virement', 'carte'])[1 + floor(random() * 4)::int],
              current_date - (20 + floor(random() * 60)::int), true);
    elsif r.x < 0.75 then
      insert into fee_payments (club_id, player_id, season, amount, method, paid_on, cash_on, cashed) values
        (v_club, r.id, '2026-2027', round(r.due / 2), 'cheque', current_date - 45, current_date - 43, true),
        (v_club, r.id, '2026-2027', r.due - round(r.due / 2), 'cheque', current_date - 45,
         (date_trunc('month', current_date) + interval '1 month')::date + 4, false);
    elsif r.x < 0.87 then
      insert into fee_payments (club_id, player_id, season, amount, method, paid_on, cashed)
      values (v_club, r.id, '2026-2027', 50, 'pass_sport', current_date - 30, true);
    end if;
  end loop;
end $$;

commit;
