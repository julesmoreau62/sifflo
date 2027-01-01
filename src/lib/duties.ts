// Tours de rôle (lavage des maillots, goûter…) : répartition équitable sur les prochains matchs.

/** Tâches proposées dans les formulaires (le nom reste libre). */
export const DUTY_SUGGESTIONS = ["Lavage des maillots", "Goûter", "Buvette", "Table de marque"];

/**
 * Familles chargées d'une tâche sur les prochains matchs, à tour de rôle dans l'ordre de l'effectif.
 * Reprend après la dernière famille chargée de cette tâche (`last`), pour que chacun passe à son tour
 * d'une répartition à l'autre. Un effectif vide ne donne rien.
 */
export function rotateDuties(order: string[], last: string | null, count: number): string[] {
  if (!order.length || count <= 0) return [];
  const start = last ? order.indexOf(last) + 1 : 0; // -1 + 1 = 0 si la dernière famille a quitté l'équipe
  return Array.from({ length: count }, (_, i) => order[(start + i) % order.length]);
}
