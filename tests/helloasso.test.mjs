import { test } from "node:test";
import assert from "node:assert/strict";
import { orderLines, parseHelloAssoUrl, parisDay, seasonFrom } from "../src/lib/helloasso-lines.ts";

const order = (over = {}) => ({
  id: 500,
  formSlug: "adhesion-2026",
  formType: "Membership",
  payer: { firstName: "Sophie", lastName: "Martin" },
  items: [
    { id: 1, type: "Membership", state: "Processed", user: { firstName: "Lucas", lastName: "Martin" }, customFields: [{ name: "Téléphone", answer: "0600000000" }, { name: "Nom du joueur", answer: "Lucas Martin" }] },
    { id: 2, type: "Membership", state: "Processed", user: { firstName: "Léa", lastName: "Martin" } },
    { id: 3, type: "Donation", state: "Processed" },
  ],
  payments: [
    { id: 70, date: "2026-08-31T23:30:00+00:00", state: "Authorized", items: [{ id: 1, shareAmount: 4000 }, { id: 2, shareAmount: 3000 }, { id: 3, shareAmount: 500 }] },
    { id: 71, date: "2026-09-30T10:00:00+02:00", state: "Refused", items: [{ id: 1, shareAmount: 4000 }] },
    { id: 72, date: "2026-10-01T10:00:00+02:00", state: "Registered", items: [{ id: 1, shareAmount: 4000 }] },
  ],
  ...over,
});

test("helloasso : une ligne par adhérent et par paiement accepté, en euros, sans les dons", () => {
  const lines = orderLines([order()], null);
  assert.deepEqual(lines.map((l) => [l.payment_id, l.item_id, l.amount]), [[70, 1, 40], [70, 2, 30]]);
  assert.equal(lines[0].beneficiary, "Lucas Martin");
  assert.equal(lines[0].payer, "Sophie Martin");
});

test("helloasso : date du paiement à l'heure de Paris", () => {
  assert.equal(orderLines([order()], null)[0].paid_on, "2026-09-01");
  assert.equal(parisDay("2026-12-31T23:30:00Z"), "2027-01-01");
});

test("helloasso : seules les questions de nom sont gardées (pas le téléphone)", () => {
  const [l] = orderLines([order()], null);
  assert.equal(l.answers, "Nom du joueur : Lucas Martin");
  assert.deepEqual(l.names, ["Lucas Martin", "Lucas Martin"]);
});

test("helloasso : filtre sur le formulaire choisi", () => {
  assert.equal(orderLines([order({ formSlug: "buvette" })], "adhesion-2026").length, 0);
  assert.equal(orderLines([order({ formSlug: "Adhesion-2026" })], "adhesion-2026").length, 2);
});

test("helloasso : organisation et formulaire lus dans l'adresse", () => {
  assert.deepEqual(parseHelloAssoUrl("https://www.helloasso.com/associations/as-exempleville/adhesions/adhesion-2026-2027"), { org: "as-exempleville", form: "adhesion-2026-2027" });
  assert.deepEqual(parseHelloAssoUrl("https://www.helloasso.com/associations/as-exempleville"), { org: "as-exempleville", form: null });
  assert.equal(parseHelloAssoUrl("https://exemple.fr/paiement"), null);
  assert.equal(seasonFrom("2026-2027"), "2026-06-01T00:00:00Z");
});
