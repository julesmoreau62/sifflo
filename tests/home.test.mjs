import { test } from "node:test";
import assert from "node:assert/strict";
import { selectHomeAppointment, selectFeaturedMatch, selectHomePoster } from "../src/lib/home-appointment.ts";

const stadium = { name: "Stade du club", address: "Adresse du stade" };
const match = (overrides = {}) => ({
  id: "match-1", team_id: "u13", opponent: "Les Voisins", is_home: true,
  kickoff: "2026-11-07T14:00:00Z", time_tbc: false, venue: null, address: null,
  competition: null, status: "scheduled", score_for: null, score_against: null,
  teams: { name: "Moins de 13 ans", short_name: "U13" }, ...overrides,
});
const training = {
  id: "training-1", team_id: "u13", starts_at: "2026-11-07T13:00:00Z",
  place: "Terrain annexe", teams: { name: "Moins de 13 ans", short_name: "U13" },
};
const players = [{ team_id: "u13", first_name: "Lucas" }, { team_id: "u15", first_name: "Emma" }];
const convocation = (m, response = "pending", firstName = "Lucas") => ({
  convocation_id: "conv-1", player_id: firstName, response, players: { first_name: firstName },
  convocations: { meet_at: "2026-11-07T12:30:00Z", meet_place: "Parking du club", matches: m },
});
const select = (overrides = {}) => selectHomeAppointment({ matches: [], convocations: [], players, stadium, ...overrides });

test("l'entraînement précède le match quand il commence plus tôt", () => {
  const result = select({ matches: [match()], training });
  assert.equal(result.kind, "training");
  assert.deepEqual(result.players, ["Lucas"]);
  assert.equal(result.destination, "Terrain annexe");
});
test("l'heure du rassemblement prime sur le coup d'envoi et l'entraînement", () => {
  const m = match();
  const result = select({ matches: [m], convocations: [convocation(m)], training });
  assert.equal(result.kind, "match");
  assert.equal(result.startsAt, "2026-11-07T12:30:00Z");
  assert.equal(result.kickoff, m.kickoff);
  assert.equal(result.destination, "Parking du club");
});
test("le match refusé est écarté du prochain rendez-vous", () => {
  const m = match();
  assert.equal(select({ matches: [m], convocations: [convocation(m, "absent")] }), null);
});
test("un enfant absent ne masque pas son frère ou sa sœur au même match", () => {
  const m = match();
  const result = select({ matches: [m], convocations: [convocation(m, "absent"), convocation(m, "present", "Emma")] });
  assert.equal(result.kind, "match");
  assert.deepEqual(result.players, ["Emma"]);
});
test("sans convocation, seuls les prénoms liés à l'équipe concernée sont affichés", () => {
  const result = select({ matches: [match()] });
  assert.deepEqual(result.players, ["Lucas"]);
  assert.equal(result.meeting, false);
  assert.equal(result.destination, stadium.address);
});
test("un déplacement sans lieu ne reçoit pas l'itinéraire du stade du club", () => {
  const result = select({ matches: [match({ is_home: false, time_tbc: true })] });
  assert.equal(result.destination, null);
  assert.equal(result.place, null);
  assert.equal(result.timeTbc, true);
});
test("les matchs sont départagés selon leur rassemblement", () => {
  const first = match();
  const second = match({ id: "match-2", kickoff: "2026-11-07T15:00:00Z" });
  const result = select({ matches: [first, second], convocations: [convocation(second)] });
  assert.equal(result.href, "/matchs/match-2");
});
test("aucune donnée à venir produit un état vide", () => {
  assert.equal(select(), null);
});

const seniorMatch = (overrides = {}) => match({
  id: "match-s1", team_id: "s1", kickoff: "2026-11-08T14:00:00Z",
  teams: { name: "Seniors 1", short_name: "S1" }, ...overrides,
});
const featured = (matches) => selectFeaturedMatch({ matches, teamShortName: "S1", stadium });

test("l'accueil met en avant la S1 même si une autre équipe joue plus tôt", () => {
  const result = featured([match(), seniorMatch()]);
  assert.equal(result.team, "S1");
  assert.equal(result.href, "/matchs/match-s1");
  assert.deepEqual(result.players, []);
  assert.equal(result.meeting, false);
  assert.equal(result.startsAt, "2026-11-08T14:00:00Z");
});
test("le prochain match de la S1 est sélectionné dans l'ordre des coups d'envoi", () => {
  const result = featured([seniorMatch({ id: "plus-tard", kickoff: "2026-11-15T14:00:00Z" }), seniorMatch()]);
  assert.equal(result.href, "/matchs/match-s1");
});
test("un match de S1 reporté, annulé ou terminé n'est pas mis en avant", () => {
  const result = featured([
    ...["postponed", "cancelled", "played"].map((status) => seniorMatch({ status })),
    seniorMatch({ id: "prochain", kickoff: "2026-11-15T14:00:00Z" }),
  ]);
  assert.equal(result.href, "/matchs/prochain");
});
test("sans match de S1, l'accueil ne le remplace pas par une autre équipe", () => {
  assert.equal(featured([match()]), null);
  assert.equal(featured([]), null);
});

const poster = (overrides) => selectHomePoster({ featured: null, mine: null, personal: false, ...overrides });
const s1 = { href: "/matchs/match-s1", team: "S1", players: [] };
const u13 = { href: "/matchs/match-u13", team: "U13", players: ["Lucas"] };

test("joueur ou parent : son prochain match remplace celui de la S1", () => {
  assert.deepEqual(poster({ featured: s1, mine: u13, personal: true }), { poster: u13, personal: true, extra: null });
});
test("joueur ou parent sans match à venir : la S1 reste à l'affiche", () => {
  assert.deepEqual(poster({ featured: s1, mine: null, personal: true }), { poster: s1, personal: false, extra: null });
});
test("encadrement ou supporter : la S1 à l'affiche, mon match en rappel s'il est différent", () => {
  assert.deepEqual(poster({ featured: s1, mine: u13 }), { poster: s1, personal: false, extra: u13 });
  assert.deepEqual(poster({ featured: s1, mine: s1 }), { poster: s1, personal: false, extra: null });
  assert.deepEqual(poster({ featured: null, mine: null }), { poster: null, personal: false, extra: null });
});
