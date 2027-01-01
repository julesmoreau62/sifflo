import { test } from "node:test";
import assert from "node:assert/strict";
import { cardStats, isAdult, seasonOf, careerBySeason, cardBadges, cardStreaks, highlightStreaks } from "../src/lib/player-card.ts";

const base = { opponent: "X", is_home: true, score_for: 1, score_against: 0, team: "S1", total: 90, subs: [], events: [], motm: false, selected: true, assists: 0 };

test("carte : titulaire remplacé, buteur, homme du match", () => {
  const s = cardStats({
    id: "k",
    matches: [
      { ...base, id: "1", kickoff: "2026-10-01", role: "starter", subs: [{ minute: 60, player_out: "k", player_in: "t" }], events: [{ kind: "goal", side: "club", minute: 12 }, { kind: "yellow", side: "club", minute: 40 }], motm: true },
      { ...base, id: "2", kickoff: "2026-10-08", role: "sub", subs: [{ minute: 70, player_out: "a", player_in: "k" }] },
      { ...base, id: "3", kickoff: "2026-10-15", role: "sub" },
    ],
  });
  assert.equal(s.selections, 3);
  assert.equal(s.played, 2, "resté sur le banc = pas joué");
  assert.equal(s.starts, 1);
  assert.equal(s.minutes, 60 + 20);
  assert.equal(s.playRate, Math.round((100 * 80) / 270));
  assert.equal(s.goals, 1);
  assert.equal(s.yellow, 1);
  assert.equal(s.motm, 1);
  assert.deepEqual(s.lines.map((l) => l.minutes), [60, 20, 0]);
});

test("carte : expulsé, CSC non compté, match sans composition", () => {
  const s = cardStats({
    id: "k",
    matches: [
      { ...base, id: "1", kickoff: "2026-10-01", role: "starter", events: [{ kind: "red", side: "club", minute: 30 }, { kind: "own_goal", side: "opp", minute: 10 }] },
      { ...base, id: "2", kickoff: "2026-10-08", role: null, events: [{ kind: "penalty_goal", side: "club", minute: 50 }] },
      { ...base, id: "3", kickoff: "2026-10-15", role: null, selected: false },
    ],
  });
  assert.equal(s.minutes, 30);
  assert.equal(s.red, 1);
  assert.equal(s.goals, 1);
  assert.equal(s.played, 2);
  assert.equal(s.selections, 2);
  assert.equal(s.playRate, 33);
  assert.equal(s.lines[1].minutes, null);
});

test("majorité : au jour près, comme is_minor() dans la base", () => {
  const today = new Date("2026-11-10T08:00:00Z");
  assert.equal(isAdult("2008-11-10", today), true, "18 ans aujourd'hui");
  assert.equal(isAdult("2008-11-11", today), false, "18 ans demain");
  assert.equal(isAdult(null, today), false, "sans date de naissance : mineur");
  // Né un 29 février : majeur le 1er mars les années non bissextiles (current_date - 18 ans donne le 28)
  assert.equal(isAdult("2008-02-29", new Date("2026-02-28T08:00:00Z")), false);
  assert.equal(isAdult("2008-02-29", new Date("2026-03-01T08:00:00Z")), true);
});

test("saisons : coupure au 1er juillet, la plus récente d'abord", () => {
  assert.equal(seasonOf("2026-06-30T21:00:00Z"), "2025-2026");
  assert.equal(seasonOf("2026-07-01T00:00:00Z"), "2026-2027");
  const c = careerBySeason({
    id: "k",
    matches: [
      { ...base, id: "1", kickoff: "2026-10-01", role: null, events: [{ kind: "goal", side: "club", minute: 5 }] },
      { ...base, id: "2", kickoff: "2026-03-01", role: null, team: "S2", events: [{ kind: "goal", side: "club", minute: 5 }] },
      { ...base, id: "3", kickoff: "2025-09-01", role: null, events: [] },
    ],
  });
  assert.deepEqual(c.map((l) => l.season), ["2026-2027", "2025-2026"]);
  assert.deepEqual(c[1].teams, ["S2", "S1"]);
  assert.equal(c[1].stats.selections, 2);
  assert.equal(c[1].stats.goals, 1);
});

test("badges : paliers, doublés comptés, triplé, fair-play, fidélité", () => {
  const goal = { kind: "goal", side: "club", minute: 5 };
  const goalsIn = { 0: 3, 1: 2, 2: 2, 3: 1 };
  const matches = Array.from({ length: 12 }, (_, i) => ({ ...base, id: String(i), kickoff: "2026-10-01", role: "starter", events: Array(goalsIn[i] ?? 0).fill(goal) }));
  const s = cardStats({ id: "k", matches });
  assert.equal(s.doubles, 2, "matchs à exactement 2 buts");
  assert.equal(s.triples, 1);
  const show = (b) => b.map((x) => `${x.label}/${x.tier}${x.count ? "×" + x.count : ""}`);
  assert.deepEqual(show(cardBadges({ id: "k", matches, joined_year: 2015 }, new Date("2026-11-12"))), [
    "10 matchs/1", "Premier but/1", "Doublé/1×2", "Triplé/2×1", "Série de 3/1", "Fair-play/1", "Fidèle 10 ans/2",
  ]);
  matches[4].events = [{ kind: "yellow", side: "club", minute: 50 }];
  matches[4].motm = true;
  assert.deepEqual(show(cardBadges({ id: "k", matches, joined_year: 2024 })), ["10 matchs/1", "Premier but/1", "Doublé/1×2", "Triplé/2×1", "Homme du match/1×1", "Série de 3/1"]);
  assert.deepEqual(cardBadges({ id: "k", matches: [], joined_year: null }), []);
});

test("badges : passage à l'argent et à l'or", () => {
  const goal = { kind: "goal", side: "club", minute: 5 };
  const matches = Array.from({ length: 60 }, (_, i) => ({ ...base, id: String(i), kickoff: "2026-10-01", role: "starter", events: i < 5 ? [goal, goal] : i < 8 ? [goal, goal, goal] : [] }));
  const byId = Object.fromEntries(cardBadges({ id: "k", matches, joined_year: null }).map((b) => [b.id, b]));
  assert.equal(byId.matchs.label, "50 matchs");
  assert.equal(byId.matchs.tier, 2);
  assert.equal(byId.buts.label, "10 buts", "19 buts");
  assert.equal(byId.doubles.tier, 2, "5 doublés");
  assert.equal(byId.triples.tier, 3, "3 triplés");
});

test("passes décisives : comptées, un match avec une seule passe compte comme joué, badges", () => {
  const s = cardStats({
    id: "k",
    matches: [
      { ...base, id: "1", kickoff: "2026-10-01", role: null, assists: 2 },
      { ...base, id: "2", kickoff: "2026-10-08", role: null, selected: false, assists: 1 },
    ],
  });
  assert.equal(s.assists, 3);
  assert.equal(s.played, 2);
  assert.deepEqual(s.lines.map((l) => l.assists), [2, 1]);
  const many = Array.from({ length: 30 }, (_, i) => ({ ...base, id: String(i), kickoff: "2026-10-01", role: "starter", assists: 1 }));
  const b = cardBadges({ id: "k", matches: many, joined_year: null }).find((x) => x.id === "passes");
  assert.equal(b.label, "25 passes");
  assert.equal(b.tier, 2);
  assert.equal(b.detail, "30 passes décisives");
});

test("gardiens : matchs au but, clean sheets, buts encaissés, badge", () => {
  const keeper = { ...base, role: "starter", slot: 0 };
  const s = cardStats({
    id: "k",
    matches: [
      { ...keeper, id: "1", kickoff: "2026-10-01", score_against: 0 },
      { ...keeper, id: "2", kickoff: "2026-10-08", score_against: 2 },
      { ...keeper, id: "3", kickoff: "2026-10-15", score_against: 0, subs: [{ minute: 60, player_out: "k", player_in: "t" }] },
      { ...base, id: "4", kickoff: "2026-10-22", role: "starter", slot: 5, score_against: 0 },
      { ...base, id: "5", kickoff: "2026-10-29", role: "sub", score_against: 0, subs: [{ minute: 70, player_out: "g", player_in: "k" }] },
    ],
  });
  assert.equal(s.keeperMatches, 3, "titulaire au poste de gardien seulement");
  assert.equal(s.cleanSheets, 2, "remplacé à la 60e mais l'équipe n'a rien encaissé : compté");
  assert.equal(s.conceded, 2);
  const b = cardBadges({ id: "k", matches: Array.from({ length: 5 }, (_, i) => ({ ...keeper, id: String(i), kickoff: "2026-10-01", score_against: 0 })), joined_year: null });
  const wall = b.find((x) => x.id === "clean-sheets");
  assert.equal(wall.tier, 2);
  assert.equal(wall.count, 5);
  assert.equal(wall.detail, "5 matchs sans encaisser");
});

test("séries : en cours et record, matchs non joués ignorés", () => {
  const goal = [{ kind: "goal", side: "club", minute: 5 }];
  const m = (id, day, o = {}) => ({ ...base, id, kickoff: `2026-09-${day}T15:00:00Z`, role: "starter", ...o });
  const matches = [
    m("1", "01", { events: goal }),
    m("2", "06", { events: goal }),
    m("3", "10", { events: goal, score_for: 1, score_against: 1 }),
    m("4", "13", { score_for: 0, score_against: 2 }), // défaite, pas de but : séries cassées
    m("5", "17", { events: goal }),
    m("6", "20", { role: "sub", events: [] }), // resté sur le banc : ignoré
    m("7", "24", { assists: 1 }),
    m("8", "27", { events: goal }),
  ].reverse(); // la base les renvoie du plus récent au plus ancien
  const { current, best } = cardStreaks({ id: "k", matches });
  assert.deepEqual(best, { scoring: 3, decisive: 3, unbeaten: 3, cleanSheets: 0 });
  assert.deepEqual(current, { scoring: 1, decisive: 3, unbeaten: 3, cleanSheets: 0 });
  assert.deepEqual(highlightStreaks(current), ["Décisif depuis 3 matchs", "Invaincu depuis 3 matchs"]);
  const b = cardBadges({ id: "k", matches, joined_year: null }).find((x) => x.id === "serie");
  assert.equal(b.label, "Série de 3");
  assert.equal(b.tier, 1);
});

test("séries : clean sheets de suite pour le gardien titulaire", () => {
  const k = (id, day, against) => ({ ...base, id, kickoff: `2026-10-${day}`, role: "starter", slot: 0, score_against: against });
  const { current, best } = cardStreaks({ id: "k", matches: [k("1", "01", 0), k("2", "08", 1), k("3", "15", 0), k("4", "22", 0)] });
  assert.equal(current.cleanSheets, 2);
  assert.equal(best.cleanSheets, 2);
  assert.deepEqual(highlightStreaks(current), ["2 clean sheets de suite", "Invaincu depuis 4 matchs"]);
});
