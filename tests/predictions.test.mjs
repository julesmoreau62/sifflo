import { test } from "node:test";
import assert from "node:assert/strict";
import { predictionPoints, pointsLabel, trendShares, closesIn, myTally, resultMessage, streaks, predictionBadges } from "../src/lib/predictions.ts";

test("pronostics : 3 points le score exact, 1 le bon résultat, 0 sinon", () => {
  assert.equal(predictionPoints(2, 1, 2, 1), 3);
  assert.equal(predictionPoints(1, 0, 3, 1), 1); // victoire annoncée, autre score
  assert.equal(predictionPoints(2, 2, 0, 0), 1); // nul annoncé, autre score
  assert.equal(predictionPoints(0, 2, 1, 4), 1); // défaite annoncée
  assert.equal(predictionPoints(1, 0, 0, 1), 0);
  assert.equal(predictionPoints(1, 1, 2, 1), 0);
  assert.equal(pointsLabel(3), "Score exact · 3 pts");
  assert.equal(pointsLabel(1), "Bon résultat · 1 pt");
  assert.equal(pointsLabel(0), "Raté · 0 pt");
});

test("pronostics : tendance en pourcentages qui totalisent 100", () => {
  assert.deepEqual(trendShares({ total: 3, wins: 1, draws: 1, losses: 1 }), { wins: 33, draws: 33, losses: 34 });
  assert.deepEqual(trendShares({ total: 4, wins: 3, draws: 0, losses: 1 }), { wins: 75, draws: 0, losses: 25 });
  assert.deepEqual(trendShares({ total: 0, wins: 0, draws: 0, losses: 0 }), { wins: 0, draws: 0, losses: 0 });
});

test("pronostics : délai de fermeture affiché seulement quand il presse", () => {
  const now = Date.UTC(2026, 10, 26, 12, 0);
  const at = (min) => now + min * 60000;
  assert.equal(closesIn(at(25), now), "Ferme dans 25 min");
  assert.equal(closesIn(at(0.5), now), "Ferme dans 1 min");
  assert.equal(closesIn(at(185), now), "Ferme dans 3 h");
  assert.equal(closesIn(at(30 * 60), now), "Ferme demain");
  assert.equal(closesIn(at(49 * 60), now), null);
  assert.equal(closesIn(at(-5), now), null);
  assert.equal(closesIn(at(90), now, true), null); // heure à confirmer
});

test("pronostics : bilan de mes pronostics joués", () => {
  assert.deepEqual(myTally([3, 1, 0, 1, 3]), { points: 8, exact: 2, result: 2, missed: 1 });
  assert.deepEqual(myTally([]), { points: 0, exact: 0, result: 0, missed: 0 });
});

test("pronostics : message d'après-match", () => {
  assert.equal(resultMessage(3, 1, 37), "Score exact ! +3 pts · tu es 1er sur 37");
  assert.equal(resultMessage(3, 1, 37, 2), "Buteur trouvé ! +2 pts, score exact +3 · tu es 1er sur 37");
  assert.equal(resultMessage(0, 9, 37, 2), "Buteur trouvé ! +2 pts, score raté · tu es 9e sur 37");
  assert.equal(resultMessage(1, 4, 37), "Bon résultat : +1 pt · tu es 4e sur 37");
  assert.match(resultMessage(0, 12, 37), /^Raté cette fois · tu es 12e sur 37/);
});

test("pronostics : séries en cours et record", () => {
  assert.deepEqual(streaks([]), { current: 0, best: 0 });
  assert.deepEqual(streaks([1, 3, 0, 1, 1, 1, 0, 3]), { current: 1, best: 3 });
  assert.deepEqual(streaks([1, 1]), { current: 2, best: 2 });
});

test("pronostics : badges, palier le plus haut seulement", () => {
  assert.deepEqual(predictionBadges([]), []);
  assert.deepEqual(predictionBadges([3, 0]).map((b) => b.label), ["Premier score exact"]);
  assert.deepEqual(predictionBadges([3, 3, 3, 1, 1]).map((b) => b.label), ["Sniper", "Série de 5"]);
  assert.deepEqual(predictionBadges(Array(10).fill(0)).map((b) => b.label), ["Fidèle"]);
  assert.deepEqual(predictionBadges([1, 1, 1, ...Array(22).fill(0)]).map((b) => b.label), ["Série de 3", "Pilier"]);
});
