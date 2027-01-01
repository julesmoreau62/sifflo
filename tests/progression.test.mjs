import { test } from "node:test";
import assert from "node:assert/strict";
import { feedbackSummary, goalTrend, skillLevel, ALL_SKILLS, SKILL_IDS } from "../src/lib/progression.ts";

test("objectifs : dernière note et évolution", () => {
  assert.deepEqual(goalTrend([]), { last: null, delta: null, points: [] });
  const t = goalTrend([
    { rating: 4, by_staff: true, created_at: "2026-11-20T10:00:00Z" },
    { rating: 2, by_staff: false, created_at: "2026-10-01T10:00:00Z" },
  ]);
  assert.deepEqual(t, { last: 4, delta: 2, points: [2, 4] });
});

test("ressenti : moyennes et alertes", () => {
  assert.equal(feedbackSummary([]), null);
  const s = feedbackSummary([
    { feeling: 4, fatigue: 4, pain: true, updated_at: "2026-11-22" },
    { feeling: 3, fatigue: 5, pain: false, updated_at: "2026-11-15" },
    { feeling: 2, fatigue: 4, pain: true, updated_at: "2026-11-08" },
  ]);
  assert.equal(s.feeling, 3);
  assert.equal(s.fatigue, 4.3);
  assert.deepEqual(s.alerts, ["Douleur signalée plusieurs fois", "Très fatigué depuis 3 matchs"]);
  assert.deepEqual(feedbackSummary([{ feeling: 5, fatigue: 1, pain: true, updated_at: "2026-11-22" }]).alerts, ["Douleur au dernier match"]);
});

test("compétences : identifiants valides pour la base, niveaux du diplôme", () => {
  assert.equal(SKILL_IDS.size, ALL_SKILLS.length);
  for (const id of SKILL_IDS) assert.match(id, /^[a-z0-9-]{2,40}$/);
  assert.equal(skillLevel(0).label, "En route");
  assert.equal(skillLevel(ALL_SKILLS.length).label, "Or");
  assert.equal(skillLevel(5, 10).label, "Bronze");
  assert.equal(skillLevel(6, 10).label, "Argent");
});
