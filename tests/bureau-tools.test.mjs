import { test } from "node:test";
import assert from "node:assert/strict";
import { DEADLINES, eventBudget, fillTemplate, kmAllowance, MESSAGE_TEMPLATES, simulateFees, taxReduction } from "../src/lib/bureau-tools.ts";

test("frais km : les trois tranches du barème et la majoration électrique", () => {
  assert.equal(kmAllowance(1000, 2), 636); // 5 CV, jusqu'à 5 000 km : d × 0,636
  assert.equal(kmAllowance(10000, 2), 4965); // de 5 001 à 20 000 km : d × 0,357 + 1 395
  assert.equal(kmAllowance(25000, 2), 10675); // au-delà : d × 0,427
  assert.equal(kmAllowance(100, 0, true), 63.48); // 3 CV électrique : 52,90 × 1,2
  assert.equal(kmAllowance(-5, 9), 0); // saisie négative ignorée, puissance bornée
  assert.equal(taxReduction(100), 66);
});

test("simulateur de tarifs : total, fratrie, moyenne", () => {
  const r = simulateFees([{ label: "U11", players: 40, rate: 90 }, { label: "Seniors", players: 30, rate: 120 }], 8, 20);
  assert.deepEqual(r, { players: 70, gross: 7200, reduction: 160, total: 7040, average: 100.57 });
  assert.equal(simulateFees([], 3, 50).total, 0); // jamais négatif
});

test("budget d'événement : résultat et seuil de rentabilité", () => {
  const r = eventBudget({ fixed: 600, costPerHead: 8, price: 15, extraPerHead: 3, people: 80 });
  assert.equal(r.result, 80 * 18 - (600 + 80 * 8));
  assert.equal(r.breakEven, 60); // 600 / (15 + 3 − 8)
  assert.equal(eventBudget({ fixed: 100, costPerHead: 10, price: 8, extraPerHead: 0, people: 10 }).breakEven, null);
});

test("messages : variables remplies, champ vide signalé", () => {
  assert.equal(fillTemplate("Le {club} joue {quand}", { club: "FC Test", quand: " " }), "Le FC Test joue [quand]");
  for (const t of MESSAGE_TEMPLATES) {
    const keys = [...t.text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]);
    const known = new Set(["club", "saison", "lien", ...t.fields.map((f) => f.key)]);
    assert.deepEqual(keys.filter((k) => !known.has(k)), [], t.id);
  }
});

test("calendrier : identifiants uniques et mois valides", () => {
  assert.equal(new Set(DEADLINES.map((d) => d.id)).size, DEADLINES.length);
  assert.ok(DEADLINES.every((d) => d.month >= 1 && d.month <= 12));
});
