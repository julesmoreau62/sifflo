import { test } from "node:test";
import assert from "node:assert/strict";
import { engagementSummary, levelOf, levelsFor, mondayOf, recapMessage, weeklyStreak, SUPPORTER_SCALE } from "../src/lib/engagement.ts";

test("niveaux : paliers et avancement", () => {
  assert.equal(levelOf(0).level.name, "Rookie");
  assert.equal(levelOf(49).level.name, "Rookie");
  assert.equal(levelOf(50).level.name, "Espoir");
  assert.deepEqual([levelOf(100).pct, levelOf(100).toNext, levelOf(100).next.name], [50, 50, "Titulaire"]);
  assert.equal(levelOf(5000).level.name, "Légende");
  assert.equal(levelOf(5000).next, null);
});

test("semaines : lundi de la semaine", () => {
  assert.equal(mondayOf("2026-11-27"), "2026-11-23"); // vendredi
  assert.equal(mondayOf("2026-11-23"), "2026-11-23"); // lundi
  assert.equal(mondayOf("2026-11-29"), "2026-11-23"); // dimanche
});

test("série : semaine en cours pas encore faite = série gardée", () => {
  const r = weeklyStreak(["2026-11-02", "2026-11-09", "2026-11-16"], "2026-11-25");
  assert.deepEqual(r, { streak: 3, doneThisWeek: false, jokerUsed: false });
  assert.equal(weeklyStreak(["2026-11-09", "2026-11-16", "2026-11-23"], "2026-11-25").streak, 3);
});

test("série : un joker par mois, deux trous cassent la série", () => {
  // trou le 9 novembre, pardonné
  const j = weeklyStreak(["2026-10-26", "2026-11-02", "2026-11-16", "2026-11-23"], "2026-11-25");
  assert.deepEqual(j, { streak: 4, doneThisWeek: true, jokerUsed: true });
  // deux semaines manquées de suite
  assert.equal(weeklyStreak(["2026-10-26", "2026-11-16", "2026-11-23"], "2026-11-25").streak, 2);
  // deux trous à moins d'un mois d'écart : le second casse
  assert.equal(weeklyStreak(["2026-10-19", "2026-11-02", "2026-11-16", "2026-11-23"], "2026-11-25").streak, 3);
  assert.equal(weeklyStreak([], "2026-11-25").streak, 0);
});

test("synthèse : points, semaine, détail trié", () => {
  const s = engagementSummary(
    [
      { week: "2026-11-16", kind: "prono", n: 2, xp: 10 },
      { week: "2026-11-23", kind: "convocation", n: 3, xp: 30 },
      { week: "2026-11-23", kind: "but", n: 1, xp: 20 },
    ],
    "2026-11-25",
  );
  assert.equal(s.xp, 60);
  assert.equal(s.weekXp, 50);
  assert.equal(s.level.name, "Espoir");
  assert.equal(s.streak, 2);
  assert.deepEqual(s.details.map((d) => d.kind), ["convocation", "but", "prono"]);
});

test("récap du lundi : message court, rien s'il n'y a rien à dire", () => {
  const today = "2026-11-30"; // lundi ; semaine écoulée = 23 novembre
  const m = recapMessage({ weeks: ["2026-11-16", "2026-11-23"], xp_total: 140, xp_week: 45, prono_points: 3, goals: 1, assists: 0 }, today);
  assert.equal(m.body, "1 but · +3 pts aux pronos · +45 XP · série de 2 semaines 🔥 · plus que 10 XP avant Titulaire !");
  assert.equal(recapMessage({ weeks: [], xp_total: 0, xp_week: 0, prono_points: 0, goals: 0, assists: 0 }, today), null);
  const save = recapMessage({ weeks: ["2026-11-02", "2026-11-09", "2026-11-16"], xp_total: 300, xp_week: 0, prono_points: 0, goals: 0, assists: 0 }, today);
  assert.equal(save.title, "Ta série t'attend 🔥");
});

test("points : la liste dépend du rôle", async () => {
  const { kindsFor } = await import("../src/lib/engagement.ts");
  const ids = (r) => kindsFor(r).map(([k]) => k).sort();
  assert.deepEqual(ids({ family: false, staff: false }), ["benevole", "prono", "sondage", "vote"]);
  assert.ok(ids({ family: true, staff: false }).includes("convocation") && !ids({ family: true, staff: false }).includes("appel"));
  assert.ok(ids({ family: false, staff: true }).includes("appel") && ids({ family: false, staff: true }).includes("objectif") && !ids({ family: false, staff: true }).includes("but"));
});

test("niveaux : paliers réduits pour un supporter", () => {
  assert.deepEqual(levelsFor(SUPPORTER_SCALE).map((l) => l.min), [0, 20, 60, 140, 280, 480]);
  assert.equal(levelOf(60, SUPPORTER_SCALE).level.name, "Titulaire");
  assert.equal(levelOf(60).level.name, "Espoir");
  const m = recapMessage({ weeks: ["2026-11-23"], xp_total: 50, xp_week: 15, prono_points: 0, goals: 0, assists: 0, supporter: true }, "2026-11-30");
  assert.equal(m.body, "+15 XP · plus que 10 XP avant Titulaire !");
});
