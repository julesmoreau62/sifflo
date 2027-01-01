// Lecture des formulaires et erreurs de la base, communes aux Server Actions.

/** Champ texte, sans espaces autour ; chaîne vide s'il est absent. */
export const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();

/** Champ facultatif : null s'il est vide. */
export const opt = (f: FormData, k: string) => str(f, k) || null;

/** Arrête l'action si la base a refusé l'écriture. */
export function check(error: { message: string } | null) {
  if (error) throw new Error(error.message);
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/**
 * Identifiant d'envoi joint par LiveForm, identique quand Next.js rejoue l'action au retour du réseau
 * (réponse perdue au bord du terrain : la requête est renvoyée telle quelle). Il sert d'identifiant à la
 * ligne créée : le rejeu bute sur la clé primaire au lieu de compter le but ou le changement deux fois.
 */
export function opId(form: FormData): string | null {
  const v = str(form, "op").toLowerCase();
  return UUID.test(v) ? v : null;
}

/** La base a refusé une ligne déjà enregistrée (clé primaire ou unicité). */
export const isDuplicate = (error: { code?: string } | null) => error?.code === "23505";

/**
 * Heure du clic envoyée par le formulaire (voir LiveForm) : une action partie sans réseau garde la bonne minute.
 * Valeur ignorée si elle est incohérente (plus de 3 h, ou dans le futur).
 */
export function clickTime(form: FormData): number {
  const now = Date.now();
  const at = Number(form.get("at"));
  return Number.isFinite(at) && at <= now + 60_000 && at >= now - 3 * 3600_000 ? Math.min(at, now) : now;
}
