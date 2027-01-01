import { test } from "node:test";
import assert from "node:assert/strict";
import { ctr, monthLabel } from "../src/lib/report-format.ts";

test("bilan partenaire : taux de clic et nom du mois", () => {
  assert.equal(ctr(0, 0), "—");
  assert.equal(ctr(1000, 24), "2,4 %");
  assert.equal(monthLabel("2026-11"), "novembre 2026");
});
