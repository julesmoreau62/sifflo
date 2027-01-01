import { test } from "node:test";
import assert from "node:assert/strict";
import { convocationStats, awaitingAnswers, volunteerGroups } from "../src/lib/dashboard.ts";

const conv = (team_id, match_id, kickoff, responses) => ({ team_id, match_id, label: match_id, kickoff, responses });

test("taux de réponse par équipe", () => {
  const s = convocationStats([
    conv("u11", "m1", "2026-11-01T14:00:00Z", ["present", "absent", "pending", "present"]),
    conv("u11", "m2", "2026-11-08T14:00:00Z", ["pending", "present"]),
    conv("s1", "m3", "2026-11-08T15:00:00Z", ["present"]),
  ]);
  assert.deepEqual(s.get("u11"), { team_id: "u11", convoked: 6, answered: 4, present: 3, pending: 2, rate: 67 });
  assert.equal(s.get("s1").rate, 100);
});

test("matchs à venir en attente de réponses, les plus proches d'abord", () => {
  const now = Date.parse("2026-11-05T00:00:00Z");
  const r = awaitingAnswers([
    conv("u11", "passé", "2026-11-01T14:00:00Z", ["pending"]),
    conv("u11", "loin", "2026-11-15T14:00:00Z", ["pending", "present"]),
    conv("u11", "complet", "2026-11-07T14:00:00Z", ["present"]),
    conv("s1", "proche", "2026-11-08T15:00:00Z", ["pending", "pending", "absent"]),
  ], now);
  assert.deepEqual(r.map((x) => [x.match_id, x.pending, x.total]), [["proche", 2, 3], ["loin", 1, 2]]);
});

test("bénévoles regroupés par événement, inscrits en surnombre non comptés", () => {
  const g = volunteerGroups([
    { id: "a", title: "Buvette", starts_at: "2026-12-05T18:00:00Z", needed: 3, signed: 1, group: { key: "loto", label: "Loto", date: "2026-12-05T18:00:00Z" } },
    { id: "b", title: "Caisse", starts_at: "2026-12-05T18:00:00Z", needed: 1, signed: 2, group: { key: "loto", label: "Loto", date: "2026-12-05T18:00:00Z" } },
    { id: "c", title: "Table de marque", starts_at: "2026-11-08T14:00:00Z", needed: 1, signed: 0, group: { key: "m1", label: "S1 – Voisins", date: "2026-11-08T14:00:00Z" } },
  ]);
  assert.deepEqual(g.map((x) => [x.key, x.needed, x.signed, x.missing]), [["m1", 1, 0, 1], ["loto", 4, 2, 2]]);
});
