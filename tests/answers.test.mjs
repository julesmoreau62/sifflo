import { test } from "node:test";
import assert from "node:assert/strict";
import { overridesSomeoneElse } from "../src/lib/answers.ts";

test("réponse remplacée : prévenir seulement si quelqu'un d'autre avait répondu autre chose", () => {
  const parent = "parent", ado = "ado";
  assert.equal(overridesSomeoneElse({ response: "present", responded_by: ado }, parent, "absent"), true);
  assert.equal(overridesSomeoneElse({ response: "absent", responded_by: ado }, parent, "absent"), false, "même réponse");
  assert.equal(overridesSomeoneElse({ response: "present", responded_by: parent }, parent, "absent"), false, "c'est moi");
  assert.equal(overridesSomeoneElse({ response: "pending", responded_by: null }, parent, "absent"), false, "personne n'avait répondu");
  assert.equal(overridesSomeoneElse(null, parent, "absent"), false, "pas encore de ligne (séance)");
});
