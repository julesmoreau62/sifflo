// Retours de réussite : une bulle « ✓ Présence confirmée · +10 XP » (Toaster) et, aux grands moments,
// une célébration plein écran (Celebration). Côté navigateur seulement ; sans effet côté serveur.

export type Cheer = { title: string; detail?: string; xp?: number };

/** Courte vibration, là où le navigateur le permet (Android ; iPhone l'ignore sans erreur). */
export function buzz(pattern: number | number[] = 12) {
  try {
    if (typeof navigator !== "undefined" && !matchMedia("(prefers-reduced-motion: reduce)").matches) navigator.vibrate?.(pattern);
  } catch {
    // vibration refusée : rien à faire
  }
}

/** Affiche la bulle de confirmation (écoutée par <Toaster />, posée dans le layout). */
export function cheer(c: Cheer) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent<Cheer>("sifflo:cheer", { detail: c }));
  buzz(c.xp ? [10, 40, 18] : 12);
}

/** Bulle choisie d'après le bouton appuyé (ex. response=present / absent). */
export type CheerChoice = Cheer | { field: string; values: Record<string, Cheer> };

export function pickCheer(choice: CheerChoice | undefined, form: FormData): Cheer | undefined {
  if (!choice) return undefined;
  if ("field" in choice) return choice.values[String(form.get(choice.field) ?? "")];
  return choice;
}

/** Réponses présent / absent : même texte partout (accueil, fiche du match, séance, famille). */
export const responseCheer = (xp?: number, who = "L'éducateur"): CheerChoice => ({
  field: "response",
  values: {
    present: { title: "Présence confirmée", detail: `${who} est prévenu`, xp },
    absent: { title: "Absence signalée", detail: `${who} est prévenu`, xp },
  },
});
