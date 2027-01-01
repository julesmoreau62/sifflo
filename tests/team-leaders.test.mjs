import { test } from "node:test";
import assert from "node:assert/strict";
import { topBy } from "../src/lib/team-leaders.ts";

const row = (player_name, goals, assists = 0, motm = 0) => ({ player_id: null, player_name, goals, assists, motm });

test("classements : ordre, ex æquo au même rang, zéros écartés, limite", () => {
  const rows = [row("Tom L.", 3, 1), row("Ali B.", 5), row("Zoé C.", 3), row("Max D.", 0, 4), row("Léo E.", 1)];
  const top = topBy(rows, "goals", 3);
  assert.deepEqual(top.map((r) => `${r.rank}.${r.player_name}=${r.value}`), ["1.Ali B.=5", "2.Tom L.=3", "2.Zoé C.=3"]);
  assert.deepEqual(topBy(rows, "assists").map((r) => r.player_name), ["Max D.", "Tom L."]);
  assert.deepEqual(topBy(rows, "motm"), []);
});

test("classements : compteurs reçus en texte (bigint de la base)", () => {
  assert.equal(topBy([{ ...row("A", 0), goals: "12" }], "goals")[0].value, 12);
});
