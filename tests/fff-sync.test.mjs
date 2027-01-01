import { test } from "node:test";
import assert from "node:assert/strict";
import { buildPlan, parseReleve, parseFffDate, competitionLabel, title, readLine, teamSummary } from "../src/lib/fff-sync.ts";
import { bookmarkletHref, decodeHashPayload } from "../src/lib/fff-bookmarklet.ts";

const SEM = "2026_12345_SEM_1";
const U15 = "2026_12345_U15_1";
const teams = [
  { id: "t-sem", short_name: "Seniors", fff_code: SEM },
  { id: "t-u15", short_name: "U15", fff_code: U15 },
];
const line = (id, date, home, hc, away, ac, score = "", flag = "") =>
  [id, date, "SENIORS D1 - Senior Journée 5", home, hc, away, ac, score, flag].join("|");

test("FFF : dates en heure de Paris, été comme hiver, mois accentués ou abrégés", () => {
  assert.equal(parseFffDate("SAM 13 DÉC 2026 - 15H00"), "2026-12-13T14:00:00.000Z");
  assert.equal(parseFffDate("dim 06 sept. 2026 - 15h30"), "2026-09-06T13:30:00.000Z");
  assert.equal(parseFffDate("DIM 07 JUIN 2027 - 10H00"), "2027-06-07T08:00:00.000Z");
  assert.equal(parseFffDate("MER 01 JUIL 2027 - 19H00"), "2027-07-01T17:00:00.000Z");
  assert.equal(parseFffDate("n'importe quoi"), null);
});

test("FFF : noms et compétitions remis en forme", () => {
  assert.equal(title("US BOULOGNE CO 2"), "US Boulogne Co 2");
  assert.equal(competitionLabel("SENIORS D1 - Senior Journée 5"), "Seniors D1 · J5");
  assert.equal(competitionLabel("U15D2 - U15 Journée 12"), "U15 D2 · J12");
  assert.equal(competitionLabel("Coupe D1D2D3 - Senior TOUR 1"), "Coupe D1D2D3 · Tour 1");
});

test("FFF : une ligne vue du côté de notre équipe, exempts ignorés", () => {
  const home = readLine(line("101", "SAM 13 DÉC 2026 - 15H00", "EXEMPLEVILLE AS", SEM, "CALAIS FC", "x", "3-1"), SEM);
  assert.deepEqual([home.isHome, home.opponent, home.status, home.sf, home.sa], [true, "Calais FC", "played", 3, 1]);
  const away = readLine(line("102", "SAM 13 DÉC 2026 - 15H00", "CALAIS FC", "x", "EXEMPLEVILLE AS", SEM, "3-1"), SEM);
  assert.deepEqual([away.isHome, away.sf, away.sa], [false, 1, 3]);
  assert.equal(readLine(line("103", "SAM 13 DÉC 2026 - 15H00", "EXEMPT", "", "EXEMPLEVILLE AS", SEM), SEM), null);
  assert.equal(readLine(line("104", "SAM 13 DÉC 2026 - 15H00", "A", "y", "B", "z"), SEM), null); // autre équipe
  assert.equal(readLine(line("105", "SAM 13 DÉC 2026 - 15H00", "EXEMPLEVILLE AS", SEM, "CALAIS FC", "x", "", "R"), SEM).status, "postponed");
});

test("FFF : relevé refusé s'il n'a pas la bonne forme", () => {
  assert.throws(() => parseReleve(null));
  assert.throws(() => parseReleve({ v: 2, cal: {} }));
  assert.throws(() => parseReleve({ v: 1, cal: { [SEM]: Array(500).fill("x") } }));
  const r = parseReleve({ v: 1, cal: { [SEM]: ["a", 3, "b"], "../mal": ["x"] }, std: "non" });
  assert.deepEqual(r, { cal: { [SEM]: ["a", "b"] }, std: {} });
});

test("FFF : plan de mise à jour (nouveau, horaire, report, score, direct et annulé intouchables)", () => {
  const db = [
    { id: "m1", team_id: "t-sem", fff_id: "1", kickoff: "2026-12-13T14:00:00.000Z", status: "scheduled", score_for: null, score_against: null },
    { id: "m2", team_id: "t-sem", fff_id: "2", kickoff: "2026-12-20T14:00:00.000Z", status: "scheduled", score_for: null, score_against: null },
    { id: "m3", team_id: "t-sem", fff_id: "3", kickoff: "2026-12-06T14:00:00.000Z", status: "scheduled", score_for: null, score_against: null },
    { id: "m4", team_id: "t-sem", fff_id: "4", kickoff: "2026-12-27T14:00:00.000Z", status: "live", score_for: 1, score_against: 0 },
    { id: "m5", team_id: "t-sem", fff_id: "5", kickoff: "2027-01-03T14:00:00.000Z", status: "cancelled", score_for: null, score_against: null },
    { id: "m6", team_id: "t-sem", fff_id: "6", kickoff: "2026-11-29T14:00:00.000Z", status: "played", score_for: 2, score_against: 2 },
    { id: "m7", team_id: "t-sem", fff_id: "7", kickoff: "2026-11-22T14:00:00.000Z", status: "played", score_for: 1, score_against: 0 },
  ];
  const us = "EXEMPLEVILLE AS";
  const releve = {
    cal: {
      [SEM]: [
        line("1", "SAM 13 DÉC 2026 - 15H00", us, SEM, "CALAIS FC", "x"), // inchangé
        line("2", "DIM 20 DÉC 2026 - 10H00", us, SEM, "MARCK AS", "x"), // horaire
        line("3", "DIM 06 DÉC 2026 - 15H00", "GUINES US", "x", us, SEM, "0-2"), // score
        line("4", "DIM 27 DÉC 2026 - 16H00", us, SEM, "VOISINVILLE", "x"), // en direct : intouchable
        line("5", "DIM 03 JAN 2027 - 15H00", us, SEM, "OYE", "x"), // annulé dans l'appli : reste annulé
        line("6", "DIM 29 NOV 2026 - 15H00", us, SEM, "AUDRUICQ", "x"), // joué dans l'appli, pas encore de score FFF
        line("7", "DIM 22 NOV 2026 - 15H00", us, SEM, "LUMBRES", "x", "", "R"), // joué dans l'appli : pas de retour en arrière
        line("8", "DIM 10 JAN 2027 - 15H00", "BOURBOURG", "x", us, SEM, "", "R"), // nouveau, reporté
        line("9", "DIM 10 JAN 2027 - 15H00", "EXEMPT", "", us, SEM),
      ],
      AUTRE: [line("99", "DIM 10 JAN 2027 - 15H00", "A", "AUTRE", "B", "y")],
    },
    std: {
      [SEM]: ["1\tEXEMPLEVILLE AS\t10\t8\t1\t1\t30\t8\t25", "2\tCALAIS FC\t10\t7\t1\t2\t20\t10\t22"],
      [U15]: [],
    },
  };
  const plan = buildPlan(releve, teams, db, [], "AS Exempleville");
  const by = Object.fromEntries(plan.changes.map((c) => [c.fffId, c]));
  assert.deepEqual(Object.keys(by).sort(), ["2", "3", "8"]);
  assert.equal(by["2"].timeChanged, true);
  assert.equal(by["2"].kickoff, "2026-12-20T09:00:00.000Z");
  assert.deepEqual([by["3"].status, by["3"].sf, by["3"].sa, by["3"].scoreChanged], ["played", 2, 0, true]);
  assert.deepEqual([by["8"].matchId, by["8"].status, by["8"].opponent, by["8"].isHome], [null, "postponed", "Bourbourg", false]);
  assert.deepEqual(plan.unknown, ["AUTRE"]);
  assert.equal(plan.standings.length, 1);
  assert.equal(plan.standings[0].diff.length, 2);
  assert.deepEqual(plan.standings[0].rows.map((r) => [r.team_name, r.is_club]), [["AS Exempleville", true], ["Calais FC", false]]);
  // Classement identique à celui de la base : rien à changer
  const same = buildPlan(releve, teams, db, plan.standings[0].rows.map(({ is_club, ...r }) => (void is_club, { team_id: "t-sem", ...r })), "AS Exempleville");
  assert.equal(same.standings.length, 0);
  // Équipe que le compte ne gère pas : ignorée
  assert.equal(buildPlan(releve, [teams[1]], db, [], "x").changes.length, 0);
});

test("FFF : le score officiel corrige celui de l'appli", () => {
  const db = [{ id: "m", team_id: "t-sem", fff_id: "1", kickoff: "2026-12-06T14:00:00.000Z", status: "played", score_for: 2, score_against: 1 }];
  const releve = { cal: { [SEM]: [line("1", "DIM 06 DÉC 2026 - 15H00", "EXEMPLEVILLE AS", SEM, "CALAIS FC", "x", "2-2")] }, std: {} };
  const [c] = buildPlan(releve, teams, db, [], "x").changes;
  assert.deepEqual([c.statusChanged, c.scoreChanged, c.sf, c.sa], [false, true, 2, 2]);
});

test("FFF : résumé de notification par équipe", () => {
  const c = (o) => ({ matchId: "m", timeChanged: false, statusChanged: false, status: "scheduled", ...o });
  assert.equal(
    teamSummary([c({ matchId: null }), c({ timeChanged: true }), c({ timeChanged: true }), c({ statusChanged: true, status: "postponed" })]),
    "1 nouveau match, 2 horaires modifiés, 1 match reporté",
  );
  // Reporté puis reprogrammé à une autre date : compté une seule fois
  assert.equal(teamSummary([c({ timeChanged: true, statusChanged: true, status: "scheduled" })]), "1 match reprogrammé");
});

test("FFF : bouton favori et ancre de retour", () => {
  const href = bookmarkletHref({ teams: [{ code: SEM, name: "Seniors" }], clubUrl: "https://epreuves.fff.fr/competition/club/1-x/", dest: "https://x.sifflo.app/admin/fff" });
  assert.ok(href.startsWith("javascript:"));
  const code = decodeURIComponent(href.slice(11));
  assert.ok(code.includes(`[["${SEM}","Seniors"]]`) && code.includes('"https://epreuves.fff.fr/competition/club/1-x"'));
  assert.doesNotThrow(() => new Function(code)); // JavaScript valide
  const payload = { v: 1, cal: { [SEM]: ["1|SAM 13 DÉC 2026 - 15H00|é"] }, std: {} };
  const b64 = Buffer.from(JSON.stringify(payload)).toString("base64url");
  assert.deepEqual(decodeHashPayload(`#fff=${b64}`), payload);
  assert.equal(decodeHashPayload("#autre"), null);
});
