// Pronostics : barème et classement. Logique pure, testée dans tests/predictions.test.mjs.
// Même barème que prediction_points() dans la base (migration 0033).

export const EXACT_POINTS = 3;
export const RESULT_POINTS = 1;
/** Bonus du prono du buteur : le joueur choisi marque (scorer_bonus, migration 0048). */
export const SCORER_POINTS = 2;

/** Points d'un pronostic : 3 pour le score exact, 1 pour le bon résultat (victoire, nul, défaite), 0 sinon. */
export function predictionPoints(pFor: number, pAgainst: number, sFor: number, sAgainst: number): number {
  if (pFor === sFor && pAgainst === sAgainst) return EXACT_POINTS;
  return Math.sign(pFor - pAgainst) === Math.sign(sFor - sAgainst) ? RESULT_POINTS : 0;
}

export function pointsLabel(points: number): string {
  if (points === EXACT_POINTS) return `Score exact · ${EXACT_POINTS} pts`;
  if (points === RESULT_POINTS) return `Bon résultat · ${RESULT_POINTS} pt`;
  return "Raté · 0 pt";
}

export type Trend = { total: number; wins: number; draws: number; losses: number };

/** Parts en pourcentage (victoire, nul, défaite du club), arrondies pour totaliser 100. */
export function trendShares(t: Trend): { wins: number; draws: number; losses: number } {
  if (t.total <= 0) return { wins: 0, draws: 0, losses: 0 };
  const wins = Math.round((t.wins / t.total) * 100);
  const draws = Math.round((t.draws / t.total) * 100);
  return { wins, draws, losses: Math.max(0, 100 - wins - draws) };
}

/**
 * Délai avant la fermeture d'un pronostic (le coup d'envoi), en clair, seulement quand il presse :
 * « Ferme dans 25 min », « Ferme dans 3 h », « Ferme demain ». Rien au-delà de 48 h ni si l'heure est à confirmer.
 */
export function closesIn(kickoffMs: number, now: number, timeTbc = false): string | null {
  const min = Math.floor((kickoffMs - now) / 60000);
  if (timeTbc || min < 0 || min >= 48 * 60) return null;
  if (min < 60) return `Ferme dans ${Math.max(1, min)} min`;
  if (min < 24 * 60) return `Ferme dans ${Math.floor(min / 60)} h`;
  return "Ferme demain";
}

/** Bilan de mes pronostics joués : points cumulés, scores exacts, bons résultats. */
export function myTally(points: number[]): { points: number; exact: number; result: number; missed: number } {
  return {
    points: points.reduce((s, p) => s + p, 0),
    exact: points.filter((p) => p === EXACT_POINTS).length,
    result: points.filter((p) => p === RESULT_POINTS).length,
    missed: points.filter((p) => p === 0).length,
  };
}

/** Message d'après-match : « Score exact ! +3 pts · tu es 2e sur 37 ». */
export function resultMessage(points: number, rank: number, players: number, bonus = 0): string {
  const place = `tu es ${rank}${rank === 1 ? "er" : "e"} sur ${players}`;
  if (bonus > 0) {
    const score = points === EXACT_POINTS ? `score exact +${EXACT_POINTS}` : points === RESULT_POINTS ? `bon résultat +${RESULT_POINTS}` : "score raté";
    return `Buteur trouvé ! +${bonus} pts, ${score} · ${place}`;
  }
  if (points === EXACT_POINTS) return `Score exact ! +${EXACT_POINTS} pts · ${place}`;
  if (points === RESULT_POINTS) return `Bon résultat : +${RESULT_POINTS} pt · ${place}`;
  return `Raté cette fois · ${place}. Revanche au prochain match !`;
}

/** Séries de pronostics qui rapportent des points (≥ 1 pt), dans l'ordre chronologique : en cours et record. */
export function streaks(chrono: number[]): { current: number; best: number } {
  let current = 0;
  let best = 0;
  for (const p of chrono) {
    current = p > 0 ? current + 1 : 0;
    best = Math.max(best, current);
  }
  return { current, best };
}

export type Badge = { icon: string; label: string; hint: string };

/**
 * Badges gagnés avec mes pronostics joués de la saison (ordre chronologique). Pour chaque famille,
 * seul le palier le plus haut s'affiche. Calculés à l'affichage : rien de stocké.
 */
export function predictionBadges(chrono: number[]): Badge[] {
  const exact = chrono.filter((p) => p === EXACT_POINTS).length;
  const { best } = streaks(chrono);
  const out: Badge[] = [];
  if (exact >= 3) out.push({ icon: "🎯", label: "Sniper", hint: `${exact} scores exacts` });
  else if (exact >= 1) out.push({ icon: "🎯", label: "Premier score exact", hint: exact > 1 ? `${exact} scores exacts` : "1 score exact" });
  if (best >= 5) out.push({ icon: "🔥", label: "Série de 5", hint: `${best} pronos d'affilée qui rapportent` });
  else if (best >= 3) out.push({ icon: "🔥", label: "Série de 3", hint: `${best} pronos d'affilée qui rapportent` });
  if (chrono.length >= 25) out.push({ icon: "🏟️", label: "Pilier", hint: `${chrono.length} pronos joués` });
  else if (chrono.length >= 10) out.push({ icon: "🏟️", label: "Fidèle", hint: `${chrono.length} pronos joués` });
  return out;
}
