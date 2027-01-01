import { test } from "node:test";
import assert from "node:assert/strict";
import { rotateDuties } from "../src/lib/duties.ts";

test("tours de rôle : chacun son tour dans l'ordre de l'effectif", () => {
  assert.deepEqual(rotateDuties(["a", "b", "c"], null, 4), ["a", "b", "c", "a"]);
});

test("tours de rôle : reprend après la dernière famille chargée", () => {
  assert.deepEqual(rotateDuties(["a", "b", "c"], "b", 2), ["c", "a"]);
});

test("tours de rôle : dernière famille partie de l'équipe, on repart du début", () => {
  assert.deepEqual(rotateDuties(["a", "b"], "z", 3), ["a", "b", "a"]);
});

test("tours de rôle : effectif vide ou aucun match", () => {
  assert.deepEqual(rotateDuties([], null, 3), []);
  assert.deepEqual(rotateDuties(["a"], null, 0), []);
});
