// Vérifie supabase/demo/remplir-demo.sql sur une base locale (PGlite, sans réseau) :
// il remplit le club « demo », se relance sans doublon et ne touche à aucun autre club.
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";

const db = new PGlite();
await db.exec(`
create schema auth;
create table auth.users (id uuid primary key, raw_user_meta_data jsonb);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
create role anon; create role authenticated; create role service_role;
grant usage on schema public, auth to anon, authenticated, service_role;
`);
const dir = new URL("../migrations/", import.meta.url);
for (const f of readdirSync(dir).filter((f) => f.endsWith(".sql")).sort()) {
  const sql = readFileSync(new URL(f, dir), "utf8");
  if (/storage\./.test(sql)) continue; // stockage propre à Supabase, non chargé par PGlite
  await db.exec(f === "0001_init.sql" ? sql.replace("create extension if not exists pgcrypto;", "") : sql);
}

let pass = 0, fail = 0;
const ok = (name, cond, extra = "") => { cond ? pass++ : fail++; console.log(`${cond ? "✓" : "✗"} ${name}${extra ? " — " + extra : ""}`); };
const q = async (sql, p = []) => (await db.query(sql, p)).rows;
const one = async (sql, p = []) => (await q(sql, p))[0];

// Deux clubs : « demo » (vide, comme en production) et « autre » avec ses propres données
const demo = (await one("insert into clubs (slug, name, short_name, season, crest_url) values ('demo', 'FC Démo', 'DEM', '2026-2027', '/x.png') returning id")).id;
const autre = (await one("insert into clubs (slug, name, short_name, season, crest_url, primary_color) values ('autre', 'US Autre', 'USA', '2026-2027', '/a.png', '#123456') returning id")).id;
const team = (await one("insert into teams (club_id, name, short_name) values ($1, 'Seniors', 'S1') returning id", [autre])).id;
const player = (await one("insert into players (club_id, first_name, last_name) values ($1, 'Jean', 'Autre') returning id", [autre])).id;
await q("insert into team_players (club_id, team_id, player_id) values ($1, $2, $3)", [autre, team, player]);
await q("insert into matches (club_id, team_id, opponent, kickoff) values ($1, $2, 'Adversaire', now())", [autre, team]);
await q("insert into news (club_id, title) values ($1, 'Nouvelle de l''autre club')", [autre]);

const script = readFileSync(new URL("../demo/remplir-demo.sql", import.meta.url), "utf8");
const counts = async (club) => one(`select
  (select count(*)::int from teams where club_id = $1) teams,
  (select count(*)::int from players where club_id = $1) players,
  (select count(*)::int from team_players where club_id = $1) team_players,
  (select count(*)::int from matches where club_id = $1) matches,
  (select count(*)::int from match_events where club_id = $1) events,
  (select count(*)::int from standings where club_id = $1) standings,
  (select count(*)::int from news where club_id = $1) news,
  (select count(*)::int from club_events where club_id = $1) club_events,
  (select count(*)::int from partners where club_id = $1) partners,
  (select count(*)::int from training_slots where club_id = $1) slots,
  (select count(*)::int from trainings where club_id = $1) trainings`, [club]);

const autreAvant = await counts(autre);
const err1 = await db.exec(script).then(() => null, (e) => e.message);
ok("premier passage sans erreur", err1 === null, err1 ?? "");
const c1 = await counts(demo);
const err2 = await db.exec(script).then(() => null, (e) => e.message);
ok("second passage sans erreur", err2 === null, err2 ?? "");
const c2 = await counts(demo);

const club = await one("select name, short_name, primary_color, accent_color, crest_url, slug from clubs where id = $1", [demo]);
ok("fiche aux couleurs de Sifflo", club.name === "FC Sifflo" && club.primary_color === "#0b0b0c" && club.accent_color === "#ffffff" && club.slug === "demo");
ok("écusson Sifflo rond", club.crest_url === "/icons/sifflo-ecusson.png");
ok("au moins 4 équipes", c2.teams >= 4, JSON.stringify(c2));
ok("au moins 30 joueurs, tous dans une équipe", c2.players >= 30 && c2.team_players === c2.players);
ok("actualités, événements, partenaires, entraînements", c2.news >= 3 && c2.club_events >= 2 && c2.partners >= 3 && c2.slots >= 4);
ok("classements", c2.standings >= 12);
const nextTrainings = await q(`select t.short_name, count(*)::int n from trainings tr join teams t on t.id = tr.team_id
  where tr.club_id = $1 and tr.starts_at > now() and tr.starts_at < now() + interval '21 days' group by t.short_name`, [demo]);
ok("séances d'entraînement à venir pour chaque équipe", nextTrainings.length === 4 && nextTrainings.every((t) => t.n >= 2), JSON.stringify(nextTrainings));
const badDay = await one(`select count(*)::int n from trainings tr join training_slots s on s.id = tr.slot_id
  where tr.club_id = $1 and extract(isodow from tr.starts_at at time zone 'Europe/Paris') <> s.weekday`, [demo]);
ok("séances le bon jour de la semaine", badDay.n === 0);
ok("relance sans doublon", JSON.stringify(c1) === JSON.stringify(c2), `${JSON.stringify(c1)} / ${JSON.stringify(c2)}`);

const played = await q("select score_for, score_against, kickoff from matches where club_id = $1 and status = 'played'", [demo]);
ok("matchs joués avec score, dans le passé", played.length >= 10 && played.every((m) => m.score_for !== null && m.score_against !== null && new Date(m.kickoff) < new Date()));
const next = await q("select kickoff, kind from matches where club_id = $1 and status = 'scheduled' and kickoff > now()", [demo]);
ok("matchs et plateaux à venir", next.length >= 8 && next.some((m) => m.kind === "plateau"));

// Le score des Seniors 1 suit la chronologie : buts du club = score_for
const s1 = await q(`select m.score_for, m.score_against,
    (select count(*)::int from match_events e where e.match_id = m.id and e.side = 'club' and e.kind = 'goal') gf,
    (select count(*)::int from match_events e where e.match_id = m.id and e.side = 'opp' and e.kind = 'goal') ga
  from matches m join teams t on t.id = m.team_id where m.club_id = $1 and t.short_name = 'S1' and m.status = 'played'`, [demo]);
ok("Seniors 1 : 6 matchs, score = chronologie", s1.length === 6 && s1.every((m) => m.score_for === m.gf && m.score_against === m.ga));
ok("Seniors 1 : bilan 12 buts pour, 7 contre", s1.reduce((a, m) => a + m.gf, 0) === 12 && s1.reduce((a, m) => a + m.ga, 0) === 7);

// Effectif public : adultes seulement (les jeunes restent réservés à l'encadrement)
await db.query("select set_config('request.headers', $1, false)", [JSON.stringify({ "x-club-id": demo })]);
const s1Id = (await one("select id from teams where club_id = $1 and short_name = 'S1'", [demo])).id;
const u15Id = (await one("select id from teams where club_id = $1 and short_name = 'U15'", [demo])).id;
ok("effectif public des Seniors 1", (await q("select * from team_public_players($1)", [s1Id])).length === 16);
ok("effectif U15 non public (mineurs)", (await q("select * from team_public_players($1)", [u15Id])).length === 0);

// Coupe : convocation publiée et composition en 4-4-2 ; cotisations et versements
const coupe = await one("select id, formation from matches where club_id = $1 and opponent = 'JS Haute-Lande'", [demo]);
const reponses = await q("select response::text r, count(*)::int n from convocation_players cp join convocations c on c.id = cp.convocation_id where c.match_id = $1 group by 1 order by 1", [coupe.id]);
ok("convocation de la coupe", JSON.stringify(reponses) === JSON.stringify([{ r: "absent", n: 1 }, { r: "pending", n: 2 }, { r: "present", n: 13 }]), JSON.stringify(reponses));
const compo = await one("select count(*) filter (where role = 'starter')::int t, count(distinct slot)::int s, count(*) filter (where role = 'sub')::int r from match_lineups where match_id = $1", [coupe.id]);
ok("composition en 4-4-2 : 11 titulaires, 2 remplaçants", coupe.formation === "4-4-2" && compo.t === 11 && compo.s === 11 && compo.r === 2);
const cotis = await one(`select count(*)::int dossiers, count(*) filter (where fee_paid)::int payes,
    (select count(*)::int from fee_payments where club_id = $1 and not cashed and cash_on > current_date) a_encaisser
  from player_licences where club_id = $1 and season = '2026-2027'`, [demo]);
ok("cotisations : payées, en cours et chèques à encaisser", cotis.dossiers === 54 && cotis.payes > 10 && cotis.payes < 54 && cotis.a_encaisser > 0, JSON.stringify(cotis));
const amical = await one("select count(*)::int n from matches where club_id = $1 and competition = 'Match amical' and venue = 'Stade des Tilleuls'", [demo]);
ok("deux amicaux à domicile pour les conflits du planning", amical.n === 2);

const autreApres = await counts(autre);
const autreClub = await one("select name, primary_color from clubs where id = $1", [autre]);
ok("l'autre club est intact", JSON.stringify(autreAvant) === JSON.stringify(autreApres) && autreClub.name === "US Autre" && autreClub.primary_color === "#123456");

console.log(`\n${pass} réussis, ${fail} échoués`);
process.exit(fail ? 1 : 0);
