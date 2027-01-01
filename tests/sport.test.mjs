import { test } from "node:test";
import assert from "node:assert/strict";
import { minutesPlayed, seasonPlayingTime, spots, starterCount, subMinute, onField, defaultFormation, tracksFairPlay, fairPlayAlerts } from "../src/lib/lineup.ts";
import { disciplineByPlayer } from "../src/lib/discipline.ts";

test("schéma : gardien + lignes, places numérotées", () => {
  assert.equal(starterCount("4-4-2"), 11);
  assert.equal(starterCount("2-3-2"), 8);
  const s = spots("2-3-2");
  assert.deepEqual(s.map((x) => x.slot), [0, 1, 2, 3, 4, 5, 6, 7]);
  assert.equal(s[0].label, "G");
  assert.ok(s[1].y > s[7].y, "la défense est sous l'attaque");
});

test("système par défaut : à 8 jusqu'aux U13", () => {
  assert.equal(defaultFormation({ short_name: "U11" }), "2-3-2");
  assert.equal(defaultFormation({ short_name: "S1", category: "Seniors D3" }), "4-4-2");
  assert.equal(defaultFormation({ short_name: "U15" }), "4-4-2");
});

test("temps de jeu : titulaire remplacé, remplaçant entré", () => {
  const m = minutesPlayed(["a", "b"], [{ minute: 30, player_out: "a", player_in: "c" }], [], 60);
  assert.equal(m.get("a"), 30);
  assert.equal(m.get("b"), 60);
  assert.equal(m.get("c"), 30);
});

test("temps de jeu : changements volants (sort puis revient)", () => {
  const subs = [
    { minute: 10, player_out: "a", player_in: "c" },
    { minute: 20, player_out: "c", player_in: "a" },
  ];
  const m = minutesPlayed(["a"], subs, [], 50);
  assert.equal(m.get("a"), 40);
  assert.equal(m.get("c"), 10);
});

test("temps de jeu : un carton rouge fait sortir", () => {
  const m = minutesPlayed(["a", "b"], [], [{ minute: 70, player_id: "b" }], 90);
  assert.equal(m.get("b"), 70);
  assert.equal(m.get("a"), 90);
  assert.deepEqual([...onField(["a", "b"], [], [{ minute: 70, player_id: "b" }])], ["a"]);
});

test("temps de jeu : remplaçant resté sur le banc = 0 et non compté comme match joué", () => {
  const season = seasonPlayingTime([
    { total: 60, lineup: [{ player_id: "a", role: "starter" }, { player_id: "z", role: "sub" }], subs: [], exits: [] },
    { total: 60, lineup: [{ player_id: "a", role: "starter" }, { player_id: "z", role: "sub" }], subs: [{ minute: 40, player_out: "a", player_in: "z" }], exits: [] },
  ]);
  assert.deepEqual(season.get("a"), { player_id: "a", matches: 2, starts: 2, minutes: 100, squadMinutes: 120 });
  assert.deepEqual(season.get("z"), { player_id: "z", matches: 1, starts: 0, minutes: 20, squadMinutes: 120 });
});

test("minute d'un changement : bornée à la période en cours", () => {
  assert.equal(subMinute(47, 1, 45), 45);
  assert.equal(subMinute(null, 2, 45), 45);
  assert.equal(subMinute(95, 3, 45), 90);
  assert.equal(subMinute(60, 3, 45), 60);
});

const card = (player_id, kind, match_id, kickoff, team_id = "s1") => ({ player_id, kind, match_id, kickoff, team_id });

test("suspension : carton rouge en attente tant que l'équipe n'a pas rejoué", () => {
  const cards = [card("k", "red", "m1", "2026-10-04T13:00:00Z")];
  assert.match(disciplineByPlayer(cards, []).get("k").suspended, /carton rouge/);
  assert.equal(disciplineByPlayer(cards, [{ team_id: "s1", kickoff: "2026-10-11T13:00:00Z" }]).get("k").suspended, null);
  // Un match d'une autre équipe ne purge pas
  assert.ok(disciplineByPlayer(cards, [{ team_id: "s2", kickoff: "2026-10-11T13:00:00Z" }]).get("k").suspended);
});

test("suspension : deux jaunes dans le même match = expulsion", () => {
  const cards = [card("k", "yellow", "m1", "2026-10-04T13:00:00Z"), card("k", "yellow", "m1", "2026-10-04T13:00:00Z")];
  const d = disciplineByPlayer(cards, [], Date.parse("2026-10-05"));
  assert.match(d.get("k").suspended, /expulsion/);
  assert.equal(d.get("k").yellows, 0);
});

test("suspension : trois avertissements en trois mois, puis le compteur repart", () => {
  const now = Date.parse("2026-11-20");
  const cards = [
    card("k", "yellow", "m1", "2026-09-06T13:00:00Z"),
    card("k", "yellow", "m2", "2026-10-04T13:00:00Z"),
  ];
  let d = disciplineByPlayer(cards, [], now).get("k");
  assert.equal(d.suspended, null);
  assert.equal(d.yellows, 2);
  cards.push(card("k", "yellow", "m3", "2026-11-15T13:00:00Z"));
  d = disciplineByPlayer(cards, [], now).get("k");
  assert.match(d.suspended, /trois avertissements/);
  assert.equal(d.yellows, 0);
});

test("suspension : des avertissements trop espacés ne s'additionnent pas", () => {
  const cards = [
    card("k", "yellow", "m1", "2026-08-30T13:00:00Z"),
    card("k", "yellow", "m2", "2026-10-04T13:00:00Z"),
    card("k", "yellow", "m3", "2026-12-06T13:00:00Z"),
  ];
  const d = disciplineByPlayer(cards, [], Date.parse("2026-12-07")).get("k");
  assert.equal(d.suspended, null);
  assert.equal(d.yellows, 2);
});

test("équité du temps de jeu : suivie jusqu'aux U13", () => {
  assert.equal(tracksFairPlay({ short_name: "U11" }), true);
  assert.equal(tracksFairPlay({ category: "U13 plateaux" }), true);
  assert.equal(tracksFairPlay({ short_name: "U16" }), false);
  assert.equal(tracksFairPlay({ short_name: "S1", category: "Seniors" }), false);
});

test("équité : remplaçants sous la moitié, dernière minute pour entrer", () => {
  // 2 × 25 min : moitié = 25'
  const bench = [
    { id: "a", name: "Lucas M.", minutes: 0 },
    { id: "b", name: "Emma D.", minutes: 20 },
    { id: "c", name: "Noé P.", minutes: 25 },
  ];
  const at30 = fairPlayAlerts(bench, 30, 50);
  assert.deepEqual(at30.map((a) => [a.id, a.latest, a.late]), [["a", 25, true], ["b", 45, false]]);
  assert.deepEqual(fairPlayAlerts(bench, 10, 50).map((a) => a.late), [false, false]);
});
