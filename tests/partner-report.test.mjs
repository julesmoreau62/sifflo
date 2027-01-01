import { test } from "node:test";
import assert from "node:assert/strict";
import { periodStart, summarize } from "../src/lib/partner-report.ts";

test("bilan partenaire : totaux, emplacements dans l'ordre, mois du plus récent", () => {
  const s = summarize([
    { day: "2026-10-04", placement: "match", views: 30, clicks: 0 },
    { day: "2026-11-02", placement: "accueil", views: 120, clicks: 0 },
    { day: "2026-11-03", placement: "fiche", views: 4, clicks: 2 },
    { day: "2026-11-05", placement: "accueil", views: 60, clicks: 0 },
  ]);
  assert.equal(s.views, 214);
  assert.equal(s.clicks, 2);
  assert.deepEqual(s.placements.map((p) => [p.key, p.views]), [["accueil", 180], ["match", 30], ["fiche", 4]]);
  assert.deepEqual(s.months, [{ month: "2026-11", views: 184, clicks: 2 }, { month: "2026-10", views: 30, clicks: 0 }]);
});

test("bilan partenaire : rien compté", () => {
  assert.deepEqual(summarize([]), { views: 0, clicks: 0, placements: [], months: [] });
});

test("bilan partenaire : période", () => {
  assert.equal(periodStart("saison", "2026-2027", "2026-11-30"), "2026-07-01");
  assert.equal(periodStart("mois", "2026-2027", "2026-11-30"), "2026-11-01");
  assert.equal(periodStart("mois", "2026-2027", "2026-03-01"), "2026-01-31");
});
