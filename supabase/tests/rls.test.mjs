import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
const db = new PGlite();
const migration = readFileSync(new URL("../migrations/0001_init.sql", import.meta.url), "utf8").replace("create extension if not exists pgcrypto;", "");
const harness = `
create schema auth;
create table auth.users (id uuid primary key, raw_user_meta_data jsonb, email text, email_confirmed_at timestamptz);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
create role anon; create role authenticated; create role service_role;
grant usage on schema public, auth to anon, authenticated, service_role;
grant execute on function auth.uid() to anon, authenticated, service_role;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;
`;
await db.exec(harness);
// Migrations chargées, hors stockage (propre à Supabase). Sert aussi au test de reprise.
const migrationsBefore23 = ["0001_init", "0002_harden_functions", "0003_v2", "0005_fff_ids", "0006_home_news", "0008_absences", "0009_covoiturage_presence_image", "0010_reactions_buts", "0011_terrain_impraticable", "0012_plateaux", "0013_dossiers_licence", "0014_compo_officiels", "0015_lectures_sondages", "0016_sponsor_match", "0017_fiches_partenaires", "0018_relance_convocations", "0019_cartes_joueurs", "0021_storage_joueurs_dossier"].map((f) => f + ".sql");
await db.exec(migration);
await db.exec(readFileSync(new URL("../migrations/0002_harden_functions.sql", import.meta.url), "utf8"));
await db.exec(readFileSync(new URL("../migrations/0003_v2.sql", import.meta.url), "utf8"));
await db.exec(readFileSync(new URL("../migrations/0005_fff_ids.sql", import.meta.url), "utf8"));
await db.exec(readFileSync(new URL("../migrations/0006_home_news.sql", import.meta.url), "utf8"));
await db.exec(readFileSync(new URL("../migrations/0008_absences.sql", import.meta.url), "utf8"));
await db.exec(readFileSync(new URL("../migrations/0009_covoiturage_presence_image.sql", import.meta.url), "utf8"));
await db.exec(readFileSync(new URL("../migrations/0010_reactions_buts.sql", import.meta.url), "utf8"));
await db.exec(readFileSync(new URL("../migrations/0011_terrain_impraticable.sql", import.meta.url), "utf8"));
await db.exec(readFileSync(new URL("../migrations/0012_plateaux.sql", import.meta.url), "utf8"));
await db.exec(readFileSync(new URL("../migrations/0013_dossiers_licence.sql", import.meta.url), "utf8"));
await db.exec(readFileSync(new URL("../migrations/0014_compo_officiels.sql", import.meta.url), "utf8"));
await db.exec(readFileSync(new URL("../migrations/0015_lectures_sondages.sql", import.meta.url), "utf8"));
await db.exec(readFileSync(new URL("../migrations/0016_sponsor_match.sql", import.meta.url), "utf8"));
await db.exec(readFileSync(new URL("../migrations/0017_fiches_partenaires.sql", import.meta.url), "utf8"));
await db.exec(readFileSync(new URL("../migrations/0018_relance_convocations.sql", import.meta.url), "utf8"));
await db.exec(readFileSync(new URL("../migrations/0019_cartes_joueurs.sql", import.meta.url), "utf8"));
await db.exec(readFileSync(new URL("../migrations/0021_storage_joueurs_dossier.sql", import.meta.url), "utf8"));
await db.exec(readFileSync(new URL("../migrations/0023_multi_clubs.sql", import.meta.url), "utf8"));
await db.exec(readFileSync(new URL("../migrations/0025_profil_joueur.sql", import.meta.url), "utf8"));
await db.exec(readFileSync(new URL("../migrations/0026_passes_decisives.sql", import.meta.url), "utf8"));
await db.exec(readFileSync(new URL("../migrations/0027_classements_equipe.sql", import.meta.url), "utf8"));
await db.exec(readFileSync(new URL("../migrations/0028_assiduite_joueur.sql", import.meta.url), "utf8"));
await db.exec(readFileSync(new URL("../migrations/0029_gardiens.sql", import.meta.url), "utf8"));
await db.exec(readFileSync(new URL("../migrations/0030_mots_educateur.sql", import.meta.url), "utf8"));
await db.exec(readFileSync(new URL("../migrations/0031_bureau_journal_saison.sql", import.meta.url), "utf8"));
await db.exec(readFileSync(new URL("../migrations/0032_tarifs_versements_invitations.sql", import.meta.url), "utf8"));
await db.exec(readFileSync(new URL("../migrations/0033_pronostics.sql", import.meta.url), "utf8"));
await db.exec(readFileSync(new URL("../migrations/0034_retrait_team_scorers.sql", import.meta.url), "utf8"));
await db.exec(readFileSync(new URL("../migrations/0035_relances_bureau_tresorerie.sql", import.meta.url), "utf8"));
await db.exec(readFileSync(new URL("../migrations/0036_agenda_famille.sql", import.meta.url), "utf8"));
await db.exec(readFileSync(new URL("../migrations/0037_tours_de_role.sql", import.meta.url), "utf8"));
await db.exec(readFileSync(new URL("../migrations/0038_echanges_encadrement.sql", import.meta.url), "utf8"));
await db.exec(readFileSync(new URL("../migrations/0039_dossier_famille.sql", import.meta.url), "utf8"));
await db.exec(readFileSync(new URL("../migrations/0040_empreinte_direct.sql", import.meta.url), "utf8"));
await db.exec(readFileSync(new URL("../migrations/0042_pronostics_leger.sql", import.meta.url), "utf8"));
await db.exec(readFileSync(new URL("../migrations/0043_pronostics_jeu.sql", import.meta.url), "utf8"));
await db.exec(readFileSync(new URL("../migrations/0044_helloasso.sql", import.meta.url), "utf8"));
await db.exec(readFileSync(new URL("../migrations/0045_compte_en_une_requete.sql", import.meta.url), "utf8"));
await db.exec(readFileSync(new URL("../migrations/0046_rls_et_index.sql", import.meta.url), "utf8"));
await db.exec(readFileSync(new URL("../migrations/0047_progression_joueurs.sql", import.meta.url), "utf8"));
await db.exec(readFileSync(new URL("../migrations/0048_niveaux_buteur.sql", import.meta.url), "utf8"));
await db.exec(readFileSync(new URL("../migrations/0049_points_encadrement.sql", import.meta.url), "utf8"));
await db.exec(readFileSync(new URL("../migrations/0050_points_benevolat.sql", import.meta.url), "utf8"));
await db.exec(readFileSync(new URL("../migrations/0051_recap_supporters.sql", import.meta.url), "utf8"));
await db.exec(readFileSync(new URL("../migrations/0052_stats_partenaires.sql", import.meta.url), "utf8"));
await db.exec(readFileSync(new URL("../migrations/0053_chat_equipe.sql", import.meta.url), "utf8"));
await db.exec(`grant all on all tables in schema public to service_role; alter role service_role bypassrls;`);

let pass = 0, fail = 0;
const ok = (name, cond, extra = "") => { cond ? pass++ : fail++; console.log(`${cond ? "✓" : "✗"} ${name}${extra ? " — " + extra : ""}`); };
const U = { A: "a0000000-0000-0000-0000-000000000001", C: "c0000000-0000-0000-0000-000000000001", P: "p0000000-0000-0000-0000-000000000001".replace("p", "b"), Q: "d0000000-0000-0000-0000-000000000001", S: "e0000000-0000-0000-0000-000000000001", X: "f0000000-0000-0000-0000-000000000001", M: "aa000000-0000-0000-0000-000000000001" };
// Club de la requête : l'équivalent de l'en-tête x-club-id posé par l'appli.
let clubCtx = null;
const useClub = (id) => { clubCtx = id; };
async function as(who) {
  await db.exec("reset role");
  await db.query("select set_config('request.headers', $1, false)", [clubCtx ? JSON.stringify({ "x-club-id": clubCtx }) : ""]);
  if (who === "super") return;
  if (who === "anon") { await db.exec("set role anon; select set_config('request.jwt.claim.sub', '', false)"); return; }
  if (who === "service") { await db.exec("set role service_role"); return; }
  await db.query("select set_config('request.jwt.claim.sub', $1, false)", [U[who]]);
  await db.exec("set role authenticated");
}
const q = async (sql, p = []) => (await db.query(sql, p)).rows;
const err = async (sql, p = []) => { try { await db.query(sql, p); return null; } catch (e) { return e.message; } };

// Inscriptions
await as("super");
const newClub = async (slug) => (await q("insert into clubs (slug, name, short_name, season, crest_url) values ($1, $1, $1, '2026-2027', '/x.png') returning id", [slug]))[0].id;
const clubA = await newClub("club-a");
const clubB = await newClub("club-b");
useClub(clubA);
await as("super");
for (const [k, id] of Object.entries(U)) await q("insert into auth.users values ($1, $2)", [id, JSON.stringify({ first_name: k + "prenom", last_name: k + "nom", club_id: clubA })]);
const prof = await q("select user_id, status, is_admin from club_members where club_id = $1", [clubA]);
ok("inscription : demande en attente dans le club", prof.length === Object.keys(U).length && prof.every((p) => p.status === "pending" && !p.is_admin));
await q("update club_members set status = 'active', is_admin = true where user_id = $1", [U.A]);

// Admin valide
await as("A");
for (const k of ["C", "P", "Q", "S"]) await q("select admin_set_member($1, 'active', false)", [U[k]]);
await as("P");
ok("un parent ne peut pas valider un compte", !!(await err("select admin_set_member($1, 'active', true)", [U.X])));
ok("un parent ne peut pas se rendre dirigeant", (await q("update club_members set is_admin = true where user_id = $1 returning *", [U.P])).length === 0);
ok("un parent ne peut pas changer son statut", (await q("update club_members set status = 'active' where user_id = $1 returning *", [U.X])).length === 0);
ok("un parent peut modifier son téléphone", !(await err("update profiles set phone = '0600' where id = $1", [U.P])));
ok("un parent ne voit que son profil", (await q("select id from profiles")).length === 1);

await as("A");
const [u11] = await q("insert into teams (name, short_name) values ('U11', 'U11') returning id");
const [s1] = await q("insert into teams (name, short_name) values ('Seniors 1', 'S1') returning id");
await q("insert into team_staff values ($1, $2)", [u11.id, U.C]);
const [lucas] = await q("insert into players (first_name, last_name, birth_date) values ('Lucas', 'Martin', '2016-03-01') returning id");
const [emma] = await q("insert into players (first_name, last_name, birth_date) values ('Emma', 'Durand', '2016-05-01') returning id");
const [senior] = await q("insert into players (first_name, last_name, birth_date, user_id) values ('Karim', 'Benali', '1990-01-01', $1) returning id", [U.S]);
await q("insert into team_players values ($1, $2), ($1, $3)", [u11.id, lucas.id, emma.id]);
await q("insert into team_players values ($1, $2)", [s1.id, senior.id]);
await q("insert into guardians values ($1, $2)", [lucas.id, U.P]);
await q("insert into guardians values ($1, $2)", [emma.id, U.Q]);

// Éducateur
await as("C");
const kickoff = new Date(Date.now() + 3 * 86400e3).toISOString();
const [m] = await q("insert into matches (team_id, opponent, kickoff) values ($1, 'AS Voisins', $2) returning id", [u11.id, kickoff]);
ok("un éducateur ne crée pas de match pour une autre équipe", !!(await err("insert into matches (team_id, opponent, kickoff) values ($1, 'X', now())", [s1.id])));
ok("l'éducateur voit les joueurs de son équipe (noms complets)", (await q("select display_name from team_roster($1)", [u11.id])).some((r) => r.display_name === "Emma Durand"));
const [conv] = await q("insert into convocations (match_id, meet_at, published) values ($1, $2, false) returning id", [m.id, kickoff]);
await q("insert into convocation_players (convocation_id, player_id) values ($1, $2), ($1, $3)", [conv.id, lucas.id, emma.id]);

await as("P");
ok("brouillon de convocation invisible pour le parent", (await q("select id from convocations")).length === 0);
ok("réponse impossible sur un brouillon", !!(await err("select respond_convocation($1, $2, 'present')", [conv.id, lucas.id])));
await as("C");
await q("update convocations set published = true where id = $1", [conv.id]);

await as("P");
ok("le parent ne voit que son enfant dans players", JSON.stringify((await q("select first_name from players")).map((r) => r.first_name)) === '["Lucas"]');
const roster = await q("select display_name, is_mine from team_roster($1)", [u11.id]);
ok("effectif visible du parent, mineurs abrégés", roster.some((r) => r.display_name === "Emma D.") && roster.some((r) => r.display_name === "Lucas M." && r.is_mine), JSON.stringify(roster));
ok("le parent voit la convocation publiée", (await q("select id from convocations")).length === 1);
ok("le parent voit les réponses de l'équipe", (await q("select * from convocation_players")).length === 2);
ok("le parent répond pour son enfant", !(await err("select respond_convocation($1, $2, 'present')", [conv.id, lucas.id])));
ok("le parent ne peut pas répondre pour un autre enfant", !!(await err("select respond_convocation($1, $2, 'absent')", [conv.id, emma.id])));
ok("le parent ne modifie pas la table directement", (await q("update convocation_players set response = 'absent' returning *")).length === 0);
ok("le parent ne voit pas la date de naissance d'Emma", (await q("select birth_date from players where id = $1", [emma.id])).length === 0);
ok("le parent ne voit pas les guardians des autres", (await q("select * from guardians")).length === 1);

// Supporter (joueur senior) : rien sur les U11
await as("S");
ok("supporter/autre équipe : convocation U11 invisible", (await q("select * from convocations")).length === 0);
ok("supporter/autre équipe : effectif U11 vide", (await q("select * from team_roster($1)", [u11.id])).length === 0);
ok("supporter/autre équipe : aucun joueur U11", (await q("select * from players where id in ($1, $2)", [lucas.id, emma.id])).length === 0);
ok("le joueur senior se voit lui-même", (await q("select * from players")).length === 1);
ok("le joueur senior ne peut pas répondre à une convocation U11", !!(await err("select respond_convocation($1, $2, 'present')", [conv.id, lucas.id])));
ok("calendrier public lisible", (await q("select * from matches")).length === 1);

// Messages ciblés
await as("C");
await q("insert into messages (team_id, audience, title, author_id) values ($1, 'parents', 'Covoiturage', $2)", [u11.id, U.C]);
await q("insert into messages (team_id, audience, title, author_id) values ($1, 'players', 'Pour les joueurs', $2)", [u11.id, U.C]);
ok("un éducateur ne fait pas d'annonce club", !!(await err("insert into messages (team_id, title, author_id) values (null, 'x', $1)", [U.C])));
ok("un éducateur n'écrit pas au nom d'un autre", !!(await err("insert into messages (team_id, title, author_id) values ($1, 'x', $2)", [u11.id, U.A])));
await as("A");
await q("insert into messages (team_id, title, author_id) values (null, 'Loto', $1)", [U.A]);
await as("P");
const pm = (await q("select title from messages order by title")).map((r) => r.title);
ok("parent : message parents + annonce club, pas le message joueurs", JSON.stringify(pm) === '["Covoiturage","Loto"]', JSON.stringify(pm));
await as("S");
ok("autre équipe : seulement l'annonce club", JSON.stringify((await q("select title from messages")).map((r) => r.title)) === '["Loto"]');
await as("X");
ok("compte en attente : aucun message", (await q("select * from messages")).length === 0);
// Page « Compte en attente » : il inscrit son téléphone pour être prévenu de sa validation (src/actions/push.ts)
ok("compte en attente : inscrit son appareil aux notifications", !(await err("insert into push_subscriptions (user_id, endpoint, p256dh, auth) values ($1, 'https://push.example/x1', 'k', 'a')", [U.X])));
ok("compte en attente : n'inscrit pas d'appareil pour un autre compte", !!(await err("insert into push_subscriptions (user_id, endpoint, p256dh, auth) values ($1, 'https://push.example/x2', 'k', 'a')", [U.P])));
await as("P");
ok("appareil d'un compte en attente invisible des autres", (await q("select * from push_subscriptions where endpoint = 'https://push.example/x1'")).length === 0);
await as("service");
ok("compte en attente : absent des notifications d'équipe", !(await q("select user_id from team_audience($1, 'all', true)", [u11.id])).some((r) => r.user_id === U.X));
await q("delete from push_subscriptions where endpoint = 'https://push.example/x1'");
await as("anon");
ok("anonyme : aucun message", (await q("select * from messages")).length === 0);
ok("anonyme : aucun joueur", (await q("select * from players")).length === 0);
ok("anonyme : calendrier visible", (await q("select * from matches")).length === 1);

// Coup d'envoi passé : réponses closes
await as("C");
await q("update matches set kickoff = now() - interval '1 minute' where id = $1", [m.id]);
await as("P");
ok("réponses closes au coup d'envoi", !!(await err("select respond_convocation($1, $2, 'absent')", [conv.id, lucas.id])));
await as("C");
ok("l'éducateur peut encore modifier après le coup d'envoi", !(await err("select respond_convocation($1, $2, 'absent')", [conv.id, emma.id])));

// Entraînements
await q("insert into training_slots (team_id, weekday, start_time, end_time, place) values ($1, 3, '18:00', '19:30', 'Synthé')", [u11.id]);
await as("anon");
ok("anonyme : pas d'accès à generate_trainings", !!(await err("select generate_trainings(3)")));
ok("anonyme : pas d'accès à team_roster", !!(await err("select * from team_roster($1)", [u11.id])));
await as("P");
await q("select generate_trainings(3)");
await q("select generate_trainings(3)");
await as("super");
const tr = await q("select starts_at from trainings order by starts_at");
const paris = new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", weekday: "long", hour: "2-digit", minute: "2-digit" }).format(new Date(tr[0].starts_at));
ok("séances générées sans doublon (3 ou 4 mercredis)", tr.length >= 3 && tr.length <= 4, `${tr.length} séances`);
ok("séance au bon horaire de Paris", paris === "mercredi 18:00", paris);

// Audience des notifications
await as("C");
ok("team_audience interdit aux utilisateurs", !!(await err("select * from team_audience($1, 'all', true)", [u11.id])));
await as("service");
const aud = (await q("select user_id from team_audience($1, 'parents', false)", [u11.id])).map((r) => r.user_id).sort();
ok("audience parents U11 = éducateur + 2 parents", JSON.stringify(aud) === JSON.stringify([U.P, U.C, U.Q].sort()), JSON.stringify(aud));
const ca = (await q("select user_id from convocation_audience($1)", [conv.id])).map((r) => r.user_id).sort();
ok("audience convocation = parents des convoqués", JSON.stringify(ca) === JSON.stringify([U.P, U.Q].sort()));


// ================= V2 =================
// Direct : le score suit les buts
await as("C");
const [m2] = await q("insert into matches (team_id, opponent, kickoff, status) values ($1, 'FC Direct', now(), 'live') returning id", [u11.id]);
const [goal1] = await q("insert into match_events (match_id, kind, side, minute, player_id) values ($1, 'goal', 'club', 12, $2) returning id", [m2.id, lucas.id]);
const [goalOpp] = await q("insert into match_events (match_id, kind, side, minute) values ($1, 'goal', 'opp', 30) returning id", [m2.id]);
const [ev3] = await q("insert into match_events (match_id, kind, side, minute) values ($1, 'own_goal', 'club', 40) returning id", [m2.id]);
await q("insert into match_events (match_id, kind, side, minute, player_id) values ($1, 'yellow', 'club', 41, $2)", [m2.id, lucas.id]);
let [sc] = await q("select score_for, score_against from matches where id = $1", [m2.id]);
ok("direct : le score suit les buts (2–1, carton non compté)", sc.score_for === 2 && sc.score_against === 1, JSON.stringify(sc));
await q("delete from match_events where id = $1", [ev3.id]);
[sc] = await q("select score_for from matches where id = $1", [m2.id]);
ok("direct : supprimer un but corrige le score", sc.score_for === 1);
// Envoi rejoué par Next.js au retour du réseau : même identifiant (LiveForm), le but n'est compté qu'une fois
const opGoal = "0a000000-0000-4000-8000-000000000001";
await q("insert into match_events (id, match_id, kind, side, minute) values ($1, $2, 'goal', 'club', 50)", [opGoal, m2.id]);
let replayCode = null;
try { await db.query("insert into match_events (id, match_id, kind, side, minute) values ($1, $2, 'goal', 'club', 50)", [opGoal, m2.id]); } catch (e) { replayCode = e.code; }
[sc] = await q("select score_for from matches where id = $1", [m2.id]);
ok("direct : un but rejoué avec le même identifiant est refusé (23505) et compté une fois", replayCode === "23505" && sc.score_for === 2, `${replayCode} ${sc.score_for}`);
await q("delete from match_events where id = $1", [opGoal]);
await as("P");
ok("direct : un parent ne saisit pas de but", !!(await err("insert into match_events (match_id, kind, side) values ($1, 'goal', 'club')", [m2.id])));
await as("anon");
const tl = await q("select player_name from match_timeline($1) where player_name is not null", [m2.id]);
ok("direct : chronologie publique, buteur abrégé", tl.length >= 1 && tl.every((r) => r.player_name === "Lucas M."), JSON.stringify(tl));
ok("direct : team_scorers retirée (remplacée par les classements d'équipe)", (await q("select to_regproc('public.team_scorers') as f"))[0].f === null);

// Réactions aux buts
const react = (who, ev, r = "clap") => err("insert into goal_reactions (event_id, user_id, reaction) values ($1, $2, $3)", [ev, U[who], r]);
ok("réactions : un anonyme ne réagit pas", !!(await react("S", goal1.id)));
await as("S");
ok("réactions : un supporter validé réagit à un but du club", !(await react("S", goal1.id)));
ok("réactions : une seule fois la même réaction", !!(await react("S", goal1.id)));
ok("réactions : plusieurs réactions différentes possibles", !(await react("S", goal1.id, "fire")));
ok("réactions : pas sur un but adverse", !!(await react("S", goalOpp.id)));
ok("réactions : réaction inconnue refusée", !!(await react("S", goal1.id, "poop")));
ok("réactions : pas au nom d'un autre", !!(await react("P", goal1.id)));
await as("P");
ok("réactions : un parent réagit aussi", !(await react("P", goal1.id)));
ok("réactions : on ne voit pas les réactions des autres", (await q("select * from goal_reactions")).length === 1);
await as("S");
await q("delete from goal_reactions where event_id = $1 and user_id = $2", [goal1.id, U.P]);
await as("P");
ok("réactions : on ne retire pas celle d'un autre", (await q("select * from goal_reactions")).length === 1);
await as("X");
ok("réactions : compte en attente refusé", !!(await react("X", goal1.id)));
await as("anon");
const rc = await q("select reaction, total, mine from goal_reaction_counts($1) order by reaction", [m2.id]);
ok("réactions : compteurs publics sans identité", JSON.stringify(rc) === '[{"reaction":"clap","total":2,"mine":false},{"reaction":"fire","total":1,"mine":false}]', JSON.stringify(rc));
await as("S");
await q("delete from goal_reactions where event_id = $1 and user_id = $2 and reaction = 'fire'", [goal1.id, U.S]);
const rc2 = await q("select reaction, total::int, mine from goal_reaction_counts($1) order by reaction", [m2.id]);
ok("réactions : on retire la sienne, « mine » suit", JSON.stringify(rc2) === '[{"reaction":"clap","total":2,"mine":true}]', JSON.stringify(rc2));

// Homme du match
await as("S");
ok("HDM : vote fermé tant que le match n'est pas fini", !!(await err("insert into motm_votes (match_id, voter_id, player_id) values ($1, $2, $3)", [m2.id, U.S, lucas.id])));
await as("C");
await q("update matches set status = 'played', ended_at = now() where id = $1", [m2.id]);
await as("S");
ok("HDM : un supporter validé peut voter", !(await err("insert into motm_votes (match_id, voter_id, player_id) values ($1, $2, $3)", [m2.id, U.S, lucas.id])));
ok("HDM : un seul vote par compte", !!(await err("insert into motm_votes (match_id, voter_id, player_id) values ($1, $2, $3)", [m2.id, U.S, emma.id])));
ok("HDM : on peut changer son vote", !(await err("update motm_votes set player_id = $3 where match_id = $1 and voter_id = $2", [m2.id, U.S, emma.id])));
ok("HDM : impossible de voter pour un joueur hors équipe", !!(await err("update motm_votes set player_id = $3 where match_id = $1 and voter_id = $2", [m2.id, U.S, senior.id])));
ok("HDM : impossible de voter au nom d'un autre", !!(await err("insert into motm_votes (match_id, voter_id, player_id) values ($1, $2, $3)", [m2.id, U.P, lucas.id])));
await as("P");
await q("insert into motm_votes (match_id, voter_id, player_id) values ($1, $2, $3)", [m2.id, U.P, emma.id]);
ok("HDM : on ne voit pas les votes des autres", (await q("select * from motm_votes")).length === 1);
await as("anon");
const res = await q("select player_name, votes from motm_results($1)", [m2.id]);
ok("HDM : résultats publics, noms abrégés", res[0]?.player_name === "Emma D." && Number(res[0]?.votes) === 2, JSON.stringify(res));
await as("X");
ok("HDM : compte en attente ne vote pas", !!(await err("insert into motm_votes (match_id, voter_id, player_id) values ($1, $2, $3)", [m2.id, U.X, lucas.id])));
await as("C");
await q("update matches set ended_at = now() - interval '25 hours' where id = $1", [m2.id]);
await as("S");
ok("HDM : vote clos après 24 h", !!(await err("update motm_votes set player_id = $3 where match_id = $1 and voter_id = $2", [m2.id, U.S, lucas.id])) || (await q("update motm_votes set player_id = $3 where match_id = $1 and voter_id = $2 returning *", [m2.id, U.S, lucas.id])).length === 0);

// Classements
await as("C");
ok("classement : l'éducateur saisit celui de son équipe", !(await err("insert into standings (team_id, position, team_name, points) values ($1, 1, 'Mon Club', 10)", [u11.id])));
ok("classement : pas celui d'une autre équipe", !!(await err("insert into standings (team_id, position, team_name) values ($1, 1, 'X')", [s1.id])));

// Événements
await as("A");
const [loto] = await q("insert into club_events (title, starts_at, capacity) values ('Loto', now() + interval '10 days', 5) returning id");
await as("anon");
ok("événement : inscription sans compte", !(await err("select register_event($1, 'Jean Dupont', 'jean@example.com', '', 3, '')", [loto.id])));
ok("événement : jauge respectée", !!(await err("select register_event($1, 'Marie Durand', 'marie@example.com', '', 3, '')", [loto.id])));
ok("événement : e-mail invalide refusé", !!(await err("select register_event($1, 'Paul', 'pas-un-email', '', 1, '')", [loto.id])));
ok("événement : places restantes publiques", (await q("select event_places_taken($1) as n", [loto.id]))[0].n === 3);
ok("événement : les inscrits sont invisibles en anonyme", (await q("select * from event_registrations")).length === 0);
ok("événement : pas d'insertion directe en anonyme", !!(await err("insert into event_registrations (event_id, name, email) values ($1, 'Hack', 'h@x.fr')", [loto.id])));
await as("P");
ok("événement : les inscrits sont invisibles pour un parent", (await q("select * from event_registrations")).length === 0);
await as("A");
ok("événement : le dirigeant voit les inscrits", (await q("select * from event_registrations")).length === 1);
await q("update club_events set registration_open = false where id = $1", [loto.id]);
await as("anon");
ok("événement : inscriptions fermées respectées", !!(await err("select register_event($1, 'Luc', 'luc@example.com', '', 1, '')", [loto.id])));

// Bénévoles
await as("A");
const [buv] = await q("insert into volunteer_slots (title, starts_at, needed, reminded_at) values ('Buvette', now() + interval '1 day', 1, now()) returning id");
await as("P");
ok("bénévoles : un membre s'inscrit", !(await err("select volunteer_signup($1)", [buv.id])));
await as("S");
ok("bénévoles : créneau complet refusé", !!(await err("select volunteer_signup($1)", [buv.id])));
ok("bénévoles : pas d'insertion directe", !!(await err("insert into volunteer_signups (slot_id, user_id) values ($1, $2)", [buv.id, U.S])));
ok("bénévoles : on ne désinscrit pas les autres", (await q("delete from volunteer_signups where slot_id = $1 returning *", [buv.id])).length === 0);
await as("X");
ok("bénévoles : compte en attente refusé", !!(await err("select volunteer_signup($1)", [buv.id])));
await as("anon");
ok("bénévoles : créneaux invisibles en anonyme", (await q("select * from volunteer_slots")).length === 0);
await as("A");
await q("update volunteer_slots set starts_at = starts_at + interval '2 hours' where id = $1", [buv.id]);
ok("bénévoles : le rappel est recalé si l'horaire change", (await q("select reminded_at from volunteer_slots where id = $1", [buv.id]))[0].reminded_at === null);

// Partenaires
await as("A");
await q("insert into partners (name, tier, sponsor_of_week) values ('Boulangerie', 'major', true)");
ok("partenaires : un seul sponsor de la semaine", !!(await err("insert into partners (name, sponsor_of_week) values ('Garage', true)")));
await as("C");
ok("partenaires : réservés aux dirigeants", !!(await err("insert into partners (name) values ('X')")));
await as("anon");
ok("partenaires : page publique", (await q("select * from partners")).length === 1);

// Partenaire du match
await as("A");
const [boul] = await q("select id from partners where name = 'Boulangerie'");
ok("partenaire du match : un dirigeant l'attribue", !(await err("insert into match_sponsors (match_id, partner_id) values ($1, $2)", [m.id, boul.id])));
await as("C");
ok("partenaire du match : l'éducateur ne peut pas le retirer", (await q("delete from match_sponsors where match_id = $1 returning 1", [m.id])).length === 0);
ok("partenaire du match : l'éducateur ne peut pas en ajouter", !!(await err("insert into match_sponsors (match_id, partner_id) values ($1, $2) on conflict (match_id) do update set partner_id = excluded.partner_id", [m.id, boul.id])));
await as("anon");
ok("partenaire du match : visible des visiteurs", (await q("select partner_id from match_sponsors where match_id = $1", [m.id]))[0]?.partner_id === boul.id);
await as("A");
await q("delete from partners where id = $1", [boul.id]);
ok("partenaire du match : retiré avec le partenaire", (await q("select * from match_sponsors")).length === 0);
await q("insert into partners (name, tier, sponsor_of_week) values ('Boulangerie', 'major', true)");

// Fiche partenaire : infos publiques + suivi interne réservé aux dirigeants
await as("A");
const [boul2] = await q("update partners set activity = 'Boulangerie-pâtisserie', member_offer = '-10 %', email = 'contact@boul.fr' where name = 'Boulangerie' returning id");
ok("fiche partenaire : le dirigeant saisit le suivi", !(await err("insert into partner_private (partner_id, contact_name, amount, contract_start, contract_end, notes) values ($1, 'M. Pain', 500, '2026-09-01', '2027-06-30', 'Panneau terrain A')", [boul2.id])));
ok("fiche partenaire : fin de contrat avant le début refusée", !!(await err("update partner_private set contract_end = '2026-01-01' where partner_id = $1", [boul2.id])));
ok("fiche partenaire : montant négatif refusé", !!(await err("update partner_private set amount = -1 where partner_id = $1", [boul2.id])));
await as("anon");
ok("fiche partenaire : activité et offre visibles des visiteurs", (await q("select activity, member_offer from partners where id = $1", [boul2.id]))[0]?.member_offer === "-10 %");
ok("fiche partenaire : suivi invisible des visiteurs", (await q("select * from partner_private")).length === 0);
for (const who of ["C", "P", "S"]) {
  await as(who);
  ok(`fiche partenaire : suivi invisible (${who})`, (await q("select * from partner_private")).length === 0);
}
await as("C");
ok("fiche partenaire : l'éducateur ne saisit pas de suivi", !!(await err("insert into partner_private (partner_id, notes) values ($1, 'x') on conflict (partner_id) do update set notes = excluded.notes", [boul2.id])));
ok("fiche partenaire : l'éducateur ne modifie pas le suivi", (await q("update partner_private set notes = 'x' returning 1")).length === 0);
await as("A");
await q("delete from partners where id = $1", [boul2.id]);
ok("fiche partenaire : suivi supprimé avec le partenaire", (await q("select * from partner_private")).length === 0);
await q("insert into partners (name, tier, sponsor_of_week) values ('Boulangerie', 'major', true)");

// Actualité à la une : les nouvelles colonnes suivent les politiques existantes.
await as("A");
const [actu] = await q("insert into news (title, image_url, featured_at) values ('Victoire du week-end', 'https://example.com/photo.jpg', now()) returning id");
ok("actualités : le dirigeant publie une photo à la une", !!actu.id);
await as("anon");
ok("actualités : la photo et la une sont publiques", (await q("select image_url, featured_at from news where id = $1", [actu.id])).some((n) => n.image_url === "https://example.com/photo.jpg" && n.featured_at));
ok("actualités : un visiteur ne peut pas publier", !!(await err("insert into news (title, featured_at) values ('Interdit', now())")));
await as("P");
ok("actualités : un parent ne peut pas changer la photo ou la une", (await q("update news set image_url = null, featured_at = null where id = $1 returning id", [actu.id])).length === 0);
await as("C");
ok("actualités : un éducateur ne peut pas modifier la une", (await q("update news set featured_at = null where id = $1 returning id", [actu.id])).length === 0);
await as("X");
ok("actualités : un compte en attente ne peut pas publier", !!(await err("insert into news (title, featured_at) values ('Interdit', now())")));
await as("A");
const [recente] = await q("insert into news (title, published_at) values ('Plus récente', now() + interval '1 hour') returning id");
ok("accueil : la une choisie prime sur une actualité plus récente", (await q("select id from news order by featured_at desc nulls last, published_at desc limit 1"))[0].id === actu.id);
await q("update news set featured_at = null where id = $1", [actu.id]);
ok("accueil : sans une choisie, la dernière actualité est affichée", (await q("select id from news order by featured_at desc nulls last, published_at desc limit 1"))[0].id === recente.id);

// Absences déclarées à l'avance
await as("C");
const kick3 = new Date(Date.now() + 5 * 86400e3).toISOString();
const [m3] = await q("insert into matches (team_id, opponent, kickoff) values ($1, 'US Absences', $2) returning id", [u11.id, kick3]);
const [conv3] = await q("insert into convocations (match_id, meet_at, published) values ($1, $2, true) returning id", [m3.id, kick3]);
await q("insert into convocation_players (convocation_id, player_id) values ($1, $2), ($1, $3)", [conv3.id, lucas.id, emma.id]);
await as("P");
await q("select respond_convocation($1, $2, 'present')", [conv3.id, lucas.id]);
const respAvant = (await q("select response from convocation_players where convocation_id = $1 and player_id = $2", [conv.id, lucas.id]))[0].response;
const [abs] = await q("insert into player_absences (player_id, starts_on, ends_on, reason, created_by) values ($1, current_date, current_date + 10, 'Vacances', $2) returning id", [lucas.id, U.P]);
ok("absences : le parent déclare une absence pour son enfant", !!abs.id);
ok("absences : la convocation à venir passe à « absent », même après « présent »", (await q("select response from convocation_players where convocation_id = $1 and player_id = $2", [conv3.id, lucas.id]))[0].response === "absent");
ok("absences : un match déjà commencé n'est pas modifié", (await q("select response from convocation_players where convocation_id = $1 and player_id = $2", [conv.id, lucas.id]))[0].response === respAvant);
ok("absences : les autres joueurs ne sont pas touchés", (await q("select response from convocation_players where convocation_id = $1 and player_id = $2", [conv3.id, emma.id]))[0].response === "pending");
ok("absences : le parent ne déclare pas pour l'enfant d'un autre", !!(await err("insert into player_absences (player_id, starts_on, ends_on, created_by) values ($1, current_date, current_date, $2)", [emma.id, U.P])));
ok("absences : impossible de signer au nom d'un autre", !!(await err("insert into player_absences (player_id, starts_on, ends_on, created_by) values ($1, current_date, current_date, $2)", [lucas.id, U.C])));
ok("absences : fin avant le début refusée", !!(await err("insert into player_absences (player_id, starts_on, ends_on, created_by) values ($1, current_date, current_date - 1, $2)", [lucas.id, U.P])));
ok("absences : le parent revient sur la convocation s'il peut finalement venir", !(await err("select respond_convocation($1, $2, 'present')", [conv3.id, lucas.id])));
await as("C");
ok("absences : l'éducateur de l'équipe voit l'absence et son motif", (await q("select reason from player_absences where player_id = $1", [lucas.id])).some((a) => a.reason === "Vacances"));
const kick4 = new Date(Date.now() + 7 * 86400e3).toISOString();
const [m4] = await q("insert into matches (team_id, opponent, kickoff) values ($1, 'FC Après', $2) returning id", [u11.id, kick4]);
const [conv4] = await q("insert into convocations (match_id, meet_at) values ($1, $2) returning id", [m4.id, kick4]);
await q("insert into convocation_players (convocation_id, player_id) values ($1, $2), ($1, $3)", [conv4.id, lucas.id, emma.id]);
const r4 = await q("select player_id, response from convocation_players where convocation_id = $1", [conv4.id]);
ok("absences : un joueur absent ajouté à une convocation est « absent » d'office", r4.find((r) => r.player_id === lucas.id).response === "absent" && r4.find((r) => r.player_id === emma.id).response === "pending");
await as("Q");
ok("absences : un autre parent ne voit pas l'absence", (await q("select id from player_absences")).length === 0);
await as("S");
ok("absences : un joueur d'une autre équipe ne la voit pas", (await q("select id from player_absences")).length === 0);
ok("absences : un joueur d'une autre équipe ne peut pas la supprimer", (await q("delete from player_absences where id = $1 returning id", [abs.id])).length === 0);
await as("X");
ok("absences : un compte en attente ne déclare rien", !!(await err("insert into player_absences (player_id, starts_on, ends_on, created_by) values ($1, current_date, current_date, $2)", [lucas.id, U.X])));
await as("anon");
ok("absences : invisibles des visiteurs", (await q("select id from player_absences")).length === 0);
await as("P");
ok("absences : le parent supprime l'absence", (await q("delete from player_absences where id = $1 returning id", [abs.id])).length === 1);
await as("C");
const [absC] = await q("insert into player_absences (player_id, starts_on, ends_on, created_by) values ($1, current_date + 20, current_date + 21, $2) returning id", [emma.id, U.C]);
ok("absences : l'éducateur peut déclarer pour un joueur de son équipe", !!absC.id);

// ================= Droit à l'image =================
// M : joueur mineur avec son propre compte
await as("A");
await q("select admin_set_member($1, 'active', false)", [U.M]);
const [jules] = await q("insert into players (first_name, last_name, birth_date, user_id) values ('Jules', 'Petit', '2012-01-01', $1) returning id", [U.M]);
await q("insert into team_players values ($1, $2)", [u11.id, jules.id]);
ok("image : un joueur créé sans accord n'a pas encore de réponse", (await q("select image_consent_at from players where id = $1", [jules.id]))[0].image_consent_at === null);
await as("P");
ok("image : le parent donne son accord", !(await err("select set_image_consent($1, true)", [lucas.id])));
const [lc] = await q("select image_consent, image_consent_at, image_consent_by from players where id = $1", [lucas.id]);
ok("image : accord daté et signé par le parent", lc.image_consent && !!lc.image_consent_at && lc.image_consent_by === U.P, JSON.stringify(lc));
ok("image : le parent ne décide pas pour l'enfant d'un autre", !!(await err("select set_image_consent($1, true)", [emma.id])));
ok("image : le parent retire son accord", !(await err("select set_image_consent($1, false)", [lucas.id])));
ok("image : le refus est enregistré comme une réponse", (await q("select image_consent, image_consent_at from players where id = $1", [lucas.id])).every((r) => !r.image_consent && r.image_consent_at));
ok("image : historique des décisions visible du parent", (await q("select consent from image_consent_log where player_id = $1 order by decided_at", [lucas.id])).map((r) => r.consent).join() === "true,false");
await q("update players set image_consent_by = $2 where id = $1", [lucas.id, U.C]);
ok("image : impossible d'attribuer sa décision à quelqu'un d'autre", (await q("select image_consent_by from players where id = $1", [lucas.id]))[0].image_consent_by === U.P);
ok("image : pas d'écriture directe dans l'historique", !!(await err("insert into image_consent_log (player_id, consent) values ($1, true)", [lucas.id])));
await as("M");
ok("image : un joueur mineur ne décide pas lui-même", !!(await err("select set_image_consent($1, true)", [jules.id])));
ok("image : ni par une modification directe", !!(await err("update players set image_consent = true where id = $1", [jules.id])));
ok("image : ni en changeant sa date de naissance en même temps", !!(await err("update players set image_consent = true, birth_date = '1990-01-01' where id = $1", [jules.id])));
await as("S");
ok("image : un joueur majeur décide pour lui-même", !(await err("select set_image_consent($1, true)", [senior.id])));
ok("image : historique invisible hors famille et encadrement", (await q("select * from image_consent_log where player_id = $1", [lucas.id])).length === 0);
await as("C");
ok("image : l'éducateur reporte un formulaire papier", !(await err("update players set image_consent = true where id = $1", [emma.id])));
ok("image : l'éducateur voit l'historique de son équipe", (await q("select decided_by from image_consent_log where player_id = $1", [emma.id])).some((r) => r.decided_by === U.C));
await as("anon");
ok("image : réservé aux comptes connectés", !!(await err("select set_image_consent($1, true)", [lucas.id])));

// ================= Covoiturage =================
await as("P");
const [offP] = await q("insert into carpool_offers (match_id, driver_id, seats, meet_place) values ($1, $2, 1, 'Parking du stade') returning id", [m3.id, U.P]);
ok("covoiturage : un parent de l'équipe propose des places", !!offP.id);
ok("covoiturage : une seule proposition par conducteur et par match", !!(await err("insert into carpool_offers (match_id, driver_id, seats) values ($1, $2, 2)", [m3.id, U.P])));
ok("covoiturage : impossible de proposer au nom d'un autre", !!(await err("insert into carpool_offers (match_id, driver_id, seats) values ($1, $2, 2)", [m3.id, U.C])));
await as("S");
ok("covoiturage : une autre équipe ne propose pas de places", !!(await err("insert into carpool_offers (match_id, driver_id, seats) values ($1, $2, 2)", [m3.id, U.S])));
ok("covoiturage : une autre équipe ne voit pas les voitures", (await q("select * from carpool_offers")).length === 0);
await as("Q");
ok("covoiturage : le parent demande une place pour son enfant", !(await err("insert into carpool_requests (match_id, player_id, created_by) values ($1, $2, $3)", [m3.id, emma.id, U.Q])));
ok("covoiturage : pas de demande pour l'enfant d'un autre", !!(await err("insert into carpool_requests (match_id, player_id, created_by) values ($1, $2, $3)", [m3.id, lucas.id, U.Q])));
const [offQ] = await q("insert into carpool_offers (match_id, driver_id, seats) values ($1, $2, 3) returning id", [m3.id, U.Q]);
ok("covoiturage : un conducteur ne prend pas un enfant sans demande du parent", !!(await err("select carpool_join($1, $2)", [offQ.id, lucas.id])));
await as("P");
ok("covoiturage : le conducteur prend un enfant qui cherche une place", !(await err("select carpool_join($1, $2)", [offP.id, emma.id])));
ok("covoiturage : la demande disparaît une fois l'enfant installé", (await q("select * from carpool_requests where match_id = $1", [m3.id])).length === 0);
ok("covoiturage : voiture complète refusée", !!(await err("select carpool_join($1, $2)", [offP.id, lucas.id])));
await q("update carpool_offers set seats = 2 where id = $1", [offP.id]);
ok("covoiturage : le parent installe son enfant après ajout d'une place", !(await err("select carpool_join($1, $2)", [offP.id, lucas.id])));
ok("covoiturage : impossible de réduire sous le nombre de passagers", !!(await err("update carpool_offers set seats = 1 where id = $1", [offP.id])));
ok("covoiturage : une seule voiture par enfant", !!(await err("select carpool_join($1, $2)", [offQ.id, lucas.id])));
ok("covoiturage : pas d'ajout direct de passager", !!(await err("insert into carpool_passengers (offer_id, match_id, player_id) values ($1, $2, $3)", [offQ.id, m3.id, jules.id])));
await as("M");
ok("covoiturage : les membres de l'équipe voient les passagers", (await q("select * from carpool_passengers where match_id = $1", [m3.id])).length === 2);
ok("covoiturage : un autre ne retire pas un enfant de la voiture", (await q("delete from carpool_passengers where player_id = $1 returning *", [lucas.id])).length === 0);
await as("Q");
ok("covoiturage : le parent retire son enfant de la voiture", (await q("delete from carpool_passengers where player_id = $1 returning *", [emma.id])).length === 1);
ok("covoiturage : un conducteur ne modifie pas la voiture d'un autre", (await q("update carpool_offers set seats = 8 where id = $1 returning *", [offP.id])).length === 0);
await as("C");
await q("update matches set status = 'cancelled' where id = $1", [m3.id]);
await as("Q");
ok("covoiturage : clos si le match est annulé", !!(await err("select carpool_join($1, $2)", [offQ.id, emma.id])));
await as("C");
await q("update matches set status = 'scheduled' where id = $1", [m3.id]);
await as("anon");
ok("covoiturage : invisible des visiteurs", (await q("select * from carpool_offers")).length === 0 && (await q("select * from carpool_passengers")).length === 0);

// ================= Présence aux entraînements =================
await as("super");
const [t1, t2] = await q("select id from trainings where team_id = $1 and starts_at > now() order by starts_at limit 2", [u11.id]);
await as("P");
ok("entraînement : le parent prévient d'une absence", !(await err("select respond_training($1, $2, 'absent')", [t1.id, lucas.id])));
ok("entraînement : le parent change d'avis", !(await err("select respond_training($1, $2, 'present')", [t1.id, lucas.id])));
ok("entraînement : pas pour l'enfant d'un autre", !!(await err("select respond_training($1, $2, 'absent')", [t1.id, emma.id])));
ok("entraînement : le parent ne modifie pas la réponse directement", (await q("update training_players set response = 'absent' returning *")).length === 0);
ok("entraînement : le parent ne fait pas l'appel", !!(await err("insert into training_attendance (training_id, player_id, attended) values ($1, $2, true)", [t1.id, lucas.id])));
await as("S");
ok("entraînement : une autre équipe ne répond pas", !!(await err("select respond_training($1, $2, 'present')", [t1.id, lucas.id])));
ok("entraînement : une autre équipe ne voit pas les réponses", (await q("select * from training_players")).length === 0);
await as("Q");
ok("entraînement : l'équipe voit les réponses", (await q("select response from training_players where training_id = $1", [t1.id]))[0]?.response === "present");
await as("C");
await q("update trainings set cancelled = true where id = $1", [t2.id]);
await as("P");
ok("entraînement : pas de réponse sur une séance annulée", !!(await err("select respond_training($1, $2, 'present')", [t2.id, lucas.id])));
await as("C");
await q("update trainings set starts_at = now() - interval '1 hour', ends_at = now() where id = $1", [t1.id]);
await q("insert into training_attendance (training_id, player_id, attended, checked_by) values ($1, $2, true, $4), ($1, $3, false, $4) on conflict (training_id, player_id) do update set attended = excluded.attended, checked_by = excluded.checked_by", [t1.id, lucas.id, emma.id, U.C]);
ok("entraînement : l'éducateur fait l'appel de son équipe", (await q("select attended from training_attendance where training_id = $1", [t1.id])).length === 2);
const att = await q("select player_id, sessions, attended from team_attendance($1)", [u11.id]);
ok("entraînement : assiduité calculée pour l'éducateur", att.find((r) => r.player_id === lucas.id)?.attended === 1 && att.find((r) => r.player_id === emma.id)?.attended === 0 && att.every((r) => r.sessions === 1), JSON.stringify(att));
await as("P");
ok("entraînement : réponses closes au début de la séance", !!(await err("select respond_training($1, $2, 'absent')", [t1.id, lucas.id])));
ok("entraînement : assiduité réservée à l'encadrement", (await q("select * from team_attendance($1)", [u11.id])).length === 0);
ok("entraînement : l'appel est invisible des parents", (await q("select * from training_attendance")).length === 0);
await as("S");
ok("entraînement : un joueur d'une autre équipe ne fait pas l'appel", !!(await err("insert into training_attendance (training_id, player_id, attended) values ($1, $2, true)", [t1.id, emma.id])));

// ================= Terrain impraticable =================
await as("super");
const [t3] = await q("select id, starts_at, (starts_at at time zone 'Europe/Paris')::date::text as day from trainings where team_id = $1 and starts_at > now() and not cancelled order by starts_at limit 1", [u11.id]);
await as("A");
const [fHome] = await q("insert into matches (team_id, opponent, kickoff, is_home) values ($1, 'FC Pluie', $2, true) returning id", [s1.id, t3.starts_at]);
const [fAway] = await q("insert into matches (team_id, opponent, kickoff, is_home) values ($1, 'US Dehors', $2, false) returning id", [s1.id, t3.starts_at]);
const [fOther] = await q("insert into matches (team_id, opponent, kickoff, is_home) values ($1, 'AS Lendemain', $2::timestamptz + interval '2 days', true) returning id", [s1.id, t3.starts_at]);
const closeArgs = [t3.day, "Arrêté municipal", "postponed", [fHome.id, fAway.id, fOther.id], [t3.id]];
const closeSql = "select kind, item_id, team_id from close_fields($1::date, $2, $3::match_status, $4::uuid[], $5::uuid[])";
await as("C");
ok("terrain : un éducateur ne ferme pas les terrains", !!(await err(closeSql, closeArgs)));
await as("P");
ok("terrain : un parent ne ferme pas les terrains", !!(await err(closeSql, closeArgs)));
await as("anon");
ok("terrain : un visiteur ne ferme pas les terrains", !!(await err(closeSql, closeArgs)));
await as("A");
ok("terrain : motif obligatoire", !!(await err(closeSql, [t3.day, "  ", "postponed", [fHome.id], []])));
ok("terrain : pas de fermeture d'une journée passée", !!(await err(closeSql, ["2020-01-01", "Pluie", "postponed", [fHome.id], []])));
ok("terrain : rien à annuler, pas de fermeture", !!(await err(closeSql, [t3.day, "Pluie", "postponed", [fAway.id, fOther.id], []])));
const closed = await q(closeSql, closeArgs);
ok("terrain : seuls le match à domicile du jour et la séance sont touchés", closed.length === 2 && closed.some((r) => r.kind === "match" && r.item_id === fHome.id) && closed.some((r) => r.kind === "training" && r.item_id === t3.id), JSON.stringify(closed));
const st = Object.fromEntries((await q("select id, status from matches where id = any($1::uuid[])", [[fHome.id, fAway.id, fOther.id]])).map((r) => [r.id, r.status]));
ok("terrain : match à domicile reporté, extérieur et autre jour intacts", st[fHome.id] === "postponed" && st[fAway.id] === "scheduled" && st[fOther.id] === "scheduled", JSON.stringify(st));
const [tc] = await q("select cancelled, cancel_reason from trainings where id = $1", [t3.id]);
ok("terrain : séance annulée avec le motif", tc.cancelled && tc.cancel_reason === "Arrêté municipal");
ok("terrain : pas deux fermetures le même jour", !!(await err(closeSql, closeArgs)));
await as("anon");
const banner = await q("select day::text, reason from field_closures_from($1::date)", [t3.day]);
ok("terrain : bandeau public avec la journée et le motif", banner.length === 1 && banner[0].day === t3.day && banner[0].reason === "Arrêté municipal", JSON.stringify(banner));
ok("terrain : détail de la fermeture invisible d'un visiteur", (await q("select * from field_closures")).length === 0);
await as("P");
ok("terrain : détail de la fermeture invisible d'un parent", (await q("select * from field_closures")).length === 0);
await as("C");
ok("terrain : un éducateur ne rouvre pas les terrains", !!(await err("select * from reopen_fields($1::date)", [t3.day])));
await as("A");
await q("update matches set status = 'cancelled' where id = $1", [fHome.id]);
const reopened = await q("select kind, item_id from reopen_fields($1::date)", [t3.day]);
ok("terrain : la réouverture rétablit la séance, pas un match changé entre-temps", reopened.length === 1 && reopened[0].item_id === t3.id, JSON.stringify(reopened));
const [tr3] = await q("select cancelled, cancel_reason from trainings where id = $1", [t3.id]);
const [fh] = await q("select status from matches where id = $1", [fHome.id]);
ok("terrain : séance rétablie, match laissé annulé", !tr3.cancelled && tr3.cancel_reason === null && fh.status === "cancelled");
ok("terrain : la fermeture disparaît à la réouverture", (await q("select * from field_closures")).length === 0);
ok("terrain : rouvrir une journée non fermée est refusé", !!(await err("select * from reopen_fields($1::date)", [t3.day])));
await q("delete from matches where id = any($1::uuid[])", [[fHome.id, fAway.id, fOther.id]]);

// ================= Plateaux U7/U9/U11 =================
await as("C");
const plKick = new Date(Date.now() + 5 * 86400e3).toISOString();
const plEnd = new Date(Date.now() + 5 * 86400e3 + 2 * 3600e3).toISOString();
const [pl] = await q("insert into matches (team_id, kind, opponent, kickoff, ends_at, is_home) values ($1, 'plateau', 'Arques, Wizernes', $2, $3, false) returning id", [u11.id, plKick, plEnd]);
ok("plateau : l'éducateur crée un plateau pour son équipe", !!pl?.id);
ok("plateau : pas pour une autre équipe", !!(await err("insert into matches (team_id, kind, opponent, kickoff) values ($1, 'plateau', '', now() + interval '1 day')", [s1.id])));
ok("plateau : la fin suit le début", !!(await err("insert into matches (team_id, kind, opponent, kickoff, ends_at) values ($1, 'plateau', '', $2, $2)", [u11.id, plKick])));
ok("plateau : pas de direct", !!(await err("update matches set status = 'live' where id = $1", [pl.id])));
ok("plateau : pas de résultat", !!(await err("update matches set status = 'played' where id = $1", [pl.id])));
ok("plateau : pas de score", !!(await err("update matches set score_for = 3, score_against = 1 where id = $1", [pl.id])));
ok("plateau : pas de but saisi", !!(await err("insert into match_events (match_id, kind, side) values ($1, 'goal', 'club')", [pl.id])));
ok("plateau : on peut le reporter", !(await err("update matches set status = 'postponed' where id = $1", [pl.id])));
await q("update matches set status = 'scheduled' where id = $1", [pl.id]);
const [plConv] = await q("insert into convocations (match_id, meet_at, published) values ($1, $2, true) returning id", [pl.id, plKick]);
await q("insert into convocation_players (convocation_id, player_id) values ($1, $2), ($1, $3)", [plConv.id, lucas.id, emma.id]);
await as("P");
ok("plateau : le parent répond à la convocation", !(await err("select respond_convocation($1, $2, 'present')", [plConv.id, lucas.id])));
ok("plateau : le parent ne modifie pas le plateau", (await q("update matches set opponent = 'x' where id = $1 returning id", [pl.id])).length === 0);
await as("anon");
const plPub = await q("select kind, opponent, ends_at from matches where id = $1", [pl.id]);
ok("plateau : visible au calendrier public", plPub.length === 1 && plPub[0].kind === "plateau" && plPub[0].opponent === "Arques, Wizernes");
await as("A");
ok("plateau : un match avec chronologie ne devient pas un plateau", !!(await err("update matches set kind = 'plateau', status = 'scheduled', score_for = null, score_against = null where id = $1", [m2.id])));
const [plSwitch] = await q("insert into matches (team_id, opponent, kickoff) values ($1, 'À transformer', now() + interval '6 days') returning id", [u11.id]);
ok("plateau : un match sans chronologie peut le devenir", (await q("update matches set kind = 'plateau' where id = $1 returning id", [plSwitch.id])).length === 1);
// Rencontres d'un plateau organisé chez nous (classement pour les prix)
await as("C");
const [plHome] = await q("insert into matches (team_id, kind, opponent, kickoff, is_home) values ($1, 'plateau', 'Arques, Wizernes', $2, true) returning id", [u11.id, plKick]);
const game = (mid, a, b, ga, gb, by = U.C) => err("insert into plateau_games (match_id, home_club, away_club, home_goals, away_goals, created_by) values ($1, $2, $3, $4, $5, $6)", [mid, a, b, ga, gb, by]);
ok("rencontres : l'éducateur saisit une rencontre", !(await game(plHome.id, "ASE", "Arques", 2, 1)));
ok("rencontres : y compris entre clubs invités", !(await game(plHome.id, "Arques", "Wizernes", 0, 0)));
await game(plHome.id, "Wizernes", "ase ", 1, 1);
ok("rencontres : pas un club contre lui-même", !!(await game(plHome.id, "Arques", " arques", 1, 0)));
ok("rencontres : pas sur un plateau à l'extérieur", !!(await game(pl.id, "ASE", "Arques", 1, 0)));
ok("rencontres : pas au nom d'un autre", !!(await game(plHome.id, "ASE", "Lumbres", 1, 0, U.A)));
const rank = await q("select club, played, points, goal_diff from plateau_ranking($1)", [plHome.id]);
ok("rencontres : classement 3/1/0, noms regroupés sans tenir compte de la casse", JSON.stringify(rank.map((r) => [r.club.toUpperCase(), r.played, r.points, r.goal_diff])) === '[["ASE",2,4,1],["WIZERNES",2,2,0],["ARQUES",2,1,-1]]', JSON.stringify(rank));
await as("P");
ok("rencontres : invisibles d'un parent de l'équipe", (await q("select * from plateau_games")).length === 0 && (await q("select * from plateau_ranking($1)", [plHome.id])).length === 0);
ok("rencontres : un parent ne saisit pas", !!(await game(plHome.id, "ASE", "Lumbres", 1, 0, U.P)));
await as("S");
ok("rencontres : invisibles d'une autre équipe", (await q("select * from plateau_games")).length === 0);
await as("anon");
ok("rencontres : classement refusé aux visiteurs", !!(await err("select * from plateau_ranking($1)", [plHome.id])));
await as("C");
ok("rencontres : l'éducateur corrige un score", (await q("update plateau_games set home_goals = 3 where match_id = $1 and home_club = 'ASE' returning id", [plHome.id])).length === 1);
ok("rencontres : l'éducateur supprime une rencontre", (await q("delete from plateau_games where match_id = $1 and home_club = 'Arques' returning id", [plHome.id])).length === 1);
await q("delete from matches where id = $1", [plHome.id]);
await q("delete from matches where id = any($1::uuid[])", [[pl.id, plSwitch.id]]);

// ================= Dossiers de licence =================
await as("C");
const lic = (pid, ok, fee, health) => err("insert into player_licences (player_id, season, licence_ok, fee_paid, health, updated_by) values ($1, '2026-2027', $2, $3, $4, $5)", [pid, ok, fee, health, U.C]);
ok("licence : l'éducateur saisit le dossier d'un joueur de son équipe", !(await lic(lucas.id, true, true, "questionnaire")));
ok("licence : pas pour un joueur d'une autre équipe", !!(await lic(senior.id, true, true, "certificate")));
ok("licence : saison au format 2026-2027", !!(await err("insert into player_licences (player_id, season) values ($1, '2026')", [emma.id])));
ok("licence : l'éducateur voit les dossiers de son équipe", (await q("select player_id from player_licences")).length === 1);
await as("P");
ok("licence : le parent ne voit pas le dossier de son enfant", (await q("select * from player_licences")).length === 0);
ok("licence : le parent ne saisit pas", !!(await err("insert into player_licences (player_id, season, licence_ok) values ($1, '2026-2027', true)", [lucas.id])));
ok("licence : le parent ne modifie pas", (await q("update player_licences set fee_paid = false returning player_id")).length === 0);
ok("licence : le parent ne relance pas", !!(await err("select * from licence_reminders($1, '2026-2027')", [u11.id])));
await as("S");
ok("licence : le joueur majeur ne voit pas son dossier", (await q("select * from player_licences")).length === 0);
await as("anon");
ok("licence : relance refusée aux visiteurs", !!(await err("select * from licence_reminders($1, '2026-2027')", [u11.id])));
await as("C");
ok("licence : l'éducateur ne relance pas une autre équipe", !!(await err("select * from licence_reminders($1, '2026-2027')", [s1.id])));
const rem = await q("select player_id, licence_ok, fee_paid, health from licence_reminders($1, '2026-2027')", [u11.id]);
ok("licence : seuls les dossiers incomplets sont relancés (dossier absent créé)", rem.some((r) => r.player_id === emma.id && !r.licence_ok && r.health === "missing") && !rem.some((r) => r.player_id === lucas.id), JSON.stringify(rem));
ok("licence : pas de seconde relance dans la foulée", (await q("select * from licence_reminders($1, '2026-2027')", [u11.id])).length === 0);
ok("licence : l'éducateur complète un dossier", (await q("update player_licences set licence_ok = true, fee_paid = true, health = 'certificate' where player_id = $1 returning player_id", [emma.id])).length === 1);
await as("A");
ok("licence : le dirigeant saisit pour toute équipe", !(await lic(senior.id, false, true, "missing")));
ok("licence : le dirigeant voit tous les dossiers", (await q("select player_id from player_licences where player_id = any($1::uuid[])", [[lucas.id, emma.id, senior.id]])).length === 3);
await q("delete from player_licences");

// ================= Bureau : trésorier, secrétariat, réglages, journal =================
await as("super");
Object.assign(U, { T: "7e000000-0000-0000-0000-000000000001", E: "5e000000-0000-0000-0000-000000000001" });
for (const k of ["T", "E"]) await q("insert into auth.users values ($1, $2)", [U[k], JSON.stringify({ first_name: k + "prenom", last_name: k + "nom", club_id: clubA })]);
await as("A");
for (const k of ["T", "E"]) await q("select admin_set_member($1, 'active', false)", [U[k]]);
ok("bureau : le dirigeant nomme le trésorier", !(await err("select admin_set_roles($1, array['tresorier'])", [U.T])));
ok("bureau : le dirigeant nomme la secrétaire", !(await err("select admin_set_roles($1, array['secretaire'])", [U.E])));
ok("bureau : rôle inconnu refusé", !!(await err("select admin_set_roles($1, array['president'])", [U.T])));
ok("bureau : pas de rôle dans un autre club", !!(await err("select admin_set_roles($1, array['tresorier'])", ["ab000000-0000-0000-0000-000000000001"])));
const [partT] = await q("insert into partners (name, tier) values ('Garage T', (select enum_first(null::partner_tier))) returning id");
await q("insert into partner_private (partner_id, amount) values ($1, 800)", [partT.id]);
await as("C");
ok("bureau : un éducateur ne nomme personne", !!(await err("select admin_set_roles($1, array['tresorier'])", [U.C])));
await as("T");
ok("bureau : le trésorier ne s'ajoute pas de rôle", !!(await err("select admin_set_roles($1, array['tresorier', 'secretaire'])", [U.T])));
ok("bureau : rôles non modifiables directement", (await q("update club_members set roles = '{secretaire}' where user_id = $1 returning 1", [U.T])).length === 0);
ok("bureau : chacun lit ses rôles", (await q("select roles from club_members where user_id = $1", [U.T]))[0]?.roles?.[0] === "tresorier");

// Trésorier
const ovT = await q("select * from licence_overview('2026-2027')");
ok("trésorier : vue d'ensemble des joueurs des effectifs", ovT.some((r) => r.player_id === lucas.id && r.first_name === "Lucas" && r.teams === "U11") && ovT.some((r) => r.player_id === senior.id), JSON.stringify(ovT.map((r) => r.first_name)));
ok("trésorier : jamais de date de naissance", ovT.length > 0 && !("birth_date" in ovT[0]) && (await q("select birth_date from players")).length === 0);
ok("trésorier : saisit une cotisation", !(await err("insert into player_licences (player_id, season, fee_paid, fee_amount, fee_method, fee_paid_on) values ($1, '2026-2027', true, 120, 'cheque', '2026-09-10')", [lucas.id])));
ok("trésorier : la cotisation apparaît dans la vue d'ensemble", (await q("select fee_amount from licence_overview('2026-2027') where player_id = $1", [lucas.id]))[0]?.fee_amount == 120);
ok("trésorier : ne valide pas la licence", !!(await err("update player_licences set licence_ok = true where player_id = $1", [lucas.id])));
ok("trésorier : ne crée pas de dossier avec licence validée", !!(await err("insert into player_licences (player_id, season, licence_ok) values ($1, '2026-2027', true)", [emma.id])));
ok("trésorier : mode de paiement inconnu refusé", !!(await err("update player_licences set fee_method = 'bitcoin' where player_id = $1", [lucas.id])));
ok("trésorier : montant négatif refusé", !!(await err("update player_licences set fee_amount = -5 where player_id = $1", [lucas.id])));
ok("trésorier : lit le suivi des partenaires", (await q("select amount from partner_private where partner_id = $1", [partT.id])).length === 1);
ok("trésorier : ne modifie pas le suivi des partenaires", (await q("update partner_private set amount = 1 returning 1")).length === 0);
ok("trésorier : ne valide pas de compte", !!(await err("select admin_set_member($1, 'active', false)", [U.X])));
ok("trésorier : ne voit que sa propre adhésion", (await q("select user_id from club_members")).length === 1);
ok("trésorier : ne modifie pas les réglages", !!(await err("select admin_update_club('X', 'X', '', '#000000', '#ffffff', '', '', '', null, true)")));

// Secrétariat
await as("E");
ok("secrétaire : vue d'ensemble des joueurs", (await q("select * from licence_overview('2026-2027')")).length === ovT.length);
ok("secrétaire : valide licence et santé", (await q("update player_licences set licence_ok = true, health = 'certificate' where player_id = $1 returning 1", [lucas.id])).length === 1);
ok("secrétaire : écrit une note", (await q("update player_licences set note = 'pièces reçues' where player_id = $1 returning 1", [lucas.id])).length === 1);
ok("secrétaire : ne touche pas à la cotisation", !!(await err("update player_licences set fee_paid = false where player_id = $1", [lucas.id])));
ok("secrétaire : voit les membres du club", (await q("select user_id from club_members")).length > 3);
ok("secrétaire : voit les fiches des membres", (await q("select id from profiles where id = $1", [U.X])).length === 1);
ok("secrétaire : valide un compte en attente", !(await err("select admin_set_member($1, 'active', false)", [U.X])));
ok("secrétaire : ne nomme pas de dirigeant", !!(await err("select admin_set_member($1, 'active', true)", [U.X])));
ok("secrétaire : ne touche pas au compte d'un dirigeant", !!(await err("select admin_set_member($1, 'rejected', true)", [U.A])) && !!(await err("select admin_set_member($1, 'rejected', false)", [U.A])));
ok("secrétaire : ne se retire pas ses droits", !!(await err("select admin_set_member($1, 'rejected', false)", [U.E])));
ok("secrétaire : pas de date de naissance", (await q("select birth_date from players")).length === 0);
ok("secrétaire : pas de suivi des partenaires", (await q("select * from partner_private")).length === 0);
ok("secrétaire : ne rattache pas d'enfant", !!(await err("insert into guardians values ($1, $2)", [emma.id, U.X])));
await as("super");
await q("update club_members set status = 'pending' where club_id = $1 and user_id = $2", [clubA, U.X]);

// Visiteurs, parents, éducateurs
await as("anon");
ok("vue d'ensemble refusée aux visiteurs", !!(await err("select * from licence_overview('2026-2027')")));
await as("P");
ok("vue d'ensemble vide pour un parent", (await q("select * from licence_overview('2026-2027')")).length === 0);
await as("C");
ok("vue d'ensemble vide pour un éducateur", (await q("select * from licence_overview('2026-2027')")).length === 0);
ok("éducateur : coche la cotisation si le club le permet", (await q("update player_licences set fee_paid = true where player_id = $1 returning 1", [lucas.id])).length === 1);
await as("A");
ok("réglages : le dirigeant réserve les cotisations au trésorier", !(await err("select admin_update_club('Club A', 'CA', 'Allez', '#112233', '#FFCC00', 'Stade', 'Rue', '', 'S1', false)")));
ok("réglages : couleur enregistrée en minuscules", (await q("select accent_color from clubs where id = $1", [clubA]))[0].accent_color === "#ffcc00");
ok("réglages : couleur invalide refusée", !!(await err("select admin_update_club('Club A', 'CA', '', '#12', '#ffcc00', '', '', '', null, false)")));
ok("réglages : nom vide refusé", !!(await err("select admin_update_club(' ', 'CA', '', '#112233', '#ffcc00', '', '', '', null, false)")));
await as("C");
ok("cotisations réservées : l'éducateur ne les modifie plus", !!(await err("update player_licences set fee_paid = false where player_id = $1", [lucas.id])));
ok("cotisations réservées : l'éducateur valide encore la licence", (await q("update player_licences set licence_ok = false where player_id = $1 returning 1", [lucas.id])).length === 1);
ok("réglages : réservés aux dirigeants", !!(await err("select admin_update_club('X', 'X', '', '#000000', '#ffffff', '', '', '', null, true)")));
ok("saison : réservée aux dirigeants", !!(await err("select admin_start_season('2027-2028', false, false)")));
await as("A");
ok("saison : seule la saison suivante est acceptée", !!(await err("select admin_start_season('2028-2029', false, false)")) && !!(await err("select admin_start_season('2027-2029', false, false)")));

// Journal
await q("insert into messages (team_id, title, author_id) values (null, 'AG du club', $1)", [U.A]);
await q("update players set user_id = $1 where id = $2", [U.T, emma.id]);
await q("update players set user_id = null where id = $1", [emma.id]);
await q("insert into team_staff values ($1, $2)", [s1.id, U.E]);
await q("delete from team_staff where team_id = $1 and user_id = $2", [s1.id, U.E]);
const log = await q("select action, summary, actor_id from audit_log order by id");
ok("journal : rôles de bureau tracés", log.some((r) => r.action === "membre.bureau" && r.summary.includes("trésorier") && r.actor_id === U.A), JSON.stringify(log.map((r) => r.summary)));
ok("journal : validation de compte tracée avec son auteur", log.some((r) => r.action === "membre.statut" && r.summary.includes("Xprenom") && r.actor_id === U.E));
ok("journal : cotisation tracée avec montant et mode", log.some((r) => r.action === "cotisation" && r.summary.includes("120.00 €") && r.summary.includes("chèque")));
ok("journal : réglages tracés", log.some((r) => r.action === "reglages"));
ok("journal : rattachement d'un compte à un joueur tracé", log.filter((r) => r.action === "rattachement" && r.summary.startsWith("Le joueur Emma Durand")).length === 2);
ok("journal : arrivée et départ de l'encadrement tracés", log.some((r) => r.summary.includes("rejoint l'encadrement de S1")) && log.some((r) => r.summary.includes("quitte l'encadrement de S1")));
ok("journal : annonce au club tracée", log.some((r) => r.action === "annonce" && r.summary.includes("AG du club")));
ok("journal : le dirigeant ne l'efface pas", (await q("delete from audit_log returning 1")).length === 0);
ok("journal : le dirigeant ne le modifie pas", (await q("update audit_log set summary = 'x' returning 1")).length === 0);
ok("journal : pas d'écriture directe", !!(await err("insert into audit_log (action, summary) values ('x', 'y')")));
ok("journal : fonction d'écriture inaccessible", !!(await err("select audit($1, 'x', 'y')", [clubA])));
for (const who of ["E", "T", "C", "P"]) {
  await as(who);
  ok(`journal : invisible (${who})`, (await q("select * from audit_log")).length === 0);
}
await as("super");
await q("update clubs set name = 'club-a', short_name = 'club-a', motto = '', primary_color = '#0f1f3d', accent_color = '#d4a531', stadium_name = '', stadium_address = '', home_team_short_name = null, fees_by_staff = true where id = $1", [clubA]);
await q("delete from player_licences");
await q("delete from partners where id = $1", [partT.id]);

// ================= Tarifs, versements, attestations, invitations =================
await as("T");
ok("tarifs : le trésorier fixe les tarifs et la réduction fratrie", !(await err("select set_fee_rates($1::jsonb, 20)", [JSON.stringify({ [u11.id]: 120, [s1.id]: 150 })])));
ok("tarifs : tarif négatif refusé", !!(await err("select set_fee_rates($1::jsonb, 0)", [JSON.stringify({ [u11.id]: -5 })])));
ok("tarifs : réduction négative refusée", !!(await err("select set_fee_rates('{}'::jsonb, -1)")));
for (const who of ["C", "E", "P"]) {
  await as(who);
  ok(`tarifs : refusés (${who})`, !!(await err("select set_fee_rates($1::jsonb, 0)", [JSON.stringify({ [u11.id]: 1 })])));
}
await as("anon");
ok("tarifs : refusés aux visiteurs", !!(await err("select set_fee_rates('{}'::jsonb, 0)")));
await as("A");
await q("insert into guardians values ($1, $2)", [emma.id, U.P]);
await as("T");
const exp = async (pid) => Number((await q("select fee_expected from licence_overview('2026-2027') where player_id = $1", [pid]))[0]?.fee_expected);
ok("tarifs : attendu selon l'équipe", (await exp(senior.id)) === 150);
ok("tarifs : réduction fratrie sur un seul des deux enfants", (await exp(lucas.id)) + (await exp(emma.id)) === 220, `${await exp(lucas.id)} + ${await exp(emma.id)}`);
ok("tarifs : montant convenu prioritaire", (await q("insert into player_licences (player_id, season, fee_due) values ($1, '2026-2027', 50) returning 1", [senior.id])).length === 1 && (await exp(senior.id)) === 50);
ok("tarifs : fonctions de calcul internes", !!(await err("select fee_expected($1, '2026-2027')", [lucas.id])) && !!(await err("select player_rate($1)", [lucas.id])));
await as("C");
ok("tarifs : l'éducateur ne touche pas au dossier d'une autre équipe", (await q("update player_licences set fee_due = 40 where player_id = $1 returning 1", [senior.id])).length === 0);

// Versements
await as("T");
const lucasDue = await exp(lucas.id);
ok("versement : le trésorier enregistre un premier chèque", !(await err("insert into fee_payments (player_id, season, amount, method, paid_on, cash_on) values ($1, '2026-2027', $2, 'cheque', '2026-09-10', '2026-10-05')", [lucas.id, lucasDue / 2])));
let licL = (await q("select fee_paid, fee_amount, fee_method from player_licences where player_id = $1 and season = '2026-2027'", [lucas.id]))[0];
ok("versement : dossier mis à jour, pas encore payé", !licL.fee_paid && Number(licL.fee_amount) === lucasDue / 2 && licL.fee_method === "cheque", JSON.stringify(licL));
const [pay2] = await q("insert into fee_payments (player_id, season, amount, method, paid_on) values ($1, '2026-2027', $2, 'pass_sport', '2026-09-20') returning id", [lucas.id, lucasDue / 2]);
licL = (await q("select fee_paid, fee_amount, fee_method from player_licences where player_id = $1 and season = '2026-2027'", [lucas.id]))[0];
ok("versement : payée quand le total atteint l'attendu", licL.fee_paid && Number(licL.fee_amount) === lucasDue && licL.fee_method === "pass_sport", JSON.stringify(licL));
ok("versement : montant nul refusé", !!(await err("insert into fee_payments (player_id, season, amount, method) values ($1, '2026-2027', 0, 'cheque')", [lucas.id])));
ok("versement : mode inconnu refusé", !!(await err("insert into fee_payments (player_id, season, amount, method) values ($1, '2026-2027', 5, 'bitcoin')", [lucas.id])));
ok("versement : le trésorier marque un chèque encaissé", (await q("update fee_payments set cashed = true where player_id = $1 and method = 'cheque' returning 1", [lucas.id])).length === 1);
ok("versement : auteur enregistré", (await q("select created_by from fee_payments where id = $1", [pay2.id]))[0].created_by === U.T);
await q("delete from fee_payments where id = $1", [pay2.id]);
ok("versement : suppression, la cotisation redevient due", (await q("select fee_paid from player_licences where player_id = $1 and season = '2026-2027'", [lucas.id]))[0].fee_paid === false);
await q("insert into fee_payments (player_id, season, amount, method) values ($1, '2026-2027', $2, 'virement')", [lucas.id, lucasDue / 2]);
ok("vue d'ensemble : nombre de versements", (await q("select payments from licence_overview('2026-2027') where player_id = $1", [lucas.id]))[0].payments === 2);
for (const who of ["C", "E", "P", "A"]) {
  await as(who);
  const n = (await q("select * from fee_payments")).length;
  ok(`versements : ${who === "A" ? "visibles du dirigeant" : `invisibles (${who})`}`, who === "A" ? n === 2 : n === 0);
}
await as("C");
ok("versement : l'éducateur n'en saisit pas", !!(await err("insert into fee_payments (player_id, season, amount, method) values ($1, '2026-2027', 10, 'especes')", [lucas.id])));

// Attestation
await as("P");
const cert = (await q("select * from fee_certificate($1, '2026-2027')", [lucas.id]))[0];
ok("attestation : le parent l'obtient pour son enfant", cert && Number(cert.total) === lucasDue && cert.payments.length === 2 && cert.first_name === "Lucas", JSON.stringify(cert));
ok("attestation : signée du trésorier", cert?.treasurer === "Tprenom Tnom");
ok("attestation : rien pour un autre joueur", (await q("select * from fee_certificate($1, '2026-2027')", [senior.id])).length === 0);
await as("S");
ok("attestation : le joueur majeur l'obtient pour lui", (await q("select * from fee_certificate($1, '2026-2027')", [senior.id])).length === 1);
await as("C");
ok("attestation : pas pour l'éducateur", (await q("select * from fee_certificate($1, '2026-2027')", [lucas.id])).length === 0);
await as("T");
ok("attestation : le trésorier l'obtient pour tout joueur", (await q("select * from fee_certificate($1, '2026-2027')", [emma.id])).length === 1);
await as("anon");
ok("attestation : refusée aux visiteurs", !!(await err("select * from fee_certificate($1, '2026-2027')", [lucas.id])));

// Suppression d'un joueur avec versements
await as("A");
const [tmpP] = await q("insert into players (first_name, last_name, birth_date) values ('Temp', 'Joueur', '2015-01-01') returning id");
await q("insert into team_players values ($1, $2)", [u11.id, tmpP.id]);
await as("T");
await q("insert into fee_payments (player_id, season, amount, method) values ($1, '2026-2027', 30, 'especes')", [tmpP.id]);
await as("A");
ok("versement : supprimer un joueur supprime ses versements", !(await err("delete from players where id = $1", [tmpP.id])));

// Invitations
await as("C");
const [{ team_invite_code: code0 }] = await q("select team_invite_code($1)", [u11.id]);
ok("invitation : l'éducateur obtient le lien de son équipe", /^[a-z0-9]{10}$/.test(code0), code0);
ok("invitation : le même code tant qu'il n'est pas renouvelé", (await q("select team_invite_code($1) c", [u11.id]))[0].c === code0);
ok("invitation : l'éducateur lit le code de son équipe", (await q("select code from team_invites")).length === 1);
const renewed = (await q("select team_invite_code($1, true) c", [u11.id]))[0].c;
ok("invitation : renouveler change le code et invalide l'ancien", renewed !== code0 && (await q("select * from invite_team($1)", [code0])).length === 0);
const code = renewed;
ok("invitation : pas pour une autre équipe", !!(await err("select team_invite_code($1)", [s1.id])));
await as("P");
ok("invitation : pas pour un parent", !!(await err("select team_invite_code($1)", [u11.id])));
ok("invitation : code illisible pour un parent", (await q("select * from team_invites")).length === 0);
ok("invitation : code absent de la fiche équipe publique", !("invite_code" in (await q("select * from teams limit 1"))[0]));
await as("E");
ok("invitation : le secrétariat obtient le lien de toute équipe", !(await err("select team_invite_code($1)", [s1.id])));
await as("anon");
ok("invitation : le lien affiche l'équipe sans connexion", (await q("select team_name from invite_team($1)", [code]))[0]?.team_name === "U11");
ok("invitation : code inconnu sans résultat", (await q("select * from invite_team('zzzzzzzzzz')")).length === 0);
ok("invitation : demande impossible sans compte", !!(await err("select request_link($1, 'Lucas Martin')", [code])));
useClub(clubB);
await as("anon");
ok("invitation : code d'un autre club sans résultat", (await q("select * from invite_team($1)", [code])).length === 0);
useClub(clubA);

// Inscription par le lien
await as("super");
U.R = "9e000000-0000-0000-0000-000000000001";
await q("insert into auth.users values ($1, $2)", [U.R, JSON.stringify({ first_name: "Rprenom", last_name: "Rnom", club_id: clubA, invite_code: code.toUpperCase(), child_name: "Lucas Martin" })]);
ok("inscription par lien : compte en attente et demande créée", (await q("select status from club_members where user_id = $1 and club_id = $2", [U.R, clubA]))[0]?.status === "pending" && (await q("select team_id from link_requests where user_id = $1", [U.R]))[0]?.team_id === u11.id);
await q("insert into auth.users values ($1, $2)", ["9f000000-0000-0000-0000-000000000001", JSON.stringify({ first_name: "Z", last_name: "Z", club_id: clubB, invite_code: code, child_name: "Lucas" })]);
ok("inscription par lien : code d'un autre club ignoré", (await q("select 1 from link_requests where user_id = $1", ["9f000000-0000-0000-0000-000000000001"])).length === 0);
await as("S");
ok("invitation : un compte existant fait sa demande", !(await err("select request_link($1, 'Emma Durand')", [code])));
ok("invitation : nom trop court refusé", !!(await err("select request_link($1, 'E')", [code])));
ok("invitation : on voit sa propre demande", (await q("select * from link_requests")).length === 1);
await as("P");
ok("invitation : on ne voit pas les demandes des autres", (await q("select * from link_requests")).length === 0);
ok("invitation : candidats invisibles hors secrétariat", (await q("select * from link_request_candidates((select id from link_requests limit 1))")).length === 0);
await as("C");
const [reqR] = await (async () => { await as("super"); const r = await q("select id from link_requests where user_id = $1", [U.R]); await as("C"); return r; })();
ok("invitation : l'éducateur ne traite pas les demandes", !!(await err("select approve_link_request($1, $2)", [reqR.id, lucas.id])));
await as("E");
ok("invitation : le secrétariat voit les demandes", (await q("select * from link_requests")).length === 2);
const cands = await q("select * from link_request_candidates($1)", [reqR.id]);
ok("invitation : candidats = effectif de l'équipe, sans date de naissance", cands.some((c) => c.full_name === "Lucas Martin") && cands.every((c) => !("birth_date" in c)), JSON.stringify(cands));
ok("invitation : joueur hors de l'équipe refusé", !!(await err("select approve_link_request($1, $2)", [reqR.id, senior.id])));
ok("invitation : le secrétariat accepte", !(await err("select approve_link_request($1, $2)", [reqR.id, lucas.id])));
await as("super");
ok("invitation : compte validé et rattaché, demande close", (await q("select status from club_members where user_id = $1 and club_id = $2", [U.R, clubA]))[0].status === "active" && (await q("select 1 from guardians where user_id = $1 and player_id = $2", [U.R, lucas.id])).length === 1 && (await q("select 1 from link_requests where id = $1", [reqR.id])).length === 0);
ok("invitation : rattachement tracé au journal", (await q("select 1 from audit_log where action = 'rattachement' and summary like 'Rprenom Rnom rattaché comme parent de Lucas Martin'")).length === 1);

// Nettoyage (sans compte connecté, comme la clé secrète)
await as("super");
await q("select set_config('request.jwt.claim.sub', '', false)");
await q("delete from auth.users where id in ($1, $2)", [U.R, "9f000000-0000-0000-0000-000000000001"]);
await q("delete from link_requests");
await q("delete from fee_payments");
await q("delete from player_licences");
await q("delete from guardians where player_id = $1 and user_id = $2", [emma.id, U.P]);

// ================= Relances du bureau et livre de trésorerie (0035) =================
useClub(clubA);
await as("C");
ok("relance bureau : refusée à l'éducateur", !!(await err("select * from bureau_reminders('2026-2027', 'cotisation')")) && !!(await err("select * from bureau_reminders('2026-2027', 'dossier')")));
await as("P");
ok("relance bureau : refusée au parent", !!(await err("select * from bureau_reminders('2026-2027', 'dossier')")));
await as("E");
ok("relance bureau : la secrétaire ne relance pas les cotisations", !!(await err("select * from bureau_reminders('2026-2027', 'cotisation')")));
const remDoc = await q("select * from bureau_reminders('2026-2027', 'dossier')");
ok("relance bureau : la secrétaire relance les dossiers incomplets", remDoc.some((r) => r.player_id === lucas.id) && remDoc.some((r) => r.player_id === senior.id), JSON.stringify(remDoc));
ok("relance bureau : pas de seconde relance dans la foulée", (await q("select * from bureau_reminders('2026-2027', 'dossier')")).length === 0);
ok("relance bureau : la vue d'ensemble indique la dernière relance", (await q("select reminded_at from licence_overview('2026-2027') where player_id = $1", [lucas.id]))[0].reminded_at != null);
await as("T");
ok("relance bureau : le trésorier ne relance pas les dossiers", !!(await err("select * from bureau_reminders('2026-2027', 'dossier')")));
ok("relance bureau : type inconnu refusé", !!(await err("select * from bureau_reminders('2026-2027', 'tout')")));
ok("relance bureau : relancé aujourd'hui par le secrétariat, pas de doublon côté trésorier", (await q("select * from bureau_reminders('2026-2027', 'cotisation')")).length === 0);
await as("super");
await q("update player_licences set reminded_at = null");
await as("T");
const remS1 = await q("select * from bureau_reminders('2026-2027', 'cotisation', $1)", [s1.id]);
ok("relance bureau : limitée à l'équipe choisie", remS1.length > 0 && remS1.every((r) => r.player_id !== lucas.id) && remS1.some((r) => r.player_id === senior.id), JSON.stringify(remS1));
const remFee = await q("select * from bureau_reminders('2026-2027', 'cotisation')");
ok("relance bureau : le trésorier relance les cotisations dues du reste du club", remFee.some((r) => r.player_id === lucas.id) && remFee.every((r) => r.player_id !== senior.id && !r.fee_paid), JSON.stringify(remFee));
ok("relance bureau : équipe d'un autre club refusée", !!(await err("select * from bureau_reminders('2026-2027', 'cotisation', $1)", ["ab000000-0000-0000-0000-0000000000ff"])));
await q("insert into player_licences (player_id, season, fee_paid) values ($1, '2026-2027', true) on conflict (player_id, season) do update set fee_paid = true", [emma.id]);
await as("super");
await q("update player_licences set reminded_at = null");
await as("T");
ok("relance bureau : une cotisation payée n'est pas relancée", (await q("select * from bureau_reminders('2026-2027', 'cotisation')")).every((r) => r.player_id !== emma.id));
await as("super");
ok("relance bureau : chaque envoi tracé au journal", (await q("select summary from audit_log where action = 'relance' and club_id = $1", [clubA])).length === 4, JSON.stringify(await q("select summary from audit_log where action = 'relance'")));
useClub(clubB);
await as("T");
ok("relance bureau : sans effet dans un autre club", !!(await err("select * from bureau_reminders('2026-2027', 'cotisation')")));
useClub(clubA);

await as("T");
ok("trésorerie : le trésorier enregistre une recette", !(await err("insert into ledger_entries (season, entry_date, direction, category, label, amount, method) values ('2026-2027', '2026-10-04', 'recette', 'buvette', 'Buvette du tournoi', 184.5, 'especes')")));
const [dep] = await q("insert into ledger_entries (season, direction, category, label, amount) values ('2026-2027', 'depense', 'arbitrage', 'Arbitre S1 – Voisins', 42) returning id, created_by, club_id");
ok("trésorerie : auteur et club enregistrés", dep.created_by === U.T && dep.club_id === clubA);
ok("trésorerie : montant nul refusé", !!(await err("insert into ledger_entries (season, direction, category, label, amount) values ('2026-2027', 'depense', 'autre', 'x', 0)")));
ok("trésorerie : catégorie inconnue refusée", !!(await err("insert into ledger_entries (season, direction, category, label, amount) values ('2026-2027', 'depense', 'yacht', 'x', 5)")));
ok("trésorerie : sens inconnu refusé", !!(await err("insert into ledger_entries (season, direction, category, label, amount) values ('2026-2027', 'virement', 'autre', 'x', 5)")));
ok("trésorerie : libellé obligatoire", !!(await err("insert into ledger_entries (season, direction, category, label, amount) values ('2026-2027', 'depense', 'autre', '', 5)")));
for (const who of ["E", "C", "P"]) {
  await as(who);
  ok(`trésorerie : invisible et fermée pour ${who}`, (await q("select 1 from ledger_entries")).length === 0 && !!(await err("insert into ledger_entries (season, direction, category, label, amount) values ('2026-2027', 'recette', 'don', 'x', 5)")) && (await q("delete from ledger_entries returning 1")).length === 0);
}
await as("anon");
ok("trésorerie : invisible sans compte", (await q("select 1 from ledger_entries")).length === 0);
await as("A");
ok("trésorerie : le dirigeant lit le livre", (await q("select 1 from ledger_entries")).length === 2);
await as("T");
ok("trésorerie : le trésorier supprime une écriture", (await q("delete from ledger_entries where id = $1 returning 1", [dep.id])).length === 1);
await as("super");
ok("trésorerie : écritures tracées au journal", (await q("select summary from audit_log where action = 'tresorerie' and club_id = $1 order by at", [clubA])).map((r) => r.summary).join(" | ") === "Recette ajoutée : Buvette du tournoi (184,50 €) | Dépense ajoutée : Arbitre S1 – Voisins (42,00 €) | Dépense supprimée : Arbitre S1 – Voisins (42,00 €)", JSON.stringify(await q("select summary from audit_log where action = 'tresorerie'")));
useClub(clubB);
await as("T");
ok("trésorerie : rien dans un autre club", (await q("select 1 from ledger_entries")).length === 0 && !!(await err("insert into ledger_entries (season, direction, category, label, amount) values ('2026-2027', 'recette', 'don', 'x', 5)")) && !!(await err("insert into ledger_entries (club_id, season, direction, category, label, amount) values ($1, '2026-2027', 'recette', 'don', 'x', 5)", [clubA])));
useClub(clubA);
await as("super");
await q("select set_config('request.jwt.claim.sub', '', false)");
await q("delete from player_licences");

// ================= Composition, changements, officiels =================
await as("C");
const [cm] = await q("insert into matches (team_id, opponent, kickoff, is_home, formation) values ($1, 'Compo FC', now() + interval '2 days', true, '2-3-2') returning id", [u11.id]);
ok("compo : système de jeu invalide refusé", !!(await err("update matches set formation = '4-4-2-x' where id = $1", [cm.id])));
ok("compo : l'éducateur place un titulaire", !(await err("insert into match_lineups values ($1, $2, 'starter', 0)", [cm.id, lucas.id])));
ok("compo : un remplaçant n'a pas de place", !!(await err("insert into match_lineups values ($1, $2, 'sub', 3)", [cm.id, emma.id])));
ok("compo : deux joueurs à la même place refusés", !!(await err("insert into match_lineups values ($1, $2, 'starter', 0)", [cm.id, emma.id])));
await q("insert into match_lineups values ($1, $2, 'sub', null)", [cm.id, emma.id]);
ok("compo : joueur hors effectif refusé", !!(await err("insert into match_lineups values ($1, $2, 'sub', null)", [cm.id, senior.id])));
ok("compo : changement enregistré", !(await err("insert into match_substitutions (match_id, minute, player_out, player_in, created_by) values ($1, 20, $2, $3, $4)", [cm.id, lucas.id, emma.id, U.C])));
ok("compo : changement avec un joueur hors effectif refusé", !!(await err("insert into match_substitutions (match_id, minute, player_out, player_in) values ($1, 25, $2, $3)", [cm.id, lucas.id, senior.id])));
{
  const opSub = "0b000000-0000-4000-8000-000000000001";
  await q("insert into match_substitutions (id, match_id, minute, player_out, player_in) values ($1, $2, 30, $3, $4)", [opSub, cm.id, emma.id, lucas.id]);
  let code = null;
  try { await db.query("insert into match_substitutions (id, match_id, minute, player_out, player_in) values ($1, $2, 30, $3, $4)", [opSub, cm.id, emma.id, lucas.id]); } catch (e) { code = e.code; }
  ok("compo : un changement rejoué avec le même identifiant est refusé (23505)", code === "23505" && (await q("select count(*)::int n from match_substitutions where id = $1", [opSub]))[0].n === 1, String(code));
  await q("delete from match_substitutions where id = $1", [opSub]);
}
const [cpl] = await q("insert into matches (team_id, kind, opponent, kickoff) values ($1, 'plateau', '', now() + interval '3 days') returning id", [u11.id]);
ok("compo : pas de composition pour un plateau", !!(await err("insert into match_lineups values ($1, $2, 'starter', 0)", [cpl.id, lucas.id])));
await as("P");
ok("compo : invisible des parents", (await q("select * from match_lineups")).length === 0 && (await q("select * from match_substitutions")).length === 0);
ok("compo : un parent ne place pas son enfant", !!(await err("insert into match_lineups values ($1, $2, 'starter', 5)", [cm.id, lucas.id])));
await as("S");
ok("compo : invisible d'une autre équipe", (await q("select * from match_lineups")).length === 0);
await as("anon");
ok("compo : invisible des visiteurs", (await q("select * from match_lineups")).length === 0);

// Officiels
await as("C");
const members = await q("select id, display_name from assignable_members()");
ok("officiels : l'éducateur voit les comptes validés à désigner (noms abrégés)", members.some((r) => r.id === U.S) && members.every((r) => /^\S+ \S\.$/.test(r.display_name)), JSON.stringify(members));
ok("officiels : l'éducateur désigne un arbitre pour un match à domicile", !(await err("insert into match_officials (match_id, role, user_id, assigned_by) values ($1, 'referee', $2, $3)", [cm.id, U.S, U.C])));
ok("officiels : un seul arbitre par match", !!(await err("insert into match_officials (match_id, role, user_id) values ($1, 'referee', $2)", [cm.id, U.P])));
ok("officiels : délégué désigné", !(await err("insert into match_officials (match_id, role, user_id) values ($1, 'delegate', $2)", [cm.id, U.P])));
const [away] = await q("insert into matches (team_id, opponent, kickoff, is_home) values ($1, 'Loin FC', now() + interval '2 days', false) returning id", [u11.id]);
ok("officiels : pas pour un match à l'extérieur", !!(await err("insert into match_officials (match_id, role, user_id) values ($1, 'referee', $2)", [away.id, U.S])));
ok("officiels : pas pour un plateau", !!(await err("insert into match_officials (match_id, role, user_id) values ($1, 'referee', $2)", [cpl.id, U.S])));
ok("officiels : pas un compte en attente", !!(await err("insert into match_officials (match_id, role, user_id) values ($1, 'assistant', $2)", [cm.id, U.X])));
await as("A");
const [s1m] = await q("insert into matches (team_id, opponent, kickoff, is_home) values ($1, 'Seniors FC', now() + interval '2 days', true) returning id", [s1.id]);
await as("C");
ok("officiels : pas pour l'équipe d'un autre", !!(await err("insert into match_officials (match_id, role, user_id) values ($1, 'referee', $2)", [s1m.id, U.S])));
await as("S");
ok("officiels : la personne désignée voit sa désignation", (await q("select role from match_officials where user_id = $1", [U.S])).length === 1);
ok("officiels : un membre ne se désigne pas lui-même", !!(await err("insert into match_officials (match_id, role, user_id) values ($1, 'assistant', $2)", [cm.id, U.S])));
ok("officiels : un membre ne voit pas la liste des comptes", (await q("select * from assignable_members()")).length === 0);
await as("anon");
ok("officiels : invisibles des visiteurs", (await q("select * from match_officials")).length === 0);
ok("officiels : liste des comptes refusée aux visiteurs", !!(await err("select * from assignable_members()")));
await as("C");
ok("officiels : l'éducateur retire une désignation", (await q("delete from match_officials where match_id = $1 and role = 'delegate' returning role", [cm.id])).length === 1);
await as("A");
await q("delete from matches where id = any($1::uuid[])", [[cm.id, cpl.id, away.id, s1m.id]]);

// ================= Accusés de lecture =================
await as("C");
const [msgT] = await q("insert into messages (team_id, audience, title, body, author_id) values ($1, 'parents', 'Tenue', 'Maillot blanc', $2) returning id", [u11.id, U.C]);
await as("A");
const [msgClub] = await q("insert into messages (team_id, audience, title, body, author_id) values (null, 'all', 'AG', 'Vendredi', $1) returning id", [U.A]);
await as("P");
ok("lecture : le parent marque comme lu un message de son équipe", !(await err("insert into message_reads (message_id, user_id) values ($1, $2)", [msgT.id, U.P])));
ok("lecture : pas au nom d'un autre", !!(await err("insert into message_reads (message_id, user_id) values ($1, $2)", [msgClub.id, U.Q])));
ok("lecture : le parent ne voit pas le suivi des lectures", (await q("select * from message_read_status($1)", [msgT.id])).length === 0);
ok("lecture : le parent ne relance pas", !!(await err("select * from message_remind($1)", [msgT.id])));
await as("S");
ok("lecture : pas pour un message d'une autre équipe", !!(await err("insert into message_reads (message_id, user_id) values ($1, $2)", [msgT.id, U.S])));
ok("lecture : le joueur ne voit pas qui a lu", (await q("select * from message_reads")).length === 0);
await as("C");
const rst = await q("select user_id, read_at from message_read_status($1)", [msgT.id]);
ok("lecture : l'éducateur voit les parents visés, lus et non lus", rst.some((r) => r.user_id === U.P && r.read_at) && rst.some((r) => r.user_id === U.Q && !r.read_at) && !rst.some((r) => r.user_id === U.S || r.user_id === U.C), JSON.stringify(rst));
const cnt = await q("select message_id, recipients::int, readers::int from message_read_counts($1)", [[msgT.id, msgClub.id]]);
ok("lecture : compteurs seulement pour ses messages", cnt.length === 1 && cnt[0].readers === 1 && cnt[0].recipients >= 2, JSON.stringify(cnt));
const rem1 = await q("select user_id from message_remind($1)", [msgT.id]);
ok("lecture : relance des seuls non-lecteurs", rem1.some((r) => r.user_id === U.Q) && !rem1.some((r) => r.user_id === U.P));
ok("lecture : pas de seconde relance dans les 12 h", (await q("select * from message_remind($1)", [msgT.id])).length === 0);
ok("lecture : l'éducateur ne suit pas une annonce du club", (await q("select * from message_read_status($1)", [msgClub.id])).length === 0);
await as("A");
const stClub = await q("select user_id from message_read_status($1)", [msgClub.id]);
ok("lecture : annonce au club, tous les comptes validés sauf l'auteur", stClub.some((r) => r.user_id === U.S) && !stClub.some((r) => r.user_id === U.A || r.user_id === U.X));

// ================= Sondages =================
await as("C");
const [poll] = await q("insert into polls (team_id, audience, question, allow_comment, created_by) values ($1, 'all', 'Taille de survêtement ?', true, $2) returning id", [u11.id, U.C]);
const opts = await q("insert into poll_options (poll_id, label, position) values ($1, 'S', 0), ($1, 'M', 1), ($1, 'L', 2) returning id, label", [poll.id]);
const opt = (l) => opts.find((o) => o.label === l).id;
ok("sondage : pas pour une autre équipe", !!(await err("insert into polls (team_id, question, created_by) values ($1, 'Question ?', $2)", [s1.id, U.C])));
ok("sondage : pas pour tout le club sans être dirigeant", !!(await err("insert into polls (team_id, question, created_by) values (null, 'Question ?', $1)", [U.C])));
await as("P");
ok("sondage : le parent voit le sondage de son équipe", (await q("select id from polls")).some((r) => r.id === poll.id));
ok("sondage : le parent répond avec une précision", !(await err("select poll_vote($1, $2, 'Lucas : M')", [poll.id, [opt("M")]])));
ok("sondage : un seul choix si non multiple", !!(await err("select poll_vote($1, $2)", [poll.id, [opt("S"), opt("L")]])));
ok("sondage : choix d'un autre sondage refusé", !!(await err("select poll_vote($1, $2)", [poll.id, [poll.id]])));
ok("sondage : le parent change d'avis", !(await err("select poll_vote($1, $2, 'Lucas : L')", [poll.id, [opt("L")]])));
ok("sondage : pas d'écriture directe dans les votes", !!(await err("insert into poll_votes values ($1, $2, $3)", [poll.id, opt("S"), U.P])));
const pres = await q("select label, votes::int, mine from poll_results($1)", [poll.id]);
ok("sondage : résultats agrégés avec mon choix", JSON.stringify(pres.map((r) => [r.label, r.votes, r.mine])) === '[["S",0,false],["M",0,false],["L",1,true]]', JSON.stringify(pres));
ok("sondage : le parent ne voit pas le détail des réponses", (await q("select * from poll_responses($1)", [poll.id])).length === 0);
ok("sondage : le parent ne modifie pas le sondage", (await q("update polls set question = 'x' where id = $1 returning id", [poll.id])).length === 0);
await as("S");
ok("sondage : invisible d'une autre équipe", !(await q("select id from polls")).some((r) => r.id === poll.id));
ok("sondage : réponse refusée hors de l'équipe", !!(await err("select poll_vote($1, $2)", [poll.id, [opt("S")]])));
await as("anon");
ok("sondage : invisible des visiteurs", (await q("select * from polls")).length === 0);
await as("C");
const resp = await q("select user_id, choices, comment, answered_at from poll_responses($1)", [poll.id]);
ok("sondage : l'éducateur voit qui a répondu quoi", resp.some((r) => r.user_id === U.P && r.choices === "L" && r.comment === "Lucas : L") && resp.some((r) => r.user_id === U.Q && !r.answered_at), JSON.stringify(resp));
const prem = await q("select user_id from poll_remind($1)", [poll.id]);
ok("sondage : relance des seules personnes sans réponse", prem.some((r) => r.user_id === U.Q) && !prem.some((r) => r.user_id === U.P || r.user_id === U.C));
ok("sondage : pas de seconde relance dans les 12 h", (await q("select * from poll_remind($1)", [poll.id])).length === 0);
await q("update polls set closes_at = now() - interval '1 minute' where id = $1", [poll.id]);
await as("P");
ok("sondage : clos, plus de réponse", !!(await err("select poll_vote($1, $2)", [poll.id, [opt("S")]])));
await as("A");
const [clubPoll] = await q("insert into polls (team_id, question, multiple, created_by) values (null, 'Date de la fête ?', true, $1) returning id", [U.A]);
const copts = await q("insert into poll_options (poll_id, label) values ($1, '20 juin'), ($1, '27 juin') returning id", [clubPoll.id]);
await as("S");
ok("sondage du club : plusieurs choix possibles", !(await err("select poll_vote($1, $2, 'ignoré')", [clubPoll.id, copts.map((o) => o.id)])));
ok("sondage du club : précision ignorée si non prévue", (await q("select comment from poll_answers where poll_id = $1", [clubPoll.id]))[0].comment === null);
await as("A");
await q("delete from polls where id = any($1::uuid[])", [[poll.id, clubPoll.id]]);
await q("delete from messages where id = any($1::uuid[])", [[msgT.id, msgClub.id]]);

// Relance automatique des convocations sans réponse
await as("C");
const kickR = new Date(Date.now() + 30 * 3600e3).toISOString();
const [mR] = await q("insert into matches (team_id, opponent, kickoff) values ($1, 'FC Relance', $2) returning id", [u11.id, kickR]);
const [convR] = await q("insert into convocations (match_id, meet_at, published) values ($1, $2, false) returning id, published_at", [mR.id, kickR]);
ok("relance : pas de date de publication pour un brouillon", convR.published_at === null);
await q("insert into convocation_players (convocation_id, player_id) values ($1, $2), ($1, $3)", [convR.id, lucas.id, emma.id]);
await as("super");
await q("update convocation_players set response = 'present' where convocation_id = $1 and player_id = $2", [convR.id, lucas.id]);
await q("update convocation_players set response = 'pending' where convocation_id = $1 and player_id = $2", [convR.id, emma.id]);
await q("update convocation_players set added_at = now() - interval '1 day' where convocation_id = $1", [convR.id]);
const winTo = new Date(Date.now() + 48 * 3600e3).toISOString();
const remind = async () => { await as("service"); const r = await q("select * from convocation_reminders(now(), $1)", [winTo]); await as("super"); return r.filter((x) => x.match_id === mR.id); };
ok("relance : brouillon jamais relancé", (await remind()).length === 0);
await as("C");
await q("update convocations set published = true where id = $1", [convR.id]);
await as("super");
ok("relance : date de publication posée à la publication", !!(await q("select published_at from convocations where id = $1", [convR.id]))[0].published_at);
ok("relance : pas de relance juste après la publication", (await remind()).length === 0);
await q("update convocations set published_at = now() - interval '7 hours' where id = $1", [convR.id]);
const remR = await remind();
ok("relance : seule la famille sans réponse, nom abrégé", remR.length === 1 && remR[0].user_id === U.Q && remR[0].player_name === "Emma D.", JSON.stringify(remR));
ok("relance : une seule fois par convoqué", (await remind()).length === 0);
await q("update convocation_players set reminded_at = null, added_at = now() where convocation_id = $1 and player_id = $2", [convR.id, emma.id]);
ok("relance : pas de relance juste après l'ajout du joueur", (await remind()).length === 0);
await q("update convocation_players set added_at = now() - interval '7 hours' where convocation_id = $1", [convR.id]);
await q("update matches set status = 'postponed' where id = $1", [mR.id]);
ok("relance : match reporté jamais relancé", (await remind()).length === 0);
await q("update matches set status = 'scheduled' where id = $1", [mR.id]);
await as("C");
ok("relance : l'éducateur ne peut pas déclencher la relance", !!(await err("select * from convocation_reminders(now(), now() + interval '2 days')")));
await as("A");
ok("relance : un dirigeant non plus (clé secrète seulement)", !!(await err("select * from convocation_reminders(now(), now() + interval '2 days')")));
await as("super");
ok("relance : rien n'a été marqué par les appels refusés", (await q("select reminded_at from convocation_players where convocation_id = $1 and player_id = $2", [convR.id, emma.id]))[0].reminded_at === null);

// Cartes de joueur publiques (majeurs seulement)
await as("super");
const [tom] = await q("insert into players (first_name, last_name, birth_date) values ('Tom', 'Leclercq', '1995-06-01') returning id");
await q("insert into team_players values ($1, $2)", [s1.id, tom.id]);
const [mC] = await q("insert into matches (team_id, opponent, kickoff, status, score_for, score_against, ended_at) values ($1, 'FC Carte', now() - interval '3 days', 'played', 2, 1, now() - interval '3 days') returning id", [s1.id]);
const [convC] = await q("insert into convocations (match_id, meet_at, published) values ($1, now() - interval '3 days', true) returning id", [mC.id]);
await q("insert into convocation_players (convocation_id, player_id, response) values ($1, $2, 'present'), ($1, $3, 'present')", [convC.id, senior.id, tom.id]);
await q("insert into match_lineups (match_id, player_id, role, slot) values ($1, $2, 'starter', 9), ($1, $3, 'sub', null)", [mC.id, senior.id, tom.id]);
await q("insert into match_substitutions (match_id, minute, player_out, player_in) values ($1, 60, $2, $3)", [mC.id, senior.id, tom.id]);
await q("insert into match_events (match_id, kind, side, minute, player_id) values ($1, 'goal', 'club', 12, $2), ($1, 'yellow', 'club', 40, $2), ($1, 'goal', 'club', 75, $3)", [mC.id, senior.id, tom.id]);
const since = "2000-01-01T00:00:00Z";
await as("anon");
const card = (await q("select player_card($1, $2) as c", [senior.id, since]))[0].c;
ok("carte : un visiteur voit la carte d'un joueur majeur", card?.last_name === "Benali" && card.matches.length === 1, JSON.stringify(card));
const cardM = card?.matches?.[0];
ok("carte : titulaire, sélectionné, ses buts et cartons", cardM?.role === "starter" && cardM.selected && cardM.events.filter((e) => e.kind === "goal").length === 1 && cardM.events.some((e) => e.kind === "yellow"));
ok("carte : seuls ses propres changements et événements", cardM?.subs.length === 1 && cardM.events.length === 2);
ok("carte : jamais de carte pour un mineur", (await q("select player_card($1, $2) as c", [lucas.id, since]))[0].c === null);
ok("carte : effectif public des majeurs seulement", (await q("select player_id from team_public_players($1)", [u11.id])).length === 0 && (await q("select player_id from team_public_players($1)", [s1.id])).length === 2);
ok("carte : pas de date de naissance ni de compte dans la carte", !("birth_date" in card) && !("user_id" in card));
ok("carte : un visiteur ne modifie pas la carte", !!(await err("select can_edit_player_photo($1)", [senior.id])));
await as("S");
await q("select set_image_consent($1, true)", [senior.id]);
const photo = `${senior.id}/${"0".repeat(8)}-0000-0000-0000-${"0".repeat(12)}.webp`;
ok("carte : dossier illisible refusé sans erreur", (await q("select can_edit_player_folder('pas-un-uuid') as ok"))[0].ok === false && (await q("select can_edit_player_folder($1) as ok", [senior.id]))[0].ok === true);
ok("carte : le joueur majeur peut envoyer sa photo", (await q("select can_edit_player_photo($1) as ok", [senior.id]))[0].ok === true);
ok("carte : le joueur majeur choisit sa photo", !(await err("update players set photo_path = $2 where id = $1", [senior.id, photo])));
ok("carte : photo d'un autre joueur refusée", !!(await err("update players set photo_path = $2 where id = $1", [senior.id, `${tom.id}/${"0".repeat(8)}-0000-0000-0000-${"0".repeat(12)}.webp`])));
await as("anon");
ok("carte : photo visible avec le droit à l'image", (await q("select player_card($1, $2) as c", [senior.id, since]))[0].c.photo_path === photo);
await as("C");
ok("carte : un éducateur d'une autre équipe ne gère pas la carte", (await q("select can_edit_player_photo($1) as ok", [senior.id]))[0].ok === false);
ok("carte : pas de photo pour un mineur, même par son éducateur", (await q("select can_edit_player_photo($1) as ok", [lucas.id]))[0].ok === false);
await as("super");
await q("update players set image_consent = true, photo_path = $2 where id = $1", [lucas.id, `${lucas.id}/${"0".repeat(8)}-0000-0000-0000-${"0".repeat(12)}.webp`]);
ok("carte : une photo de mineur n'est jamais enregistrée", (await q("select photo_path from players where id = $1", [lucas.id]))[0].photo_path === null);
await q("update players set image_consent = false where id = $1", [lucas.id]);
await as("S");
await q("select set_image_consent($1, false)", [senior.id]);
ok("carte : retrait du droit à l'image = photo détachée", (await q("select photo_path from players where id = $1", [senior.id]))[0].photo_path === null);
ok("carte : le joueur majeur masque sa carte", !(await err("update players set card_public = false where id = $1", [senior.id])));
await as("anon");
ok("carte : carte masquée invisible", (await q("select player_card($1, $2) as c", [senior.id, since]))[0].c === null && (await q("select player_id from team_public_players($1)", [s1.id])).length === 1);
await as("A");
ok("carte : un dirigeant peut la rendre publique", !(await err("update players set card_public = true where id = $1", [senior.id])));

// Profil du joueur (pied fort, arrivée au club, présentation)
await as("S");
ok("profil : le joueur majeur remplit son profil", !(await err("update players set strong_foot = 'gauche', joined_year = 2015, bio = '  Milieu box-to-box.  ' where id = $1", [senior.id])));
ok("profil : présentation nettoyée", (await q("select bio from players where id = $1", [senior.id]))[0].bio === "Milieu box-to-box.");
ok("profil : pied fort inconnu refusé", !!(await err("update players set strong_foot = 'tête' where id = $1", [senior.id])));
ok("profil : présentation trop longue refusée", !!(await err("update players set bio = $2 where id = $1", [senior.id, "x".repeat(281)])));
await as("anon");
const profCard = (await q("select player_card($1, $2) as c", [senior.id, since]))[0].c;
ok("profil : visible sur la carte publique", profCard?.strong_foot === "gauche" && profCard.joined_year === 2015 && profCard.bio === "Milieu box-to-box.");
await as("P");
ok("profil : un parent ne remplit pas le profil de son enfant", !!(await err("update players set bio = 'Salut' where id = $1", [lucas.id])));
ok("profil : un parent modifie toujours le reste (numéro)", !(await err("update players set shirt_number = 7 where id = $1", [lucas.id])));
await as("C");
ok("profil : un éducateur d'une autre équipe ne le modifie pas", (await q("update players set bio = 'x' where id = $1 returning id", [senior.id])).length === 0);
await as("A");
ok("profil : un dirigeant peut le corriger", !(await err("update players set joined_year = 2014 where id = $1", [senior.id])));

// Mots de l'éducateur (espace privé du joueur)
await as("C");
const [ntL] = await q("insert into player_notes (player_id, author_id, body) values ($1, $2, 'Bravo pour ton match, travaille ton pied gauche.') returning id", [lucas.id, U.C]);
ok("mots : l'éducateur écrit à un joueur de son équipe", !!ntL);
ok("mots : pas au nom d'un autre", !!(await err("insert into player_notes (player_id, author_id, body) values ($1, $2, 'x')", [lucas.id, U.A])));
ok("mots : pas à un joueur d'une autre équipe", !!(await err("insert into player_notes (player_id, author_id, body) values ($1, $2, 'x')", [senior.id, U.C])));
ok("mots : message vide refusé", !!(await err("insert into player_notes (player_id, author_id, body) values ($1, $2, '   ')", [lucas.id, U.C])));
await as("P");
ok("mots : le parent lit le mot de son enfant", (await q("select body from player_notes")).length === 1);
ok("mots : le parent n'écrit pas", !!(await err("insert into player_notes (player_id, author_id, body) values ($1, $2, 'x')", [lucas.id, U.P])));
ok("mots : le parent ne supprime pas", (await q("delete from player_notes where id = $1 returning id", [ntL.id])).length === 0);
await as("Q");
ok("mots : un autre parent ne lit rien", (await q("select * from player_notes")).length === 0);
await as("S");
ok("mots : un autre joueur ne lit rien", (await q("select * from player_notes")).length === 0);
await as("anon");
ok("mots : rien pour un visiteur", (await q("select * from player_notes")).length === 0);
await as("A");
const [ntS] = await q("insert into player_notes (player_id, author_id, body) values ($1, $2, 'Capitaine samedi.') returning id", [senior.id, U.A]);
await as("S");
ok("mots : le joueur majeur lit les siens", (await q("select body from player_notes")).map((r) => r.body).join() === "Capitaine samedi.");
await as("C");
ok("mots : l'auteur supprime le sien", (await q("delete from player_notes where id = $1 returning id", [ntL.id])).length === 1);
ok("mots : l'éducateur ne voit pas ceux d'une autre équipe", (await q("select * from player_notes where id = $1", [ntS.id])).length === 0);

// Progression des joueurs (migration 0047)
await as("P");
ok("bilan privé : le parent lit celui de son enfant mineur", (await q("select private_player_card($1, $2) as c", [lucas.id, since]))[0].c?.first_name === "Lucas");
ok("bilan privé : jamais de photo", (await q("select private_player_card($1, $2) as c", [lucas.id, since]))[0].c?.photo_path === null);
ok("bilan privé : pas celui d'un autre enfant", (await q("select private_player_card($1, $2) as c", [emma.id, since]))[0].c === null);
await as("C");
ok("bilan privé : l'éducateur lit ceux de son équipe", (await q("select private_player_card($1, $2) as c", [emma.id, since]))[0].c?.first_name === "Emma");
ok("bilan privé : pas ceux d'une autre équipe", (await q("select private_player_card($1, $2) as c", [senior.id, since]))[0].c === null);
await as("anon");
ok("bilan privé : fermé aux visiteurs", !!(await err("select private_player_card($1, $2)", [lucas.id, since])) || (await q("select private_player_card($1, $2) as c", [lucas.id, since]))[0].c === null);

await as("S");
const [goalS] = await q("insert into player_goals (player_id, title, author_id) values ($1, 'Frapper du pied gauche', $2) returning id", [senior.id, U.S]);
ok("objectifs : le joueur se fixe un objectif", !!goalS);
const [ckS] = await q("insert into goal_checkins (goal_id, rating, author_id, by_staff) values ($1, 3, $2, true) returning by_staff", [goalS.id, U.S]);
ok("objectifs : point d'étape du joueur, jamais marqué « éducateur »", ckS?.by_staff === false);
await as("P");
const [goalL] = await q("insert into player_goals (player_id, title, author_id) values ($1, 'Appeler le ballon', $2) returning id", [lucas.id, U.P]);
ok("objectifs : le parent en fixe pour son enfant", !!goalL);
ok("objectifs : pas pour un autre enfant", !!(await err("insert into player_goals (player_id, title, author_id) values ($1, 'X objectif', $2)", [emma.id, U.P])));
await as("C");
ok("objectifs : l'éducateur les voit", (await q("select id from player_goals")).length === 1);
ok("objectifs : point d'étape de l'éducateur marqué comme tel", (await q("insert into goal_checkins (goal_id, rating, author_id) values ($1, 4, $2) returning by_staff", [goalL.id, U.C]))[0]?.by_staff === true);
await as("Q");
ok("objectifs : un autre parent ne voit rien", (await q("select id from player_goals")).length === 0 && (await q("select id from goal_checkins")).length === 0);

await as("super");
const [mFb] = await q("insert into matches (team_id, opponent, kickoff, status, score_for, score_against, ended_at) values ($1, 'Ressenti FC', now() - interval '1 day', 'played', 1, 1, now() - interval '1 day') returning id", [u11.id]);
const [mOld] = await q("insert into matches (team_id, opponent, kickoff, status, score_for, score_against, ended_at) values ($1, 'Ancien FC', now() - interval '20 days', 'played', 0, 2, now() - interval '20 days') returning id", [u11.id]);
await as("P");
ok("ressenti : le parent le donne pour son enfant", !(await err("insert into match_feedback (match_id, player_id, feeling, fatigue, pain, author_id) values ($1, $2, 4, 3, true, $3)", [mFb.id, lucas.id, U.P])));
ok("ressenti : pas pour un vieux match", !!(await err("insert into match_feedback (match_id, player_id, feeling, fatigue, author_id) values ($1, $2, 4, 3, $3)", [mOld.id, lucas.id, U.P])));
ok("ressenti : pas pour un autre enfant", !!(await err("insert into match_feedback (match_id, player_id, feeling, fatigue, author_id) values ($1, $2, 4, 3, $3)", [mFb.id, emma.id, U.P])));
ok("ressenti : note bornée", !!(await err("update match_feedback set feeling = 9 where player_id = $1", [lucas.id])));
await as("C");
ok("ressenti : l'éducateur le lit", (await q("select pain from match_feedback"))[0]?.pain === true);
ok("ressenti : l'éducateur ne l'écrit pas à la place", !!(await err("insert into match_feedback (match_id, player_id, feeling, fatigue, author_id) values ($1, $2, 4, 3, $3)", [mFb.id, emma.id, U.C])));
await as("Q");
ok("ressenti : un autre parent ne le lit pas", (await q("select id from match_feedback")).length === 0);

await as("C");
ok("compétences : l'éducateur coche", !(await err("insert into player_skills (player_id, skill, author_id) values ($1, 'conduite', $2)", [lucas.id, U.C])));
ok("compétences : pas pour une autre équipe", !!(await err("insert into player_skills (player_id, skill, author_id) values ($1, 'conduite', $2)", [senior.id, U.C])));
await as("P");
ok("compétences : le parent les lit", (await q("select skill from player_skills")).map((r) => r.skill).join() === "conduite");
ok("compétences : le parent ne coche pas", !!(await err("insert into player_skills (player_id, skill, author_id) values ($1, 'passe', $2)", [lucas.id, U.P])));

ok("postes : le parent donne les postes préférés", !(await err("insert into player_positions (player_id, positions) values ($1, $2)", [lucas.id, ["Milieu", "Attaquant"]])));
ok("postes : trois au plus", !!(await err("update player_positions set positions = $2 where player_id = $1", [lucas.id, ["A", "B", "C", "D"]])));
ok("postes : pas pour un autre enfant", !!(await err("insert into player_positions (player_id, positions) values ($1, $2)", [emma.id, ["Gardien"]])));
await as("C");
ok("postes : l'éducateur les lit", (await q("select positions from player_positions"))[0]?.positions?.join() === "Milieu,Attaquant");
await as("Q");
ok("postes : un autre parent ne les lit pas", (await q("select * from player_positions")).length === 0);

// Niveaux, série et prono du buteur (migration 0048)
await as("P");
{
  const eng = await q("select kind, n, xp from my_engagement($1)", [since]);
  const kinds = new Set(eng.map((r) => r.kind));
  ok("niveaux : mes gestes comptent (convocation, ressenti, présence)", kinds.has("convocation") && kinds.has("ressenti") && kinds.has("presence"), JSON.stringify(eng));
  ok("niveaux : barème appliqué", eng.filter((r) => r.kind === "ressenti").every((r) => r.xp === 10 * r.n));
}
await as("super");
await q("insert into match_events (match_id, kind, side, minute, created_by) values ($1, 'goal', 'opp', 5, $2), ($1, 'goal', 'opp', 9, $2)", [mFb.id, U.C]);
await as("C");
{
  const direct = (await q("select n, xp from my_engagement($1) where kind = 'direct'", [since]))[0];
  ok("niveaux : l'encadrement gagne des points par match suivi, pas par geste", direct?.n === 1 && direct?.xp === 5, JSON.stringify(direct));
}
await as("super");
await q("delete from match_events where match_id = $1 and created_by = $2", [mFb.id, U.C]);
await as("P");
await as("super");
{
  const [past] = await q("insert into volunteer_slots (title, starts_at, needed) values ('Buvette passée', now() - interval '2 hours', 2) returning id");
  const [next] = await q("insert into volunteer_slots (title, starts_at, needed) values ('Buvette à venir', now() + interval '2 days', 2) returning id");
  await q("insert into volunteer_signups (slot_id, user_id) values ($1, $3), ($2, $3)", [past.id, next.id, U.Q]);
  await as("Q");
  const b = (await q("select n, xp from my_engagement($1) where kind = 'benevole'", [since]))[0];
  ok("niveaux : bénévolat compté une fois le créneau commencé, pas à l'inscription", b?.n === 1 && b?.xp === 10, JSON.stringify(b));
  await as("super");
  await q("delete from volunteer_slots where id in ($1, $2)", [past.id, next.id]);
}
await as("P");
ok("niveaux : le détail brut des gestes est fermé aux comptes", !!(await err("select * from activity_events(null, null, $1)", [since])));
ok("niveaux : le récap du lundi est fermé aux comptes", !!(await err("select * from engagement_digest($1, now() - interval '7 days', now())", [since])));
await as("Q");
ok("niveaux : un autre parent ne voit pas mes gestes", !(await q("select kind from my_engagement($1)", [since])).some((r) => r.kind === "ressenti"));
await as("anon");
ok("niveaux : rien pour un visiteur", !!(await err("select * from my_engagement($1)", [since])) || (await q("select * from my_engagement($1)", [since])).length === 0);

await as("A");
const [mSc] = await q("insert into matches (team_id, opponent, kickoff) values ($1, 'Buteur FC', now() + interval '2 days') returning id", [s1.id]);
const [mScU] = await q("insert into matches (team_id, opponent, kickoff) values ($1, 'Buteur Jeunes', now() + interval '2 days') returning id", [u11.id]);
await as("P");
const scCands = await q("select display_name from scorer_candidates($1)", [mSc.id]);
ok("buteur : candidats de l'équipe du match", scCands.some((r) => r.display_name === "Karim Benali") && !scCands.some((r) => r.display_name.startsWith("Lucas")), JSON.stringify(scCands));
ok("buteur : mineur en nom abrégé", (await q("select display_name from scorer_candidates($1)", [mScU.id])).some((r) => r.display_name === "Lucas M."));
ok("buteur : pas un joueur d'une autre équipe", !!(await err("insert into predictions (match_id, user_id, score_for, score_against, scorer_id) values ($1, $2, 2, 0, $3)", [mSc.id, U.P, lucas.id])));
ok("buteur : prono avec buteur de l'équipe", !(await err("insert into predictions (match_id, user_id, score_for, score_against, scorer_id) values ($1, $2, 2, 0, $3)", [mSc.id, U.P, senior.id])));
await as("anon");
ok("buteur : candidats fermés aux visiteurs", !!(await err("select * from scorer_candidates($1)", [mSc.id])) || (await q("select * from scorer_candidates($1)", [mSc.id])).length === 0);
await as("super");
await q("update matches set kickoff = now() - interval '3 hours' where id = $1", [mSc.id]);
await q("insert into match_events (match_id, kind, side, minute, player_id) values ($1, 'goal', 'club', 12, $2), ($1, 'goal', 'club', 40, $2)", [mSc.id, senior.id]);
await q("update matches set status = 'played', score_for = 2, score_against = 0, ended_at = now() where id = $1", [mSc.id]);
{
  await as("P");
  const before = (await q("select points from prediction_board($1) where is_me", [since]))[0]?.points ?? 0;
  ok("buteur : score exact + bonus du buteur au classement", before >= 5, String(before));
  await as("service");
  const res = await q("select points, bonus from prediction_results($1, $2) where user_id = $3", [mSc.id, since, U.P]);
  ok("buteur : résultats d'après-match avec le bonus à part", res[0]?.points === 3 && res[0]?.bonus === 2, JSON.stringify(res));
  useClub(null);
  const dig = await q("select * from engagement_digest($1, now() - interval '7 days', now() + interval '1 day') where user_id = $2", [since, U.P]);
  ok("récap : une ligne pour le parent, avec semaines, points et prono", dig.length === 1 && dig[0].weeks.length >= 1 && dig[0].xp_total > 0 && dig[0].prono_points >= 5, JSON.stringify(dig));
  const digS = await q("select goals from engagement_digest($1, now() - interval '7 days', now() + interval '1 day') where user_id = $2", [since, U.S]);
  ok("récap : les buts du joueur comptent pour lui", (digS[0]?.goals ?? 0) >= 2, JSON.stringify(digS));
  ok("récap : un parent n'est pas compté comme supporter", dig[0]?.supporter === false);
  useClub(clubA);
  await as("super");
  // Ménage : ces deux matchs ne doivent pas changer les tests qui suivent
  await q("delete from matches where id in ($1, $2)", [mSc.id, mScU.id]);
}

// Passes décisives
await as("super");
const [pd] = await q("insert into match_events (match_id, kind, side, minute, player_id, assist_player_id) values ($1, 'goal', 'club', 80, $2, $3) returning id", [mC.id, tom.id, senior.id]);
ok("passe : enregistrée avec le but", !!pd);
ok("passe : pas à soi-même", !!(await err("insert into match_events (match_id, kind, side, minute, player_id, assist_player_id) values ($1, 'goal', 'club', 81, $2, $2)", [mC.id, tom.id])));
ok("passe : pas sur un penalty", !!(await err("insert into match_events (match_id, kind, side, minute, player_id, assist_player_id) values ($1, 'penalty_goal', 'club', 82, $2, $3)", [mC.id, tom.id, senior.id])));
ok("passe : pas sur un but adverse", !!(await err("insert into match_events (match_id, kind, side, minute, assist_player_id) values ($1, 'goal', 'opp', 83, $2)", [mC.id, senior.id])));
await as("anon");
const tlPd = await q("select player_name, assist_name from match_timeline($1) where id = $2", [mC.id, pd.id]);
ok("passe : fil du match avec le passeur en nom abrégé", tlPd[0]?.assist_name === "Karim B." && tlPd[0]?.player_name === "Tom L.", JSON.stringify(tlPd));
const cardPd = (await q("select player_card($1, $2) as c", [senior.id, since]))[0].c;
ok("passe : comptée sur la carte du passeur", cardPd?.matches?.[0]?.assists === 1, JSON.stringify(cardPd?.matches?.[0]));
ok("gardiens : place dans la composition sur la carte (9 = attaquant, pas gardien)", cardPd?.matches?.[0]?.slot === 9);

// Classements de l'équipe (saison)
const lead = await q("select * from team_leaders($1, $2) order by goals desc", [s1.id, since]);
const kLead = lead.find((r) => r.player_name === "Karim B.");
const tLead = lead.find((r) => r.player_name === "Tom L.");
ok("classements : buts et passes par joueur", kLead?.goals == 1 && kLead?.assists == 1 && tLead?.goals == 2 && tLead?.assists == 0, JSON.stringify(lead));
ok("classements : lien vers la carte d'un majeur à carte publique", kLead?.player_id === senior.id);
ok("classements : rien avant la date de début", (await q("select * from team_leaders($1, now() + interval '1 day')", [s1.id])).length === 0);
await as("super");
const [mU] = await q("insert into matches (team_id, opponent, kickoff, status, score_for, score_against, ended_at) values ($1, 'FC Mini', now() - interval '2 days', 'played', 0, 0, now() - interval '2 days') returning id", [u11.id]);
await q("insert into match_events (match_id, kind, side, minute, player_id) values ($1, 'goal', 'club', 5, $2)", [mU.id, lucas.id]);
await as("anon");
const lU = await q("select * from team_leaders($1, $2)", [u11.id, since]);
const lucasLead = lU.find((r) => r.player_name === "Lucas M.");
ok("classements : mineur en nom abrégé, sans identifiant", lucasLead?.goals >= 1 && lucasLead.player_id === null && lU.every((r) => r.player_id === null && !("birth_date" in r)), JSON.stringify(lU));

// Assiduité sur la carte : joueur majeur et encadrement seulement
await as("super");
const [trA1] = await q("insert into trainings (team_id, starts_at, ends_at) values ($1, now() - interval '5 days', now() - interval '5 days' + interval '90 minutes') returning id", [s1.id]);
const [trA2] = await q("insert into trainings (team_id, starts_at, ends_at) values ($1, now() - interval '3 days', now() - interval '3 days' + interval '90 minutes') returning id", [s1.id]);
const [trA3] = await q("insert into trainings (team_id, starts_at, ends_at) values ($1, now() - interval '1 day', now() - interval '1 day' + interval '90 minutes') returning id", [s1.id]);
await q("insert into training_attendance (training_id, player_id, attended) values ($1, $3, true), ($2, $4, true), ($2, $3, false)", [trA1.id, trA2.id, senior.id, tom.id]);
await as("S");
const attS = await q("select * from player_attendance($1, $2)", [senior.id, since]);
ok("assiduité : le joueur voit la sienne (séances pointées seulement)", attS.length === 1 && attS[0].sessions === 2 && attS[0].attended === 1, JSON.stringify(attS));
await as("A");
ok("assiduité : un dirigeant la voit", (await q("select * from player_attendance($1, $2)", [senior.id, since])).length === 1);
await as("C");
ok("assiduité : un éducateur d'une autre équipe ne la voit pas", (await q("select * from player_attendance($1, $2)", [senior.id, since])).length === 0);
await as("P");
ok("assiduité : un autre parent ne la voit pas", (await q("select * from player_attendance($1, $2)", [senior.id, since])).length === 0);
await as("anon");
ok("assiduité : jamais pour un visiteur", !!(await err("select * from player_attendance($1, $2)", [senior.id, since])));
await as("super");
await q("delete from match_events where id = $1", [pd.id]);
await q("delete from trainings where id in ($1, $2, $3)", [trA1.id, trA2.id, trA3.id]);
await q("delete from matches where id = $1", [mU.id]);

// ================= Pronostics =================
useClub(clubA);
await as("super");
// Équipe neutre : aucun des comptes de test n'y joue ni ne l'encadre
const [vet] = await q("insert into teams (name, short_name) values ('Vétérans', 'VET') returning id");
const [mP] = await q("insert into matches (team_id, opponent, kickoff) values ($1, 'FC Prono', now() + interval '2 days') returning id", [vet.id]);
const [mStarted] = await q("insert into matches (team_id, opponent, kickoff) values ($1, 'FC Commencé', now() - interval '10 minutes') returning id", [vet.id]);
const [mPostponed] = await q("insert into matches (team_id, opponent, kickoff, status) values ($1, 'FC Reporté', now() + interval '2 days', 'postponed') returning id", [vet.id]);
const [mOwnU11] = await q("insert into matches (team_id, opponent, kickoff) values ($1, 'FC Mes U11', now() + interval '2 days') returning id", [u11.id]);
const [mOwnS1] = await q("insert into matches (team_id, opponent, kickoff) values ($1, 'FC Mes Seniors', now() + interval '2 days') returning id", [s1.id]);
const prono = (who, match, f, a) => err("insert into predictions (match_id, user_id, score_for, score_against) values ($1, $2, $3, $4)", [match, U[who], f, a]);
await as("anon");
ok("pronostics : un visiteur ne pronostique pas", !!(await prono("S", mP.id, 2, 1)));
await as("X");
ok("pronostics : compte non validé refusé", !!(await prono("X", mP.id, 2, 1)));
await as("S");
ok("pronostics : un supporter validé pronostique", !(await prono("S", mP.id, 1, 0)));
ok("pronostics : un seul par match et par compte", !!(await prono("S", mP.id, 3, 0)));
ok("pronostics : modifiable avant le coup d'envoi", (await q("update predictions set score_for = 2, score_against = 1 where match_id = $1 and user_id = $2 returning *", [mP.id, U.S])).length === 1);
ok("pronostics : pas au nom d'un autre", !!(await prono("P", mP.id, 1, 1)));
ok("pronostics : score invraisemblable refusé", !!(await prono("S", mStarted.id, 31, 0)) && (await q("update predictions set score_against = -1 where match_id = $1 and user_id = $2 returning *", [mP.id, U.S]).catch(() => [])).length === 0);
ok("pronostics : fermés une fois le match commencé", !!(await prono("S", mStarted.id, 1, 0)));
ok("pronostics : fermés sur un match reporté", !!(await prono("S", mPostponed.id, 1, 0)));
ok("pronostics : pas sur un plateau (sans score)", !!(await prono("S", pl.id, 1, 0)));
ok("pronostics : un joueur ne pronostique pas les matchs de son équipe", !!(await prono("S", mOwnS1.id, 3, 0)));
ok("pronostics : un joueur pronostique les autres équipes du club", !(await prono("S", mOwnU11.id, 3, 0)));
ok("pronostics : équipes fermées listées pour le joueur", JSON.stringify(await q("select * from prediction_barred_teams()")) === JSON.stringify([{ prediction_barred_teams: s1.id }]));
await as("C");
ok("pronostics : un éducateur ne pronostique pas les matchs de son équipe", !!(await prono("C", mOwnU11.id, 5, 0)));
ok("pronostics : un éducateur pronostique les autres équipes", !(await prono("C", mOwnS1.id, 1, 1)));
ok("pronostics : match de son équipe signalé fermé pour lui", (await q("select prediction_allowed($1) as own, prediction_allowed($2) as other", [mOwnU11.id, mOwnS1.id]))[0].own === false);
await as("A");
ok("pronostics : un dirigeant hors encadrement reste libre", !(await prono("A", mOwnU11.id, 2, 0)));
await as("super");
await q("insert into team_staff values ($1, $2)", [s1.id, U.C]);
await as("C");
ok("pronostics : plus modifiable une fois entré dans l'encadrement de l'équipe", (await q("update predictions set score_for = 9 where match_id = $1 and user_id = $2 returning *", [mOwnS1.id, U.C])).length === 0);
await as("super");
await q("delete from team_staff where team_id = $1 and user_id = $2", [s1.id, U.C]);
await as("anon");
ok("pronostics : équipes fermées illisibles pour un visiteur", !!(await err("select * from prediction_barred_teams()")));
await as("P");
ok("pronostics : un parent pronostique aussi, même l'équipe de son enfant", !(await prono("P", mP.id, 1, 1)) && !(await prono("P", mOwnU11.id, 2, 2)));
await q("delete from predictions where match_id = $1 and user_id = $2", [mOwnU11.id, U.P]);
ok("pronostics : on ne lit que les siens", (await q("select * from predictions")).length === 1);
ok("pronostics : on ne modifie pas celui d'un autre", (await q("update predictions set score_for = 9 where user_id = $1 returning *", [U.S])).length === 0);
await as("C");
await prono("C", mP.id, 0, 2);
await as("anon");
ok("pronostics : aucune ligne lisible par un visiteur", (await q("select * from predictions")).length === 0);
const pst = (await q("select total::int, wins::int, draws::int, losses::int from prediction_stats($1)", [mP.id]))[0];
ok("pronostics : tendance publique en totaux, sans identité", JSON.stringify(pst) === '{"total":3,"wins":1,"draws":1,"losses":1}', JSON.stringify(pst));
ok("pronostics : classement fermé aux visiteurs", !!(await err("select * from prediction_board($1)", [since])));
ok("pronostics : classement allégé fermé aux visiteurs", !!(await err("select * from prediction_board($1, 10)", [since])));
ok("pronostics : relance fermée aux visiteurs", !!(await err("select * from prediction_reminders(now(), now() + interval '3 days', now() - interval '1 day')")));
await as("S");
ok("pronostics : relance fermée aux membres", !!(await err("select * from prediction_reminders(now(), now() + interval '3 days', now() - interval '1 day')")));
{
  await as("service");
  const win = ["now() + interval '47 hours'", "now() + interval '49 hours'"];
  const rem = await q(`select club_id, user_id, matches from prediction_reminders(${win[0]}, ${win[1]}, now() - interval '1 day')`);
  const of = (who) => rem.find((r) => r.user_id === U[who]);
  ok("relance pronos : rien pour qui a tout pronostiqué (ses équipes exclues)", !of("S") && !of("C"), JSON.stringify(rem));
  ok("relance pronos : une ligne par compte, avec le nombre de matchs à faire", of("A")?.matches === 2 && of("P")?.matches === 2, JSON.stringify(rem));
  ok("relance pronos : seulement les comptes qui jouent", !of("X") && rem.every((r) => r.club_id === clubA), JSON.stringify(rem));
  ok("relance pronos : personne si personne n'a joué récemment", (await q(`select 1 from prediction_reminders(${win[0]}, ${win[1]}, now() + interval '1 day')`)).length === 0);
  await as("anon");
}
ok("pronostics : barème (3 exact, 1 bon résultat, 0 sinon)", JSON.stringify((await q("select prediction_points(2,1,2,1) a, prediction_points(1,0,3,1) b, prediction_points(2,2,0,0) c, prediction_points(1,0,0,1) d, prediction_points(1,1,2,1) e"))[0]) === '{"a":3,"b":1,"c":1,"d":0,"e":0}');
await as("S");
ok("pronostics : classement vide tant que rien n'est joué", (await q("select * from prediction_board($1)", [since])).length === 0);
await as("super");
await q("update matches set status = 'played', score_for = 2, score_against = 1, kickoff = now() - interval '2 hours', ended_at = now() where id = $1", [mP.id]);
await as("S");
ok("pronostics : figés après le match", (await q("update predictions set score_for = 5 where match_id = $1 and user_id = $2 returning *", [mP.id, U.S])).length === 0 && (await q("delete from predictions where match_id = $1 and user_id = $2 returning *", [mP.id, U.S])).length === 0);
const lb = await q("select display_name, points::int, exact::int, played::int, is_me from prediction_board($1)", [since]);
ok("pronostics : classement en noms abrégés, score exact en tête", lb.length === 3 && lb[0].display_name === "Sprenom S." && lb[0].points === 3 && lb[0].exact === 1 && lb[0].is_me === true && lb.slice(1).every((r) => r.points === 0 && !r.is_me), JSON.stringify(lb));
ok("pronostics : classement sans identifiant de compte", lb.every((r) => !("user_id" in r)));
const board = await q("select * from prediction_board($1, 10)", [since]);
ok("pronostics : classement allégé, rang et nombre de classés calculés par la base", board.length === 3 && board[0].is_me && board[0].rank === 1 && board[0].points === 3 && board.every((r) => r.players === 3) && board.slice(1).every((r) => r.rank === 2), JSON.stringify(board));
ok("pronostics : classement allégé sans identifiant de compte", board.every((r) => !("user_id" in r)));
await as("C");
const top1 = await q("select * from prediction_board($1, 1)", [since]);
ok("pronostics : classement allégé limité aux premiers, plus ma ligne", top1.length === 2 && !top1[0].is_me && top1[1].is_me && top1[1].rank === 2, JSON.stringify(top1));
// Mini-ligues (0043)
await as("X");
ok("ligues : un compte non validé ne crée pas de ligue", !!(await err("select create_prediction_league('Pirates')")));
await as("S");
const [{ create_prediction_league: lg }] = await q("select create_prediction_league('  Les potes  ')");
const [myLg] = await q("select * from my_prediction_leagues()");
ok("ligues : ligue créée avec un code à 6 caractères, créateur inscrit", myLg?.id === lg && myLg.name === "Les potes" && /^[A-Z0-9]{6}$/.test(myLg.code) && myLg.is_owner && myLg.members === 1, JSON.stringify(myLg));
ok("ligues : nom obligatoire", !!(await err("select create_prediction_league(' ')")));
await as("C");
ok("ligues : invisible tant qu'on n'y est pas", (await q("select * from prediction_leagues")).length === 0 && (await q("select * from prediction_board($1, 10, $2)", [since, lg])).length === 0);
ok("ligues : code inconnu refusé", /Aucune ligue/.test(await err("select join_prediction_league('ZZZZZZ')") ?? ""));
ok("ligues : on rejoint par le code (minuscules acceptées)", !(await err("select join_prediction_league($1)", [" " + myLg.code.toLowerCase() + " "])) && (await q("select * from prediction_leagues")).length === 1);
ok("ligues : rejoindre deux fois ne double pas", !(await err("select join_prediction_league($1)", [myLg.code])) && (await q("select members from my_prediction_leagues()"))[0].members === 2);
ok("ligues : on ne voit que sa propre adhésion", (await q("select * from prediction_league_members")).length === 1);
const lgBoard = await q("select * from prediction_board($1, 10, $2)", [since, lg]);
ok("ligues : classement limité aux membres de la ligue", lgBoard.length === 2 && lgBoard.every((r) => r.players === 2) && lgBoard[0].display_name === "Sprenom S." && lgBoard[1].is_me, JSON.stringify(lgBoard));
ok("ligues : un membre ne renomme pas la ligue d'un autre", (await q("update prediction_leagues set name = 'Pirates' where id = $1 returning *", [lg])).length === 0);
await as("P");
ok("ligues : classement d'une ligue fermé aux non-membres", (await q("select * from prediction_board($1, 10, $2)", [since, lg])).length === 0);
await as("S");
ok("ligues : le créateur ne quitte pas sa ligue", (await q("delete from prediction_league_members where league_id = $1 and user_id = $2 returning *", [lg, U.S])).length === 0);
ok("ligues : le créateur renomme sa ligue", (await q("update prediction_leagues set name = 'Les champions' where id = $1 returning *", [lg])).length === 1);
await as("C");
ok("ligues : un membre quitte la ligue", (await q("delete from prediction_league_members where league_id = $1 and user_id = $2 returning *", [lg, U.C])).length === 1 && (await q("select * from my_prediction_leagues()")).length === 0);
await as("S");
ok("ligues : le créateur supprime sa ligue", (await q("delete from prediction_leagues where id = $1 returning *", [lg])).length === 1);
// Résultats d'après-match (0043)
ok("après-match : résultats fermés aux membres", !!(await err("select * from prediction_results($1, $2)", [mP.id, since])));
await as("service");
const postRes = await q("select * from prediction_results($1, $2)", [mP.id, since]);
const resOf = (who) => postRes.find((r) => r.user_id === U[who]);
ok("après-match : points et rang de chaque pronostiqueur", postRes.length === 3 && resOf("S")?.points === 3 && resOf("S").rank === 1 && resOf("C")?.points === 0 && resOf("P")?.points === 0 && postRes.every((r) => r.players === 3), JSON.stringify(postRes));
ok("après-match : rien pour un match pas encore joué", (await q("select * from prediction_results($1, $2)", [mOwnS1.id, since])).length === 0);
await as("S");
await as("S");
ok("pronostics : rien avant le début de la saison demandée", (await q("select * from prediction_board(now() + interval '1 day')")).length === 0);
await as("X");
ok("pronostics : classement vide pour un compte non validé", (await q("select * from prediction_board($1)", [since])).length === 0);
ok("pronostics : classement allégé vide pour un compte non validé", (await q("select * from prediction_board($1, 10)", [since])).length === 0);
await as("super");
await q("delete from matches where id in ($1, $2, $3, $4, $5)", [mP.id, mStarted.id, mPostponed.id, mOwnU11.id, mOwnS1.id]);
await q("delete from teams where id = $1", [vet.id]);
ok("pronostics : effacés avec le match", (await q("select 1 from predictions")).length === 0);

// ================= Agenda familial (0036) =================
useClub(clubA);
await as("C");
const agendaKick = new Date(Date.now() + 5 * 86400e3).toISOString();
const [mAg] = await q("insert into matches (team_id, opponent, kickoff) values ($1, 'FC Agenda', $2) returning id", [u11.id, agendaKick]);
const [cAg] = await q("insert into convocations (match_id, meet_at, meet_place, published) values ($1, $2, 'Stade', true) returning id", [mAg.id, agendaKick]);
await q("insert into convocation_players (convocation_id, player_id) values ($1, $2)", [cAg.id, lucas.id]);
await q("insert into trainings (team_id, starts_at, ends_at) values ($1, now() + interval '2 days', now() + interval '2 days 90 minutes')", [u11.id]);
await as("P");
ok("agenda : le parent crée son lien", !(await err("insert into calendar_feeds default values")));
ok("agenda : un seul lien par compte", !!(await err("insert into calendar_feeds default values")));
const [{ token: tokP }] = await q("select token from calendar_feeds");
ok("agenda : jeton de 32 caractères", /^[0-9a-f]{32}$/.test(tokP));
ok("agenda : on ne crée pas le lien d'un autre", !!(await err("insert into calendar_feeds (user_id) values ($1)", [U.Q])));
await as("Q");
ok("agenda : on ne lit pas le lien d'un autre", (await q("select * from calendar_feeds")).length === 0);
await as("anon");
const agP = (await q("select family_calendar($1) as c", [tokP]))[0].c;
const agM = agP?.matches.find((x) => x.id === mAg.id);
ok("agenda : lisible sans session avec le jeton", !!agM && agP.trainings.length >= 1);
ok("agenda : rendez-vous et prénom de son seul enfant", agM?.convoked === "Lucas" && !!agM?.meet_at && agM?.meet_place === "Stade", JSON.stringify(agM));
ok("agenda : aucune équipe étrangère", agP.matches.every((x) => x.team_short === "U11"));
ok("agenda : jeton inconnu, rien", (await q("select family_calendar('00000000000000000000000000000000') as c"))[0].c === null);
ok("agenda : aucune ligne de la table pour un visiteur", (await q("select * from calendar_feeds")).length === 0);
await as("super");
await q("update convocation_players set response = 'absent' where convocation_id = $1", [cAg.id]);
await as("anon");
const agAbs = (await q("select family_calendar($1) as c", [tokP]))[0].c.matches.find((x) => x.id === mAg.id);
ok("agenda : enfant absent, pas de rendez-vous", agAbs && agAbs.convoked === null && agAbs.meet_at === null);
useClub(clubB);
await as("anon");
ok("agenda : jeton refusé depuis un autre club", (await q("select family_calendar($1) as c", [tokP]))[0].c === null);
useClub(clubA);
await as("super");
await q("update club_members set status = 'rejected' where club_id = $1 and user_id = $2", [clubA, U.P]);
await as("anon");
ok("agenda : compte plus validé, lien coupé", (await q("select family_calendar($1) as c", [tokP]))[0].c === null);
await as("super");
await q("update club_members set status = 'active' where club_id = $1 and user_id = $2", [clubA, U.P]);
await as("P");
ok("agenda : renouveler le lien coupe l'ancien", !(await err("delete from calendar_feeds")) && !(await err("insert into calendar_feeds default values")));
await as("anon");
ok("agenda : ancien jeton refusé", (await q("select family_calendar($1) as c", [tokP]))[0].c === null);
await as("C");
await q("insert into calendar_feeds default values");
const [{ token: tokC }] = await q("select token from calendar_feeds");
await as("anon");
ok("agenda : l'éducateur a les équipes qu'il encadre", (await q("select family_calendar($1) as c", [tokC]))[0].c.matches.some((x) => x.id === mAg.id));
await as("super");
await q("delete from matches where id = $1", [mAg.id]);

// ================= Tours de rôle (0037) =================
useClub(clubA);
await as("C");
const [mDu] = await q("insert into matches (team_id, opponent, kickoff) values ($1, 'FC Maillots', now() + interval '4 days') returning id", [u11.id]);
ok("tours de rôle : l'éducateur crée une tâche confiée à un joueur", !(await err("insert into match_duties (match_id, label, player_id) values ($1, 'Maillots', $2)", [mDu.id, emma.id])));
ok("tours de rôle : joueur hors de l'effectif refusé", !!(await err("insert into match_duties (match_id, label, player_id) values ($1, 'Goûter', $2)", [mDu.id, senior.id])));
const [duG] = await q("insert into match_duties (match_id, label) values ($1, 'Goûter') returning id", [mDu.id]);
ok("tours de rôle : une seule tâche du même nom par match", !!(await err("insert into match_duties (match_id, label) values ($1, 'Goûter')", [mDu.id])));
await as("S");
ok("tours de rôle : un joueur hors de l'équipe ne voit rien", (await q("select * from match_duties")).length === 0);
ok("tours de rôle : un autre compte ne prend pas la tâche", !!(await err("select take_duty($1, $2)", [duG.id, senior.id])));
await as("anon");
ok("tours de rôle : rien pour un visiteur", (await q("select * from match_duties")).length === 0);
await as("P");
ok("tours de rôle : le parent voit les tâches de l'équipe", (await q("select * from match_duties where match_id = $1", [mDu.id])).length === 2);
ok("tours de rôle : le parent n'écrit pas directement", (await q("update match_duties set player_id = $1 where id = $2 returning *", [lucas.id, duG.id])).length === 0 && !!(await err("insert into match_duties (match_id, label) values ($1, 'X')", [mDu.id])));
ok("tours de rôle : pas pour l'enfant d'un autre", !!(await err("select take_duty($1, $2)", [duG.id, emma.id])));
ok("tours de rôle : le parent prend une tâche libre pour son enfant", !(await err("select take_duty($1, $2)", [duG.id, lucas.id])));
ok("tours de rôle : tâche déjà prise", !!(await err("select take_duty($1, $2)", [duG.id, lucas.id])));
const [duM] = await q("select id from match_duties where match_id = $1 and label = 'Maillots'", [mDu.id]);
ok("tours de rôle : on ne rend pas la tâche d'une autre famille", !!(await err("select release_duty($1)", [duM.id])));
ok("tours de rôle : le parent rend sa tâche", !(await err("select release_duty($1)", [duG.id])) && (await q("select player_id from match_duties where id = $1", [duG.id]))[0].player_id === null);
await as("super");
await q("update matches set kickoff = now() - interval '1 hour' where id = $1", [mDu.id]);
await as("P");
ok("tours de rôle : fermé après le coup d'envoi", !!(await err("select take_duty($1, $2)", [duG.id, lucas.id])));
await as("super");
await q("update match_duties set reminded_at = now() where id = $1", [duM.id]);
await q("update match_duties set player_id = $1 where id = $2", [lucas.id, duM.id]);
ok("tours de rôle : changer de famille relance le rappel", (await q("select reminded_at from match_duties where id = $1", [duM.id]))[0].reminded_at === null);
await q("delete from matches where id = $1", [mDu.id]);
ok("tours de rôle : effacées avec le match", (await q("select 1 from match_duties")).length === 0);

// ================= Échanges avec l'encadrement (0038) =================
useClub(clubA);
await as("P");
const [{ open_staff_thread: thP }] = await q("select open_staff_thread($1, $2, 'Retard samedi', 'Lucas arrivera 10 min en retard.')", [u11.id, lucas.id]);
ok("échanges : le parent écrit à l'encadrement pour son enfant", !!thP);
ok("échanges : pas pour l'enfant d'un autre", !!(await err("select open_staff_thread($1, $2, 'x', 'y')", [u11.id, emma.id])));
ok("échanges : enfant hors de l'équipe refusé", !!(await err("select open_staff_thread($1, $2, 'x', 'y')", [s1.id, lucas.id])));
ok("échanges : pas d'écriture directe", !!(await err("insert into staff_thread_messages (thread_id, author_id, body) values ($1, $2, 'x')", [thP, U.P])));
ok("échanges : rien de modifiable", (await q("update staff_thread_messages set body = 'modifié' returning *")).length === 0 && (await q("delete from staff_thread_messages returning *")).length === 0);
ok("échanges : message vide refusé", !!(await err("select post_staff_message($1, '   ')", [thP])));
await as("C");
ok("échanges : l'éducateur de l'équipe lit l'échange", (await q("select * from staff_thread_messages where thread_id = $1", [thP])).length === 1);
ok("échanges : l'éducateur répond", !(await err("select post_staff_message($1, 'Merci, bien noté.')", [thP])));
await as("Q");
ok("échanges : un autre parent de l'équipe ne voit rien", (await q("select * from staff_threads")).length === 0 && (await q("select * from staff_thread_messages")).length === 0);
ok("échanges : un autre parent ne répond pas", !!(await err("select post_staff_message($1, 'x')", [thP])));
await as("A");
ok("échanges : un dirigeant qui n'encadre pas l'équipe ne lit pas", (await q("select * from staff_threads")).length === 0);
await as("anon");
ok("échanges : rien pour un visiteur", (await q("select * from staff_threads")).length === 0 && !!(await err("select post_staff_message($1, 'x')", [thP])));
await as("S");
ok("échanges : équipe sans éducateur, refus expliqué", /éducateur/.test((await err("select open_staff_thread($1, $2, 'Absence', 'Pas là dimanche')", [s1.id, senior.id])) ?? ""));
await as("super");
await q("insert into team_staff values ($1, $2)", [s1.id, U.C]);
await as("S");
ok("échanges : le joueur majeur écrit pour lui-même", !(await err("select open_staff_thread($1, $2, 'Absence', 'Pas là dimanche')", [s1.id, senior.id])));
await as("super");
await q("delete from team_staff where team_id = $1 and user_id = $2", [s1.id, U.C]);
await as("super");
await q("update players set user_id = $1 where id = $2", [U.M, emma.id]);
await as("M");
ok("échanges : un mineur n'ouvre pas d'échange, même avec son compte", !!(await err("select open_staff_thread($1, $2, 'x', 'y')", [u11.id, emma.id])));
await as("C");
const [{ open_staff_thread: thE }] = await q("select open_staff_thread($1, $2, 'Bravo', 'Beau match d''Emma.')", [u11.id, emma.id]);
await as("M");
ok("échanges : le mineur ne lit pas l'échange de ses parents", (await q("select * from staff_threads where id = $1", [thE])).length === 0);
await as("service");
const audE = (await q("select user_id from staff_thread_audience($1)", [thE])).map((r) => r.user_id);
ok("échanges : notifiés = éducateur et parents, jamais le mineur", audE.includes(U.C) && audE.includes(U.Q) && !audE.includes(U.M), JSON.stringify(audE));
await as("super");
await q("update players set user_id = null where id = $1", [emma.id]);
await as("Q");
ok("échanges : le parent lit l'échange ouvert par l'éducateur", (await q("select * from staff_thread_messages where thread_id = $1", [thE])).length === 1);
ok("échanges : lu enregistré pour soi seulement", !(await err("select mark_staff_thread_read($1)", [thE])) && (await q("select user_id from staff_thread_reads")).every((r) => r.user_id === U.Q));
await as("super");
await q("delete from team_staff where team_id = $1 and user_id = $2", [u11.id, U.C]);
await as("C");
ok("échanges : un éducateur qui quitte l'équipe n'y a plus accès", (await q("select * from staff_threads")).length === 0);
await as("super");
await q("insert into team_staff values ($1, $2)", [u11.id, U.C]);
await q("delete from staff_threads");

// ================= Dossier d'inscription vu par la famille (0039) =================
useClub(clubA);
await as("super");
await q("delete from player_licences where player_id in ($1, $2) and season = '2026-2027'", [lucas.id, emma.id]);
await as("P");
const famL = await q("select * from family_licence($1, '2026-2027')", [lucas.id]);
ok("dossier famille : le parent lit le dossier de son enfant, même vide", famL.length === 1 && famL[0].licence_ok === false && famL[0].health === "missing");
ok("dossier famille : pas celui d'un autre enfant", (await q("select * from family_licence($1, '2026-2027')", [emma.id])).length === 0);
ok("dossier famille : toujours pas de lecture directe des dossiers", (await q("select * from player_licences")).length === 0);
ok("dossier famille : le parent signale la licence faite", !(await err("select claim_licence_item($1, '2026-2027', 'licence')", [lucas.id])));
ok("dossier famille : signaler deux fois ne double pas", !(await err("select claim_licence_item($1, '2026-2027', 'licence')", [lucas.id])) && (await q("select * from licence_claims")).length === 1);
ok("dossier famille : pas pour l'enfant d'un autre", !!(await err("select claim_licence_item($1, '2026-2027', 'sante')", [emma.id])));
ok("dossier famille : pas pour une autre saison", !!(await err("select claim_licence_item($1, '2025-2026', 'sante')", [lucas.id])));
ok("dossier famille : pièce inconnue refusée", !!(await err("select claim_licence_item($1, '2026-2027', 'photo')", [lucas.id])));
ok("dossier famille : la famille ne coche rien elle-même", !!(await err("insert into licence_claims (player_id, season, item) values ($1, '2026-2027', 'sante')", [lucas.id])) && (await q("delete from licence_claims returning *")).length === 0);
await as("Q");
ok("dossier famille : un autre parent ne voit pas le signalement", (await q("select * from licence_claims")).length === 0);
await as("anon");
ok("dossier famille : rien pour un visiteur", (await q("select * from licence_claims")).length === 0 && !!(await err("select * from family_licence($1, '2026-2027')", [lucas.id])));
await as("C");
ok("dossier famille : l'éducateur voit le signalement", (await q("select item from licence_claims where player_id = $1", [lucas.id])).length === 1);
await q("insert into player_licences (player_id, season, licence_ok) values ($1, '2026-2027', true) on conflict (player_id, season) do update set licence_ok = true", [lucas.id]);
await as("P");
ok("dossier famille : pièce cochée, plus de signalement possible", /déjà/.test((await err("select claim_licence_item($1, '2026-2027', 'licence')", [lucas.id])) ?? ""));
ok("dossier famille : le parent voit la licence validée", (await q("select licence_ok from family_licence($1, '2026-2027')", [lucas.id]))[0].licence_ok === true);
await as("C");
ok("dossier famille : l'éducateur efface le signalement traité", (await q("delete from licence_claims where player_id = $1 returning *", [lucas.id])).length === 1);
await as("P");
ok("dossier famille : un parent ne règle pas le lien de paiement", !!(await err("select admin_set_fee_payment_url('https://exemple.org/payer')")));
await as("A");
ok("dossier famille : lien de paiement en https seulement", !!(await err("select admin_set_fee_payment_url('http://exemple.org')")));
ok("dossier famille : le dirigeant règle le lien de paiement", !(await err("select admin_set_fee_payment_url('https://www.helloasso.com/associations/club/adhesions/2026')")) && (await q("select fee_payment_url from clubs where id = $1", [clubA]))[0].fee_payment_url.startsWith("https://"));
ok("dossier famille : lien effacé si vide", !(await err("select admin_set_fee_payment_url('')")) && (await q("select fee_payment_url from clubs where id = $1", [clubA]))[0].fee_payment_url === null);
await as("super");
await q("delete from player_licences where player_id = $1 and season = '2026-2027'", [lucas.id]);

// ================= Empreinte du direct en une requête (0040) =================
useClub(clubA);
const lv = async (who, ids) => { await as(who); return (await q("select live_version($1::uuid[]) v", [ids]))[0].v; };
const [lvm] = await (async () => { await as("C"); return q("insert into matches (team_id, opponent, kickoff, status) values ($1, 'FC Empreinte', now(), 'live') returning id", [u11.id]); })();
const lvAnon = await lv("anon", []);
ok("empreinte : un visiteur la lit (match en direct)", typeof lvAnon === "string" && lvAnon !== "aucun");
ok("empreinte : identique pour un visiteur, un parent et un joueur", (await lv("P", [])) === lvAnon && (await lv("S", [])) === lvAnon);
await as("C");
await q("insert into match_events (match_id, kind, side, minute) values ($1, 'goal', 'opp', 5)", [lvm.id]);
const lvGoal = await lv("anon", []);
ok("empreinte : change après un but", lvGoal !== lvAnon);
await as("C");
await q("update match_events set minute = 6 where match_id = $1", [lvm.id]);
ok("empreinte : change après la correction d'un événement", (await lv("anon", [])) !== lvGoal);
ok("empreinte : match demandé pris en compte même hors direct", (await lv("anon", [mC.id])) !== (await lv("anon", [])));
ok("empreinte : les changements comptent pour l'encadrement seulement", (await lv("A", [mC.id])) !== (await lv("anon", [mC.id])) && (await lv("P", [mC.id])) === (await lv("anon", [mC.id])));
useClub(clubB);
const lvB = await lv("anon", [lvm.id]);
useClub(clubA);
await as("C");
await q("insert into match_events (match_id, kind, side, minute) values ($1, 'goal', 'opp', 9)", [lvm.id]);
useClub(clubB);
ok("empreinte : un autre club ne voit pas les matchs de A", (await lv("anon", [lvm.id])) === lvB);
useClub(clubA);
await as("super");
await q("delete from matches where id = $1", [lvm.id]);
ok("empreinte : « aucun » sans direct ni match demandé", (await lv("anon", [])) === "aucun" || (await (async () => { await as("super"); return q("select 1 from matches where status = 'live' and club_id = $1", [clubA]); })()).length > 0);

// Suppression de compte : cascade
await as("super");
await q("delete from auth.users where id = $1", [U.Q]);
ok("suppression de compte : profil et rattachements effacés", (await q("select * from profiles where id = $1", [U.Q])).length === 0 && (await q("select * from guardians where user_id = $1", [U.Q])).length === 0);

// ---------------------------------------------------------------------------
// Étanchéité entre clubs
// ---------------------------------------------------------------------------
await as("super");
Object.assign(U, { AB: "ab000000-0000-0000-0000-000000000001", CB: "cb000000-0000-0000-0000-000000000001", PB: "bb000000-0000-0000-0000-000000000001" });
for (const k of ["AB", "CB", "PB"]) await q("insert into auth.users values ($1, $2)", [U[k], JSON.stringify({ first_name: k + "prenom", last_name: k + "nom", club_id: clubB })]);
await q("update club_members set status = 'active' where club_id = $1", [clubB]);
await q("update club_members set is_admin = true where user_id = $1", [U.AB]);

useClub(clubB);
await as("AB");
const kickoffB = new Date(Date.now() + 2 * 86400e3).toISOString();
const [tB] = await q("insert into teams (name, short_name, fff_code) values ('U13 B', 'U13', 'CODE-COMMUN') returning id");
await q("insert into team_staff values ($1, $2)", [tB.id, U.CB]);
const [pB] = await q("insert into players (first_name, last_name, birth_date) values ('Zoe', 'Bclub', '2014-02-02') returning id");
const [aB] = await q("insert into players (first_name, last_name, birth_date, card_public) values ('Adulte', 'Bclub', '1990-02-02', true) returning id");
await q("insert into team_players values ($1, $2), ($1, $3)", [tB.id, pB.id, aB.id]);
await q("insert into guardians values ($1, $2)", [pB.id, U.PB]);
const [mB] = await q("insert into matches (team_id, opponent, kickoff, is_home, fff_id) values ($1, 'Rival', $2, true, 'FFF-COMMUN') returning id", [tB.id, kickoffB]);
const [cB] = await q("insert into convocations (match_id, meet_at, published) values ($1, $2, true) returning id", [mB.id, kickoffB]);
await q("insert into convocation_players (convocation_id, player_id) values ($1, $2)", [cB.id, pB.id]);
await q("insert into match_events (match_id, kind, side, minute, player_id) values ($1, 'goal', 'club', 10, $2)", [mB.id, aB.id]);
const [mBp] = await q("insert into matches (team_id, opponent, kickoff, status, score_for, score_against, ended_at) values ($1, 'Rival joué', now() - interval '3 days', 'played', 0, 0, now() - interval '3 days') returning id", [tB.id]);
await q("insert into match_events (match_id, kind, side, minute, player_id) values ($1, 'goal', 'club', 3, $2)", [mBp.id, aB.id]);
ok("classements : visibles dans le club de l'équipe", (await q("select * from team_leaders($1, $2)", [tB.id, "2000-01-01"])).length === 1);
ok("pronostics : un membre de B pronostique sur un match de B", !(await err("insert into predictions (match_id, user_id, score_for, score_against) values ($1, $2, 3, 0)", [mB.id, U.AB])));
const [ntB] = await q("insert into player_notes (player_id, author_id, body) values ($1, $2, 'Mot du club B') returning id", [aB.id, U.AB]);
const [goalB] = await q("insert into player_goals (player_id, title, author_id) values ($1, 'Objectif B', $2) returning id", [aB.id, U.AB]);
await q("insert into goal_checkins (goal_id, rating, author_id) values ($1, 2, $2)", [goalB.id, U.AB]);
await q("insert into player_skills (player_id, skill, author_id) values ($1, 'passe', $2)", [aB.id, U.AB]);
await q("insert into player_positions (player_id, positions) values ($1, $2)", [aB.id, ["Défenseur"]]);
const [msgB] = await q("insert into messages (team_id, audience, title, author_id) values (null, 'all', 'Annonce B', $1) returning id", [U.AB]);
const [pollB] = await q("insert into polls (team_id, audience, question, created_by) values (null, 'all', 'Question B', $1) returning id", [U.AB]);
const [optB] = await q("insert into poll_options (poll_id, label, position) values ($1, 'Oui', 1) returning id", [pollB.id]);
const [newsB] = await q("insert into news (title, body, author_id) values ('Actu B', 'x', $1) returning id", [U.AB]);
const [partB] = await q("insert into partners (name, tier, sponsor_of_week) values ('Sponsor B', (select enum_first(null::partner_tier)), true) returning id");
const [evB] = await q("insert into club_events (title, description, starts_at, registration_open) values ('Loto B', 'x', $1, true) returning id", [kickoffB]);
const [slotB] = await q("insert into volunteer_slots (title, starts_at, needed) values ('Buvette B', $1, 2) returning id", [kickoffB]);

await as("super");
const tenantTables = (await q("select c.table_name from information_schema.columns c join pg_tables t on t.tablename = c.table_name and t.schemaname = 'public' where c.table_schema = 'public' and c.column_name = 'club_id' and c.table_name <> 'club_members'")).map((r) => r.table_name);
const allTables = (await q("select tablename from pg_tables where schemaname = 'public'")).map((r) => r.tablename);
const missing = allTables.filter((t) => !["clubs", "club_members", "profiles"].includes(t) && !tenantTables.includes(t));
ok("garde-fou : toute table porte club_id (sauf clubs, club_members, profiles)", missing.length === 0, missing.join(", "));
const scoped = (await q("select tablename from pg_policies where schemaname = 'public' and policyname = 'club_scope' and permissive = 'RESTRICTIVE'")).map((r) => r.tablename);
const noScope = tenantTables.filter((t) => !scoped.includes(t));
ok("garde-fou : toute table a sa règle restrictive de club", noScope.length === 0, noScope.join(", "));
const noRls = (await q("select relname from pg_class where relkind = 'r' and relnamespace = 'public'::regnamespace and not relrowsecurity")).map((r) => r.relname);
ok("garde-fou : RLS active partout", noRls.length === 0, noRls.join(", "));
const looseFk = await q(`select conrelid::regclass::text t, conname from pg_constraint c
  where contype = 'f' and connamespace = 'public'::regnamespace and array_length(conkey, 1) = 1
    and conrelid::regclass::text not in ('clubs', 'club_members', 'profiles')
    and confrelid::regclass::text not in ('clubs', 'club_members', 'profiles')`);
ok("garde-fou : clés étrangères entre tables de club toutes composites", looseFk.length === 0, looseFk.map((r) => r.conname).join(", "));

// Dirigeant de A, dans son club : rien de B
useClub(clubA);
await as("A");
let leaks = [];
// Table fermée par ses droits (helloasso_accounts) : le refus vaut « rien lu »
for (const t of tenantTables) if ((await q(`select 1 from ${t} where club_id = $1`, [clubB]).catch((e) => (/permission denied/.test(e.message) ? [] : Promise.reject(e)))).length) leaks.push(t);
ok("isolation : le dirigeant de A ne lit aucune ligne de B, table par table", leaks.length === 0, leaks.join(", "));
ok("isolation : ne voit pas les membres de B", (await q("select * from club_members where club_id = $1", [clubB])).length === 0);
ok("isolation : ne voit pas le profil d'un membre de B", (await q("select * from profiles where id = $1", [U.PB])).length === 0);
ok("isolation : is_staff faux sur une équipe de B", (await q("select is_staff($1) as v", [tB.id]))[0].v === false);
ok("isolation : is_staff_of_player faux sur un joueur de B", (await q("select is_staff_of_player($1) as v", [pB.id]))[0].v === false);
ok("isolation : effectif de B vide", (await q("select * from team_roster($1)", [tB.id])).length === 0);
ok("isolation : joueurs publics de B vides", (await q("select * from team_public_players($1)", [tB.id])).length === 0);
ok("isolation : chronologie de B vide", (await q("select * from match_timeline($1)", [mB.id])).length === 0);
ok("isolation : carte d'un joueur de B absente", (await q("select player_card($1, $2) as c", [aB.id, "2000-01-01"]))[0].c === null);
ok("isolation : mots des joueurs de B invisibles depuis A", (await q("select * from player_notes where id = $1", [ntB.id])).length === 0);
ok("isolation : bilan privé d'un joueur de B absent depuis A", (await q("select private_player_card($1, $2) as c", [aB.id, "2000-01-01"]))[0].c === null);
ok("isolation : pas de mot à un joueur de B depuis A",!!(await err("insert into player_notes (player_id, author_id, body) values ($1, $2, 'x')", [aB.id, U.A])));
ok("isolation : classements d'une équipe de B vides depuis A", (await q("select * from team_leaders($1, $2)", [tB.id, "2000-01-01"])).length === 0);
ok("isolation : pas de pronostic sur un match de B depuis A", !!(await err("insert into predictions (match_id, user_id, score_for, score_against) values ($1, $2, 1, 0)", [mB.id, U.A])));
ok("isolation : tendance d'un match de B vide depuis A", (await q("select total::int from prediction_stats($1)", [mB.id]))[0].total === 0);
ok("isolation : pronostic d'un match de B fermé depuis A", (await q("select prediction_open($1) as v", [mB.id]))[0].v === false);
ok("isolation : noms de B illisibles", (await q("select * from display_names($1::uuid[])", [[U.PB, U.AB]])).length === 0);
ok("isolation : encadrement de B illisible", (await q("select * from team_staff_names($1)", [tB.id])).length === 0);
ok("isolation : suivi de lecture d'un message de B vide", (await q("select * from message_read_status($1)", [msgB.id])).length === 0);
ok("isolation : résultats d'un sondage de B vides", (await q("select * from poll_results($1)", [pollB.id])).length === 0);
ok("isolation : membres assignables sans ceux de B", !(await q("select id from assignable_members()")).some((r) => [U.AB, U.CB, U.PB].includes(r.id)));

ok("écriture : pas de match sur une équipe de B", !!(await err("insert into matches (team_id, opponent, kickoff) values ($1, 'X', now())", [tB.id])));
ok("écriture : pas d'insertion avec club_id de B", !!(await err("insert into news (club_id, title, body, author_id) values ($1, 'X', 'x', $2)", [clubB, U.A])));
ok("écriture : pas de déplacement d'une ligne vers B", !!(await err("update teams set club_id = $1 where id = $2", [clubB, u11.id])));
ok("écriture : aucune modification d'une ligne de B", (await q("update news set title = 'pirate' where id = $1 returning *", [newsB.id])).length === 0);
ok("écriture : aucune suppression d'une ligne de B", (await q("delete from teams where id = $1 returning *", [tB.id])).length === 0);
ok("écriture : pas de changement de rôle d'un membre de B", !!(await err("select admin_set_member($1, 'rejected', false)", [U.PB])));
ok("écriture : réponse impossible à une convocation de B", !!(await err("select respond_convocation($1, $2, 'present')", [cB.id, pB.id])));
ok("écriture : bénévolat impossible sur un créneau de B", !!(await err("select volunteer_signup($1)", [slotB.id])));
ok("écriture : inscription impossible à un événement de B", !!(await err("select register_event($1, 'X', 'x@x.fr', null, 1, null)", [evB.id])));
ok("écriture : vote impossible à un sondage de B", !!(await err("select poll_vote($1, $2::uuid[], null)", [pollB.id, [optB.id]])));
ok("écriture : droit à l'image impossible sur un joueur de B", !!(await err("select set_image_consent($1, true)", [pB.id])));
const [{ d: dayB }] = await q("select (($1::timestamptz) at time zone 'Europe/Paris')::date::text as d", [kickoffB]);
ok("écriture : fermeture de terrain sans effet sur un match de B", !!(await err(closeSql, [dayB, "Gel", "cancelled", [mB.id], []])));

// Même compte, en changeant l'en-tête vers un club où il n'a aucun droit
useClub(clubB);
await as("A");
ok("en-tête : aucun droit de dirigeant dans B", (await q("select is_admin() as v"))[0].v === false);
ok("en-tête : aucun compte validé dans B", (await q("select is_active() as v"))[0].v === false);
ok("en-tête : pas d'écriture dans B", !!(await err("insert into news (title, body, author_id) values ('X', 'x', $1)", [U.A])));
ok("en-tête : aucun joueur de B visible", (await q("select * from players")).length === 0);
ok("en-tête : aucun message de B visible", (await q("select * from messages")).length === 0);
ok("en-tête : effectif de B vide", (await q("select * from team_roster($1)", [tB.id])).length === 0);
ok("en-tête : date de naissance d'un mineur de B inaccessible", (await q("select birth_date from players where id = $1", [pB.id])).length === 0);
ok("en-tête : mes joueurs vides dans B", (await q("select * from my_player_ids()")).length === 0);
ok("en-tête : pas de pronostic dans B sans y être membre", !!(await err("insert into predictions (match_id, user_id, score_for, score_against) values ($1, $2, 1, 0)", [mB.id, U.A])));
ok("en-tête : classement des pronostics de B vide", (await q("select * from prediction_board($1)", ["2000-01-01"])).length === 0);
ok("en-tête : données publiques de B lisibles", (await q("select * from matches")).length === 2);

// Sans club, ou club mal formé
useClub(null);
await as("anon");
ok("sans club : aucune donnée", (await q("select * from teams")).length === 0 && (await q("select * from matches")).length === 0 && (await q("select * from news")).length === 0);
ok("sans club : la fiche des clubs reste lisible", (await q("select slug from clubs")).length === 2);
await as("A");
ok("sans club : aucun droit", (await q("select is_admin() as v"))[0].v === false && (await q("select * from players")).length === 0);
useClub("pas-un-uuid");
await as("anon");
ok("club mal formé : aucune donnée, sans erreur", !(await err("select * from teams")) && (await q("select * from teams")).length === 0);

// La base refuse les liens entre clubs, même sans RLS
useClub(clubA);
await as("super");
ok("clé composite : pas de convocation sur un match de B", !!(await err("insert into convocations (match_id, meet_at) values ($1, now())", [mB.id])));
ok("clé composite : pas de joueur de B dans une équipe de A", !!(await err("insert into team_players (team_id, player_id) values ($1, $2)", [u11.id, pB.id])));
ok("clé composite : pas de pronostic de A sur un match de B", !!(await err("insert into predictions (match_id, user_id, score_for, score_against) values ($1, $2, 1, 0)", [mB.id, U.A])));
ok("clé composite : pas de composition croisée", !!(await err("insert into match_lineups (match_id, player_id, role) values ($1, $2, 'starter')", [m.id, pB.id])));
ok("clé composite : pas de sponsor de B sur un match de A", !!(await err("insert into match_sponsors (match_id, partner_id) values ($1, $2)", [m.id, partB.id])));

// Unicités propres à chaque club
ok("unicité : même code d'équipe FFF dans deux clubs", !(await err("insert into teams (name, short_name, fff_code) values ('U13', 'U13', 'CODE-COMMUN')")));
ok("unicité : code d'équipe FFF unique dans un club", !!(await err("insert into teams (name, short_name, fff_code) values ('U13 bis', 'U13', 'CODE-COMMUN')")));
ok("unicité : même match FFF dans deux clubs (derby)", !(await err("insert into matches (team_id, opponent, kickoff, fff_id) values ($1, 'Rival', now(), 'FFF-COMMUN')", [u11.id])));
ok("unicité : même jour de fermeture dans deux clubs", !(await err("insert into field_closures (club_id, day, reason, match_status) values ($1, '2030-01-01', 'x', 'cancelled'), ($2, '2030-01-01', 'x', 'cancelled')", [clubA, clubB])));
await q("update partners set sponsor_of_week = false where club_id = $1", [clubA]);
ok("unicité : un sponsor de la semaine par club", !(await err("insert into partners (name, tier, sponsor_of_week) values ('Sponsor A', (select enum_first(null::partner_tier)), true)")));

// Un compte dans deux clubs
useClub(clubB);
await as("S");
ok("deux clubs : un compte demande à rejoindre B", !(await err("select join_club('Je viens du club A')")));
ok("deux clubs : demande idempotente", !(await err("select join_club('Encore')")));
ok("deux clubs : en attente dans B", (await q("select status, request_note from club_members where user_id = $1", [U.S]))[0].status === "pending" && (await q("select is_active() as v"))[0].v === false);
await as("AB");
ok("deux clubs : le dirigeant de B voit la demande", (await q("select * from club_members where user_id = $1", [U.S])).length === 1 && (await q("select * from profiles where id = $1", [U.S])).length === 1);
await q("select admin_set_member($1, 'active', false)", [U.S]);
await as("S");
ok("deux clubs : validé dans B", (await q("select is_active() as v"))[0].v === true);
ok("deux clubs : ne voit pas dans B ses joueurs de A", (await q("select * from my_player_ids()")).length === 0);
useClub(clubA);
await as("S");
ok("deux clubs : garde ses joueurs dans A", (await q("select * from my_player_ids()")).length === 1);
useClub(clubA);
await as("A");
ok("deux clubs : le dirigeant de A ne voit pas le statut dans B", (await q("select * from club_members where user_id = $1 and club_id = $2", [U.S, clubB])).length === 0);
await q("select admin_set_member($1, 'rejected', false)", [U.S]);
useClub(clubB);
await as("S");
ok("deux clubs : un refus dans A ne touche pas B", (await q("select is_active() as v"))[0].v === true);
ok("inscription : pas d'adhésion à un club inconnu", (await as("super"), !(await err("insert into auth.users values ('ee000000-0000-0000-0000-000000000009', $1)", [JSON.stringify({ first_name: "x", last_name: "y", club_id: "00000000-0000-0000-0000-000000000000" })]))) && (await q("select * from club_members where user_id = 'ee000000-0000-0000-0000-000000000009'")).length === 0);

// Destinataires des notifications : uniquement les membres validés du club de l'équipe
await as("service");
const audB = (await q("select user_id from team_audience($1, 'all', false)", [tB.id])).map((r) => r.user_id);
ok("notifications : audience de B limitée à ses membres", audB.includes(U.CB) && audB.includes(U.PB) && !audB.includes(U.A) && !audB.includes(U.C));
await as("super");
await q("update club_members set status = 'rejected' where club_id = $1 and user_id = $2", [clubB, U.PB]);
await as("service");
ok("notifications : un membre refusé dans B n'est plus destinataire", !(await q("select user_id from team_audience($1, 'all', false)", [tB.id])).some((r) => r.user_id === U.PB));
const clubWide = (await q("select user_id from audience_users($1, null, 'all')", [clubB])).map((r) => r.user_id);
ok("notifications : annonce au club limitée au club", clubWide.includes(U.AB) && !clubWide.includes(U.A));
await as("super");
await q("update club_members set status = 'active' where club_id = $1 and user_id = $2", [clubB, U.PB]);
await q("update convocations set published_at = now() - interval '1 day' where id = $1", [cB.id]);
await q("update convocation_players set added_at = now() - interval '1 day' where convocation_id = $1", [cB.id]);
await as("service");
const remB = await q("select * from convocation_reminders(now(), now() + interval '3 days') where user_id = $1", [U.PB]);
ok("notifications : la relance indique le club", remB.length === 1 && remB[0].club_id === clubB, JSON.stringify(remB));

// Tâche planifiée sans en-tête : les séances restent rattachées au bon club
useClub(clubB);
await as("AB");
await q("insert into training_slots (team_id, weekday, start_time, end_time) values ($1, 3, '18:00', '19:30')", [tB.id]);
useClub(null);
await as("service");
ok("tâche planifiée : génération des séances sans club de requête", !(await err("select generate_trainings(3)")));
await as("super");
ok("tâche planifiée : séances créées dans le club de l'équipe", (await q("select club_id from trainings where team_id = $1", [tB.id])).every((r) => r.club_id === clubB) && (await q("select 1 from trainings where team_id = $1", [tB.id])).length > 0);

// Passage de saison (club B) : effectifs vidés, encadrement gardé, club A intact
useClub(clubB);
await as("AB");
await q("insert into team_staff values ($1, $2) on conflict do nothing", [tB.id, U.CB]);
const playersA = (await (async () => { await as("super"); return q("select count(*)::int n from team_players where club_id = $1", [clubA]); })())[0].n;
await as("AB");
ok("saison : le dirigeant passe à la saison suivante", !(await err("select admin_start_season('2027-2028', true, false)")));
await as("super");
ok("saison : saison du club B changée, pas celle de A", (await q("select season from clubs where id = $1", [clubB]))[0].season === "2027-2028" && (await q("select season from clubs where id = $1", [clubA]))[0].season === "2026-2027");
ok("saison : effectifs de B vidés, encadrement gardé", (await q("select 1 from team_players where club_id = $1", [clubB])).length === 0 && (await q("select 1 from team_staff where club_id = $1", [clubB])).length === 1);
ok("saison : effectifs de A intacts", (await q("select count(*)::int n from team_players where club_id = $1", [clubA]))[0].n === playersA && playersA > 0);
ok("saison : joueurs de B toujours dans le club", (await q("select 1 from players where club_id = $1", [clubB])).length > 0);
ok("saison : passage tracé dans le journal de B", (await q("select 1 from audit_log where club_id = $1 and action = 'saison'", [clubB])).length === 1);
useClub(clubA);
await as("A");
ok("saison : journal de B invisible depuis A", (await q("select 1 from audit_log where club_id = $1", [clubB])).length === 0);

// HelloAsso (0044)
useClub(clubA);
await as("P");
ok("helloasso : un parent ne relie pas de compte", !!(await err("select helloasso_save('as-test', null, 'client-123456', 'secret-123456')")));
await as("T");
ok("helloasso : sans compte, la clé secrète est obligatoire", /clé secrète/.test(await err("select helloasso_save('as-test', null, 'client-123456', '')") ?? ""));
ok("helloasso : organisation invalide refusée", !!(await err("select helloasso_save('AS Test!', null, 'client-123456', 'secret-123456')")));
ok("helloasso : le trésorier relie le compte", !(await err("select helloasso_save('AS-Test', 'adhesion-2026', 'client-123456', 'secret-123456')")));
ok("helloasso : clé secrète vide = clé gardée", !(await err("select helloasso_save('as-test', 'adhesion-2026', 'client-654321', '')")));
const haSet = await q("select * from helloasso_settings()");
ok("helloasso : réglages lus par le trésorier, sans la clé secrète", haSet.length === 1 && haSet[0].org_slug === "as-test" && haSet[0].client_id === "client-654321" && /^[0-9a-f]{64}$/.test(haSet[0].hook_token) && !("client_secret" in haSet[0]), JSON.stringify(haSet));
ok("helloasso : la table des comptes reste illisible, même pour le trésorier", /permission denied/.test(await err("select * from helloasso_accounts") ?? ""));
ok("helloasso : l'import est réservé au serveur", !!(await err("select helloasso_ingest($1, '[]'::jsonb)", [clubA])));
await as("P");
ok("helloasso : un parent ne lit pas les réglages", (await q("select * from helloasso_settings()")).length === 0);
await as("super");
ok("helloasso : clé secrète gardée", (await q("select client_secret from helloasso_accounts where club_id = $1", [clubA]))[0].client_secret === "secret-123456");
const haLine = (payment, item, amount, beneficiary, names) => ({ payment_id: payment, item_id: item, order_id: 900 + payment, form_slug: "adhesion-2026", amount, paid_on: "2026-09-15", beneficiary, payer: "Parent Payeur", answers: names.slice(1).join(" · "), names });
const haLines = [haLine(1, 11, 60, "lucas MARTIN", ["lucas MARTIN"]), haLine(2, 21, 40, "Paul Inconnu", ["Paul Inconnu", "Durand Émma"]), haLine(3, 31, 25, "Jean Dupont", ["Jean Dupont"])];
// Le serveur appelle avec la clé secrète : aucun compte connecté.
const asServer = async () => { await as("service"); await q("select set_config('request.jwt.claim.sub', '', false)"); };
await asServer();
const [{ helloasso_ingest: haNew }] = await q("select helloasso_ingest($1, $2::jsonb)", [clubA, JSON.stringify(haLines)]);
ok("helloasso : trois lignes importées", haNew === 3, String(haNew));
const [{ helloasso_ingest: haAgain }] = await q("select helloasso_ingest($1, $2::jsonb)", [clubA, JSON.stringify(haLines)]);
ok("helloasso : import idempotent", haAgain === 0, String(haAgain));
await as("super");
const haPays = await q("select player_id, amount, method, helloasso_ref from fee_payments where helloasso_ref is not null and club_id = $1 order by helloasso_ref", [clubA]);
ok("helloasso : versements en ligne créés pour les noms reconnus (adhérent, puis réponse au formulaire, sans accents)", haPays.length === 2 && haPays[0].player_id === lucas.id && haPays[0].method === "en_ligne" && Number(haPays[0].amount) === 60 && haPays[1].player_id === emma.id, JSON.stringify(haPays));
ok("helloasso : le dossier suit le versement importé", Number((await q("select fee_amount from player_licences where player_id = $1 and season = '2026-2027'", [lucas.id]))[0]?.fee_amount) >= 60);
ok("helloasso : date de synchronisation notée", !!(await q("select last_sync_at from helloasso_accounts where club_id = $1", [clubA]))[0].last_sync_at);
await as("T");
const haList = await q("select * from helloasso_lines('2026-2027')");
ok("helloasso : le trésorier voit les lignes, rattachées ou non", haList.length === 3 && haList.filter((r) => r.player_id).length === 2 && haList.find((r) => r.payment_id === "3" || r.payment_id === 3)?.player_id === null, JSON.stringify(haList.map((r) => [r.payment_id, r.player_name])));
ok("helloasso : rattachement manuel d'une ligne inconnue", !(await err("select helloasso_attach(3, 31, $1)", [senior.id])));
ok("helloasso : pas de double rattachement", /déjà enregistré/.test(await err("select helloasso_attach(3, 31, $1)", [senior.id]) ?? ""));
await as("super");
ok("helloasso : rattachement journalisé", (await q("select count(*)::int n from audit_log where action = 'helloasso.rattachement' and club_id = $1", [clubA]))[0]?.n === 1);
await as("T");
ok("helloasso : écarter une ligne", !(await err("select helloasso_ignore(2, 21, true)")) && (await q("select ignored from helloasso_lines('2026-2027') where payment_id = 2"))[0].ignored === true);
ok("helloasso : ligne inconnue refusée", !!(await err("select helloasso_attach(99, 1, $1)", [senior.id])));
await as("C");
ok("helloasso : l'éducateur ne voit pas les paiements", (await q("select * from helloasso_lines('2026-2027')")).length === 0 && (await q("select * from helloasso_payments")).length === 0 && !!(await err("select helloasso_ignore(2, 21, false)")));
await asServer();
await q("select helloasso_ingest($1, $2::jsonb)", [clubB, JSON.stringify([haLine(1, 11, 60, "Lucas Martin", ["Lucas Martin"])])]);
await as("super");
ok("helloasso : un nom n'est cherché que dans le club du compte", (await q("select count(*)::int n from fee_payments where club_id = $1 and helloasso_ref is not null", [clubB]))[0].n === 0 && (await q("select count(*)::int n from helloasso_payments where club_id = $1", [clubB]))[0].n === 1);
await as("T");
ok("helloasso : les lignes d'un autre club restent invisibles", (await q("select * from helloasso_payments where club_id = $1", [clubB])).length === 0);
ok("helloasso : délier le compte garde les versements", !(await err("select helloasso_disconnect()")) && (await q("select * from helloasso_settings()")).length === 0 && (await q("select * from helloasso_lines('2026-2027')")).length === 3);

// Statistiques des partenaires (0052) : comptées pour le club de la requête, lues par le bureau seulement
{
  useClub(clubA);
  await as("A");
  const [sp] = await q("insert into partners (name, website, facebook) values ('Garage Stats', 'https://garage.test', '') returning id");
  await as("anon");
  ok("stats partenaire : un visiteur compte un affichage", !(await err("select partner_seen($1, 'accueil', 10)", [[sp.id]])));
  await q("select partner_seen($1, 'accueil', 10)", [[sp.id]]);
  await q("select partner_seen($1, 'fiche', 1)", [[sp.id]]);
  ok("stats partenaire : clic renvoie le lien du site", (await q("select partner_link($1, 'site') as l", [sp.id]))[0].l === "https://garage.test");
  ok("stats partenaire : lien vide ni renvoyé ni compté", (await q("select partner_link($1, 'facebook') as l", [sp.id]))[0].l === null);
  ok("stats partenaire : type de lien inconnu ignoré", (await q("select partner_link($1, 'telephone') as l", [sp.id]))[0].l === null);
  ok("stats partenaire : emplacement ou poids inconnu ignoré", !(await err("select partner_seen($1, 'ailleurs', 1)", [[sp.id]])) && !(await err("select partner_seen($1, 'match', 1000)", [[sp.id]])));
  ok("stats partenaire : un visiteur ne lit pas les chiffres", (await q("select * from partner_stats")).length === 0);
  ok("stats partenaire : pas d'écriture directe", !!(await err("insert into partner_stats (partner_id, day, placement, views) values ($1, current_date, 'accueil', 999)", [sp.id])));
  await as("A");
  ok("stats partenaire : un dirigeant ne gonfle pas les chiffres à la main", !!(await err("update partner_stats set views = 999")) && !!(await err("insert into partner_stats (partner_id, day, placement, views) values ($1, current_date, 'match', 999)", [sp.id])));
  const rows = await q("select placement, views, clicks from partner_stats where partner_id = $1 order by placement", [sp.id]);
  ok("stats partenaire : le dirigeant lit vues (×10 échantillonnées) et clics par emplacement", rows.length === 2 && rows[0].placement === "accueil" && rows[0].views === 20 && rows[1].placement === "fiche" && rows[1].views === 1 && rows[1].clicks === 1, JSON.stringify(rows));
  await as("T");
  ok("stats partenaire : le trésorier lit aussi", (await q("select 1 from partner_stats where partner_id = $1", [sp.id])).length === 2);
  for (const who of ["C", "P"]) {
    await as(who);
    ok(`stats partenaire : invisibles (${who})`, (await q("select * from partner_stats")).length === 0);
  }
  // Partenaire de B vu depuis le club A : ignoré ; et l'inverse
  await as("anon");
  await q("select partner_seen($1, 'accueil', 1)", [[partB.id]]);
  ok("stats partenaire : lien d'un partenaire d'un autre club refusé", (await q("select partner_link($1, 'site') as l", [partB.id]))[0].l === null);
  useClub(clubB);
  await as("anon");
  await q("select partner_seen($1, 'accueil', 1)", [[sp.id]]);
  await as("super");
  ok("stats partenaire : rien compté entre deux clubs", (await q("select count(*)::int n from partner_stats where partner_id = $1", [partB.id]))[0].n === 0 && (await q("select coalesce(sum(views), 0)::int n from partner_stats where partner_id = $1 and placement = 'accueil'", [sp.id]))[0].n === 20);
  await as("AB");
  ok("stats partenaire : le dirigeant de B ne lit pas celles de A", (await q("select * from partner_stats where club_id = $1", [clubA])).length === 0);
  useClub(clubA);
  await as("A");
  await q("delete from partners where id = $1", [sp.id]);
  await as("super");
  ok("stats partenaire : supprimées avec le partenaire", (await q("select count(*)::int n from partner_stats where partner_id = $1", [sp.id]))[0].n === 0);
}

// ================= Chat d'équipe, majeurs et seniors seulement (0053) =================
{
  useClub(clubA);
  await as("super");
  const addedStaff = (await q("insert into team_staff (team_id, user_id) select $1, $2 where not exists (select 1 from team_staff where team_id = $1 and user_id = $2) returning *", [s1.id, U.C])).length > 0;
  const minorBirth = new Date(Date.now() - 17 * 365.25 * 86400e3).toISOString().slice(0, 10);
  const [theo] = await q("insert into players (first_name, last_name, birth_date, user_id) values ('Théo', 'Petit', $1, $2) returning id", [minorBirth, U.M]);
  await q("insert into team_players (team_id, player_id) values ($1, $2)", [s1.id, theo.id]);
  const mStatus = (await q("select status from club_members where club_id = $1 and user_id = $2", [clubA, U.M]))[0]?.status;
  await q("update club_members set status = 'active' where club_id = $1 and user_id = $2", [clubA, U.M]);
  const sStatus = (await q("select status from club_members where club_id = $1 and user_id = $2", [clubA, U.S]))[0]?.status;
  await q("update club_members set status = 'active' where club_id = $1 and user_id = $2", [clubA, U.S]);
  const feed = async () => q("select * from team_chat_feed($1)", [s1.id]);

  await as("S");
  ok("chat : le joueur senior majeur est membre du chat de son équipe", (await q("select is_team_chat_member($1) v", [s1.id]))[0].v === true);
  const [{ post_team_chat: msgS }] = await q("select post_team_chat($1, 'Qui vient à l''entraînement jeudi ?')", [s1.id]);
  ok("chat : le joueur majeur écrit", !!msgS);
  ok("chat : message vide refusé", !!(await err("select post_team_chat($1, '   ')", [s1.id])));
  ok("chat : pas de lecture directe des messages", (await q("select * from team_chat_messages")).length === 0);
  ok("chat : pas d'écriture directe", !!(await err("insert into team_chat_messages (team_id, author_id, body) values ($1, $2, 'x')", [s1.id, U.S])));
  await as("C");
  ok("chat : pas de chat pour une équipe de jeunes, même pour son éducateur", /réservé/.test((await err("select post_team_chat($1, 'x')", [u11.id])) ?? ""));
  ok("chat : l'éducateur lit le chat senior qu'il encadre", (await feed()).length === 1 && (await feed())[0].author_name === "Sprenom Snom");
  ok("chat : l'éducateur retrouve le chat dans ses chats, non lu signalé", (await q("select * from my_team_chats()")).map((r) => `${r.team_name}:${r.unread}`).join() === "Seniors 1:1");
  await q("select mark_team_chat_read($1)", [s1.id]);
  ok("chat : plus de non-lu après lecture", (await q("select unread from my_team_chats()"))[0].unread === 0);
  const [{ post_team_chat: msgC }] = await q("select post_team_chat($1, 'Rendez-vous 19 h.')", [s1.id]);

  await as("M");
  ok("chat : un mineur de l'effectif ne lit pas, même avec son compte validé", !!(await err("select * from team_chat_feed($1)", [s1.id])));
  ok("chat : un mineur n'écrit pas", !!(await err("select post_team_chat($1, 'x')", [s1.id])));
  ok("chat : aucun chat pour un mineur", (await q("select * from my_team_chats()")).length === 0);
  for (const who of ["P", "A", "X"]) {
    await as(who);
    ok(`chat : refusé hors de l'équipe ou compte en attente (${who})`, !!(await err("select * from team_chat_feed($1)", [s1.id])) && !!(await err("select post_team_chat($1, 'x')", [s1.id])));
  }
  await as("anon");
  ok("chat : rien pour un visiteur", !!(await err("select * from team_chat_feed($1)", [s1.id])));
  useClub(clubB);
  await as("S");
  ok("chat : rien depuis un autre club", !!(await err("select * from team_chat_feed($1)", [s1.id])));
  useClub(clubA);

  // Notifications
  await as("service");
  const n1 = (await q("select user_id from team_chat_notify($1)", [msgS])).map((r) => r.user_id);
  ok("chat : notifiés = membres sauf l'auteur, jamais le mineur", n1.includes(U.C) && !n1.includes(U.S) && !n1.includes(U.M), JSON.stringify(n1));
  ok("chat : pas de deuxième notification dans les 15 minutes", (await q("select user_id from team_chat_notify($1)", [msgS])).length === 0);
  await as("C");
  await q("select mark_team_chat_read($1)", [s1.id]);
  await as("service");
  ok("chat : de nouveau notifié après avoir rouvert le chat", (await q("select user_id from team_chat_notify($1)", [msgS])).some((r) => r.user_id === U.C));
  await as("C");
  await q("select set_team_chat_muted($1, true)", [s1.id]);
  await q("select mark_team_chat_read($1)", [s1.id]);
  await as("service");
  ok("chat : notifications coupées respectées", !(await q("select user_id from team_chat_notify($1)", [msgS])).some((r) => r.user_id === U.C));
  await as("C");
  await q("select set_team_chat_muted($1, false)", [s1.id]);
  ok("chat : on ne lit que son propre état", (await q("select user_id from team_chat_state")).every((r) => r.user_id === U.C));

  // Suppression et masquage
  await as("S");
  ok("chat : un joueur ne retire pas le message d'un autre", !!(await err("select delete_team_chat($1)", [msgC])));
  const [{ post_team_chat: msgS2 }] = await q("select post_team_chat($1, 'Message regretté')", [s1.id]);
  await q("select delete_team_chat($1)", [msgS2]);
  const del = (await feed()).find((r) => r.id === msgS2);
  ok("chat : l'auteur supprime son message, texte plus jamais renvoyé", del.is_deleted && del.body === null && !del.hidden_by_other);
  const [{ post_team_chat: msgS3 }] = await q("select post_team_chat($1, 'Message déplacé')", [s1.id]);
  await as("C");
  await q("select delete_team_chat($1, 'Propos insultants')", [msgS3]);
  const hid = (await feed()).find((r) => r.id === msgS3);
  ok("chat : l'encadrement masque un message", hid.is_deleted && hid.body === null && hid.hidden_by_other);
  await as("super");
  ok("chat : masquage inscrit au journal", (await q("select * from audit_log where action = 'chat' and club_id = $1", [clubA])).length === 1);
  ok("chat : le texte masqué reste en base jusqu'à la purge", (await q("select body from team_chat_messages where id = $1", [msgS3]))[0].body === "Message déplacé");

  // Signalements
  await as("S");
  ok("chat : un membre signale un message", !(await err("select report_team_chat($1, 'Hors sujet')", [msgC])));
  ok("chat : signaler deux fois ne double pas", !(await err("select report_team_chat($1, 'Hors sujet')", [msgC])) && (await q("select * from team_chat_reports")).length === 1);
  ok("chat : pas de signalement de son propre message", !!(await err("select report_team_chat($1)", [msgS])));
  await as("P");
  ok("chat : hors de l'équipe, pas de signalement", !!(await err("select report_team_chat($1)", [msgC])) && (await q("select * from team_chat_reports")).length === 0);
  await as("C");
  ok("chat : un éducateur ne lit pas la liste des signalements", !!(await err("select * from team_chat_reported()")));
  await as("A");
  const rep = await q("select * from team_chat_reported()");
  ok("chat : le dirigeant lit le message signalé, et lui seul", rep.length === 1 && rep[0].body === "Rendez-vous 19 h." && rep[0].reports === 1 && rep[0].reasons[0] === "Hors sujet", JSON.stringify(rep));
  ok("chat : le dirigeant ne lit toujours pas le reste du chat", !!(await err("select * from team_chat_feed($1)", [s1.id])));
  await q("select resolve_team_chat_report($1, true)", [msgC]);
  ok("chat : signalement classé, liste vide", (await q("select * from team_chat_reported()")).length === 0);
  await as("C");
  ok("chat : message masqué après signalement", (await feed()).find((r) => r.id === msgC).is_deleted);
  useClub(clubB);
  await as("AB");
  ok("chat : un dirigeant d'un autre club ne voit aucun signalement", (await q("select * from team_chat_reported()")).length === 0);
  useClub(clubA);

  // Débit, effectif, purge
  await as("S");
  let limited = null;
  for (let i = 0; i < 25 && !limited; i++) limited = await err("select post_team_chat($1, 'flood')", [s1.id]);
  ok("chat : au plus 20 messages par minute", /attends/.test(limited ?? ""), limited ?? "");
  await as("super");
  await q("delete from team_players where team_id = $1 and player_id = $2", [s1.id, senior.id]);
  await as("S");
  ok("chat : un joueur retiré de l'effectif perd l'accès", !!(await err("select * from team_chat_feed($1)", [s1.id])));
  await as("super");
  await q("insert into team_players (team_id, player_id) values ($1, $2)", [s1.id, senior.id]);
  await q("insert into team_chat_messages (team_id, author_id, body, created_at) values ($1, $2, 'Très ancien', now() - interval '13 months')", [s1.id, U.S]);
  const before = (await q("select count(*)::int n from team_chat_messages"))[0].n;
  await as("service");
  const purged = (await q("select purge_team_chat() n"))[0].n;
  await as("super");
  ok("chat : purge des messages de plus de 12 mois, les récents restent", purged === 1 && (await q("select count(*)::int n from team_chat_messages"))[0].n === before - 1);
  await as("S");
  ok("chat : la purge n'est pas accessible aux comptes", !!(await err("select purge_team_chat()")) && !!(await err("select * from team_chat_notify($1)", [msgS])));

  // Nettoyage
  await as("super");
  await q("delete from team_chat_messages");
  await q("delete from team_chat_state");
  await q("delete from audit_log where action = 'chat'");
  await q("delete from team_players where player_id = $1", [theo.id]);
  await q("delete from players where id = $1", [theo.id]);
  await q("update club_members set status = $3 where club_id = $1 and user_id = $2", [clubA, U.M, mStatus ?? "pending"]);
  await q("update club_members set status = $3 where club_id = $1 and user_id = $2", [clubA, U.S, sStatus]);
  if (addedStaff) await q("delete from team_staff where team_id = $1 and user_id = $2", [s1.id, U.C]);
}

// Règles d'accès optimisées (0046) : plus aucune fonction sans argument recalculée à chaque ligne
{
  await as("super");
  const left = await q(`select tablename, policyname from pg_policies where schemaname = 'public'
    and (coalesce(qual, '') || ' ' || coalesce(with_check, '')) ~ '(^|[^A-Za-z_.])(auth\\.uid|is_active|is_admin|is_any_staff|is_secretary|is_treasurer)\\(\\)'
    and (coalesce(qual, '') || ' ' || coalesce(with_check, '')) !~* 'select (auth\\.uid|is_active|is_admin|is_any_staff|is_secretary|is_treasurer)\\(\\)'`);
  ok("rls optimisée : toutes les règles lisent le compte une fois par requête", left.length === 0, JSON.stringify(left));
  const fks = await q(`select c.conname from pg_constraint c join pg_namespace n on n.oid = c.connamespace
    where c.contype = 'f' and n.nspname = 'public' and not exists (select 1 from pg_index i where i.indrelid = c.conrelid
      and (i.indkey::int2[])[0:array_length(c.conkey, 1) - 1] @> c.conkey and (i.indkey::int2[])[0:array_length(c.conkey, 1) - 1] <@ c.conkey)`);
  ok("index : chaque clé étrangère a son index", fks.length === 0, fks.map((r) => r.conname).join(", "));
}

// Compte en une requête (0045) : même résultat que les six lectures directes de getViewer
{
  const sorted = (rows, k) => rows.map((r) => r[k]).sort();
  // jsonb range les clés par ordre alphabétique : comparaison indépendante de l'ordre des clés
  const canon = (v) => JSON.stringify(v, (_, x) => (x && typeof x === "object" && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => a.localeCompare(b))) : x));
  const direct = async (who) => {
    await as(who);
    const uid = U[who];
    const [profile] = await q("select id, first_name, last_name, phone, notif_matches, notif_news from profiles where id = $1", [uid]);
    const [member] = await q("select status, is_admin, roles, request_note from club_members where user_id = $1", [uid]);
    const players = (await q("select t.id from my_player_ids() as t(id)")).map((r) => r.id).sort();
    const memberTeams = players.length ? [...new Set(sorted(await q("select team_id from team_players where player_id = any($1::uuid[])", [players]), "team_id"))].sort() : [];
    return { profile: profile ?? null, member: member ?? null, staff: sorted(await q("select team_id from team_staff where user_id = $1", [uid]), "team_id"), follows: sorted(await q("select team_id from team_follows where user_id = $1", [uid]), "team_id"), players, member_teams: memberTeams };
  };
  const viaRpc = async (who) => {
    await as(who);
    const v = (await q("select my_viewer() v"))[0].v;
    return v && { ...v, staff: [...v.staff].sort(), follows: [...v.follows].sort(), players: [...v.players].sort(), member_teams: [...v.member_teams].sort() };
  };
  useClub(clubA);
  for (const who of ["A", "C", "P", "S", "Q", "X"]) {
    const [a, b] = [await viaRpc(who), await direct(who)];
    ok(`compte en une requête : identique aux lectures directes (${who})`, canon(a) === canon(b), canon({ rpc: a, direct: b }));
  }
  ok("compte en une requête : le parent voit ses joueurs et leurs équipes", (await viaRpc("P")).players.length > 0 && (await viaRpc("P")).member_teams.length > 0);
  ok("compte en une requête : l'éducateur voit ses équipes encadrées", (await viaRpc("C")).staff.length > 0);
  await as("anon");
  ok("compte en une requête : visiteur non connecté = rien", (await q("select my_viewer() v"))[0].v === null);
  useClub(clubB);
  const otherClub = await viaRpc("P");
  ok("compte en une requête : dans un autre club, ni statut ni équipes ni joueurs", otherClub.member === null && !otherClub.staff.length && !otherClub.follows.length && !otherClub.players.length && !otherClub.member_teams.length, JSON.stringify(otherClub));
  ok("compte en une requête : identique aux lectures directes dans l'autre club", canon(otherClub) === canon(await direct("P")));
  useClub(clubA);
}

// ---------------------------------------------------------------------------
// Reprise d'une base déjà en service (ce que la production exécutera)
// ---------------------------------------------------------------------------
{
  const old = new PGlite();
  await old.exec(harness);
  for (const f of migrationsBefore23) await old.exec(readFileSync(new URL(`../migrations/${f}`, import.meta.url), "utf8").replace("create extension if not exists pgcrypto;", ""));
  await old.exec(`
    insert into auth.users values ('a0000000-0000-0000-0000-000000000001', '{"first_name":"Ad","last_name":"Min"}'),
                                  ('b0000000-0000-0000-0000-000000000001', '{"first_name":"Pa","last_name":"Rent","request_note":"Maman de Lucas"}');
    insert into teams (id, name, short_name, fff_code) values ('10000000-0000-0000-0000-000000000001', 'Seniors', 'S1', 'S1FFF');
    insert into matches (id, team_id, opponent, kickoff, fff_id, updated_at) values ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 'X', now(), 'F1', '2026-01-01');
    insert into players (id, first_name, last_name, birth_date, image_consent) values ('30000000-0000-0000-0000-000000000001', 'Lucas', 'M', '2016-01-01', true);
    insert into team_players values ('10000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000001');
  `);
  const logBefore = (await old.query("select count(*)::int n from image_consent_log")).rows[0].n;
  let migrationError = null;
  try { await old.exec(readFileSync(new URL("../migrations/0023_multi_clubs.sql", import.meta.url), "utf8")); } catch (e) { migrationError = e.message; }
  ok("reprise : la migration s'applique sur une base remplie", !migrationError, migrationError ?? "");
  const rows = async (sql) => (await old.query(sql)).rows;
  const [c] = await rows("select * from clubs");
  ok("reprise : un seul club créé", (await rows("select count(*)::int n from clubs"))[0].n === 1 && c.slug === "mon-club");
  const members = await rows("select * from club_members order by is_admin desc");
  ok("reprise : statuts et rôles conservés", members.length === 2 && members[0].is_admin && members[0].status === "active" && !members[1].is_admin && members[1].status === "pending");
  ok("reprise : message de demande conservé", members[1].request_note === "Maman de Lucas");
  let nullClub = [];
  for (const { tablename: t } of await rows("select tablename from pg_tables where schemaname = 'public' and tablename not in ('clubs', 'club_members', 'profiles')"))
    if ((await rows(`select 1 from ${t} where club_id is null or club_id <> '${c.id}'`)).length) nullClub.push(t);
  ok("reprise : toutes les lignes rattachées au club", nullClub.length === 0, nullClub.join(", "));
  ok("reprise : aucun déclencheur rejoué (updated_at intact)", new Date((await rows("select updated_at from matches"))[0].updated_at).getUTCFullYear() === 2026 && new Date((await rows("select updated_at from matches"))[0].updated_at).getUTCMonth() === 0);
  ok("reprise : historique du droit à l'image inchangé", (await rows("select count(*)::int n from image_consent_log"))[0].n === logBefore);
  await old.close();
}

console.log(`\n${pass} OK, ${fail} échec(s)`);
process.exit(fail ? 1 : 0);
