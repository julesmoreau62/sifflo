/** Ce que les libellés ont besoin de savoir du club. */
export type ClubNames = { name: string; shortName: string };

/** Match ou plateau (football d'animation U7/U9/U11 : plusieurs clubs, sans score). */
export type Fixture = { kind?: string | null; opponent: string; is_home: boolean };

export const isPlateau = (m: { kind?: string | null }) => m.kind === "plateau";

/** Pour un plateau, `opponent` contient les clubs présents (éventuellement vide). */
export function plateauTitle(m: Fixture, club: ClubNames) {
  const where = m.is_home ? ` à ${club.shortName}` : "";
  return m.opponent ? `Plateau${where} · ${m.opponent}` : `Plateau${where}`;
}

/** « ASE – AS Voisins » ou « Plateau à ASE · Arques, Wizernes » (notifications, listes). */
export const fixtureLabel = (m: Fixture, club: ClubNames) => (isPlateau(m) ? plateauTitle(m, club) : `${club.shortName} – ${m.opponent}`);

/** Même chose dans l'ordre domicile – extérieur, avec le nom complet du club (calendriers). */
export const fixtureFullLabel = (m: Fixture, club: ClubNames) =>
  isPlateau(m) ? plateauTitle(m, club) : m.is_home ? `${club.name} – ${m.opponent}` : `${m.opponent} – ${club.name}`;

/** « Face à AS Voisins » ou « Plateau · Arques, Wizernes » (accueil). */
export const versus = (m: Fixture, club: ClubNames) => (isPlateau(m) ? plateauTitle(m, club) : `Face à ${m.opponent}`);

/** Durée par défaut d'un plateau sans heure de fin (calendriers). */
export const PLATEAU_DEFAULT_MS = 2 * 3600e3;
