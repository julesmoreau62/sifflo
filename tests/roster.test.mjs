import { test } from "node:test";
import assert from "node:assert/strict";
import { parseRoster, parseBirthDate, tidyName, nameKey } from "../src/lib/roster-import.ts";

const now = new Date("2026-11-07T12:00:00Z");
const ok = (rows) => rows.map((r) => (r.ok ? r.player : r.error));

test("dates de naissance", () => {
  assert.equal(parseBirthDate("12/03/2014", now), "2014-03-12");
  assert.equal(parseBirthDate("1-2-14", now), "2014-02-01");
  assert.equal(parseBirthDate("01.02.98", now), "1998-02-01");
  assert.equal(parseBirthDate("2014-03-12", now), "2014-03-12");
  assert.equal(parseBirthDate("", now), null);
  assert.equal(parseBirthDate("31/02/2014", now), undefined);
  assert.equal(parseBirthDate("12/03/2030", now), undefined);
});

test("noms en capitales remis en forme", () => {
  assert.equal(tidyName("DUPONT-LAJOIE"), "Dupont-Lajoie");
  assert.equal(tidyName("jean-éric"), "Jean-Éric");
  assert.equal(tidyName("McArthur"), "McArthur");
  assert.equal(nameKey("Jean-Éric", "D'Hondt"), nameKey("jean eric", "d hondt"));
});

test("tableur avec en-tête, colonnes dans le désordre", () => {
  const rows = parseRoster("Prénom\tNom\tNé(e) le\tN°\n Lucas\tMARTIN\t12/03/2014\t9\nEmma\tLeroy\t\t", now);
  assert.deepEqual(ok(rows), [
    { first_name: "Lucas", last_name: "Martin", birth_date: "2014-03-12", shirt_number: 9, position: null },
    { first_name: "Emma", last_name: "Leroy", birth_date: null, shirt_number: null, position: null },
  ]);
  assert.equal(rows[0].line, 2);
});

test("sans en-tête : Nom ; Prénom ; Date", () => {
  assert.deepEqual(ok(parseRoster("MARTIN;Lucas;12/03/2014\nLEROY;Emma;31/02/2014", now)), [
    { first_name: "Lucas", last_name: "Martin", birth_date: "2014-03-12", shirt_number: null, position: null },
    "date de naissance « 31/02/2014 » illisible",
  ]);
});

test("colonne nom complet", () => {
  assert.deepEqual(ok(parseRoster("Joueur,Date de naissance,Poste\nMARTIN Lucas,12/03/2014,Gardien", now)), [
    { first_name: "Lucas", last_name: "Martin", birth_date: "2014-03-12", shirt_number: null, position: "Gardien" },
  ]);
});

test("liste libre, une ligne par joueur", () => {
  const rows = parseRoster("MARTIN Lucas 12/03/2014\nEmma DE LA TOUR\n7 Hugo Petit\nMartin, Léa\nLucas", now);
  assert.deepEqual(ok(rows), [
    { first_name: "Lucas", last_name: "Martin", birth_date: "2014-03-12", shirt_number: null, position: null },
    { first_name: "Emma", last_name: "De La Tour", birth_date: null, shirt_number: null, position: null },
    { first_name: "Hugo", last_name: "Petit", birth_date: null, shirt_number: 7, position: null },
    { first_name: "Léa", last_name: "Martin", birth_date: null, shirt_number: null, position: null },
    "nom et prénom introuvables",
  ]);
});
