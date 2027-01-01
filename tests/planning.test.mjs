import { test } from "node:test";
import assert from "node:assert/strict";
import { placeKey, mondayOf, weekDays, plannedFromSlots, findConflicts, places } from "../src/lib/planning.ts";
import { ledgerTotals } from "../src/lib/ledger.ts";

const b = (id, place, day, start, end, extra = {}) => ({ id, kind: "training", team: "U13", label: "Entraînement", place, day, start, end, ...extra });

test("planning : un même terrain malgré la casse, les accents et les espaces", () => {
  assert.equal(placeKey("Terrain  d'Honneur"), placeKey("terrain d’honneur"));
  assert.equal(placeKey("Synthétique"), "synthetique");
  assert.equal(placeKey(null), "");
});

test("planning : semaine du lundi au dimanche", () => {
  assert.equal(mondayOf("2026-11-14"), "2026-11-09"); // samedi
  assert.equal(mondayOf("2026-11-15"), "2026-11-09"); // dimanche
  assert.equal(mondayOf("2026-11-16"), "2026-11-16"); // lundi
  assert.deepEqual(weekDays("2026-12-28").slice(-3), ["2027-01-01", "2027-01-02", "2027-01-03"]);
});

test("planning : conflits sur le même terrain le même jour seulement", () => {
  const list = [
    b("a", "Terrain A", "2026-11-11", "17:00", "18:30"),
    b("b", "terrain a", "2026-11-11", "18:00", "19:30"), // chevauche a
    b("c", "Terrain A", "2026-11-11", "19:30", "21:00"), // commence à la fin de b : pas de conflit
    b("d", "Terrain B", "2026-11-11", "17:00", "18:30"), // autre terrain
    b("e", "Terrain A", "2026-11-12", "17:00", "18:30"), // autre jour
    b("f", "", "2026-11-11", "17:00", "18:30"), // lieu non précisé
    b("g", "Terrain A", "2026-11-11", "17:30", "18:00", { tbc: true }), // horaire à confirmer
  ];
  const { ids, pairs } = findConflicts(list);
  assert.deepEqual([...ids].sort(), ["a", "b"]);
  assert.equal(pairs.length, 1);
});

test("planning : trois créneaux qui se chevauchent donnent trois paires", () => {
  const { ids, pairs } = findConflicts([b("a", "T", "2026-11-11", "10:00", "12:00"), b("b", "T", "2026-11-11", "10:30", "11:00"), b("c", "T", "2026-11-11", "10:45", "13:00")]);
  assert.equal(ids.size, 3);
  assert.equal(pairs.length, 3);
});

test("planning : séances prévues par les créneaux, sans doublon ni passé", () => {
  const slots = [
    { id: "s1", team_id: "t1", team: "U13", weekday: 3, start_time: "17:00:00", end_time: "18:30:00", place: "Terrain A" }, // mercredi
    { id: "s2", team_id: "t2", team: "S1", weekday: 5, start_time: "19:00:00", end_time: "20:30:00", place: null }, // vendredi
  ];
  const days = weekDays("2026-11-09");
  const none = plannedFromSlots(slots, days, new Set(), "2026-11-09");
  assert.deepEqual(none.map((x) => [x.team, x.day, x.start, x.end, x.place, x.planned]), [
    ["U13", "2026-11-11", "17:00", "18:30", "Terrain A", true],
    ["S1", "2026-11-13", "19:00", "20:30", "", true],
  ]);
  // La séance du mercredi existe déjà (ou a été annulée) : elle n'est pas prévue une seconde fois
  assert.equal(plannedFromSlots(slots, days, new Set(["t1|2026-11-11|17:00"]), "2026-11-09").length, 1);
  // Jeudi : le mercredi est passé
  assert.deepEqual(plannedFromSlots(slots, days, new Set(), "2026-11-12").map((x) => x.team), ["S1"]);
});

test("planning : lieux triés, « non précisé » en dernier", () => {
  const list = [b("a", "", "2026-11-11", "10:00", "11:00"), b("b", "Synthétique", "2026-11-11", "10:00", "11:00"), b("c", "Honneur", "2026-11-11", "10:00", "11:00"), b("d", "honneur", "2026-11-12", "10:00", "11:00")];
  assert.deepEqual(places(list).map((p) => p.name), ["Honneur", "Synthétique", ""]);
});

test("trésorerie : totaux et catégories, sans erreur d'arrondi", () => {
  const t = ledgerTotals([
    { direction: "recette", category: "buvette", amount: "0.10" },
    { direction: "recette", category: "buvette", amount: 0.2 },
    { direction: "depense", category: "buvette", amount: 0.05 },
    { direction: "depense", category: "arbitrage", amount: "42.00" },
    { direction: "recette", category: "subvention", amount: 500 },
  ]);
  assert.equal(t.income, 500.3);
  assert.equal(t.expense, 42.05);
  assert.equal(t.balance, 458.25);
  assert.deepEqual(t.categories.map((c) => c.category), ["subvention", "arbitrage", "buvette"]);
  assert.deepEqual(t.categories[2], { category: "buvette", income: 0.3, expense: 0.05, balance: 0.25 });
  assert.deepEqual(ledgerTotals([]), { income: 0, expense: 0, balance: 0, categories: [] });
});
