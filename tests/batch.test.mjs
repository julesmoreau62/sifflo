import { test } from "node:test";
import assert from "node:assert/strict";
import { batches, selectIn, IN_BATCH } from "../src/lib/batch.ts";

test("paquets : découpe sans perte ni doublon", () => {
  const list = Array.from({ length: 701 }, (_, i) => i);
  const parts = batches(list);
  assert.equal(parts.length, Math.ceil(701 / IN_BATCH));
  assert.ok(parts.every((p) => p.length <= IN_BATCH));
  assert.deepEqual(parts.flat(), list);
  assert.deepEqual(batches([]), []);
});

test("paquets : lignes réunies, première erreur renvoyée", async () => {
  const ok = await selectIn([1, 2, 3], async (part) => ({ data: part.map((x) => ({ x })), error: null }));
  assert.deepEqual(ok, { data: [{ x: 1 }, { x: 2 }, { x: 3 }], error: null });
  const ko = await selectIn(Array.from({ length: 400 }, (_, i) => i), async (part) =>
    part[0] === IN_BATCH ? { data: null, error: { message: "refus" } } : { data: part, error: null });
  assert.equal(ko.error?.message, "refus");
});
