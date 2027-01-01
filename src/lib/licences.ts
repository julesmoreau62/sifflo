export type HealthDoc = "missing" | "questionnaire" | "certificate";

export const HEALTH_DOCS: HealthDoc[] = ["missing", "questionnaire", "certificate"];

export const HEALTH_LABELS: Record<HealthDoc, string> = {
  missing: "Santé : rien reçu",
  questionnaire: "Questionnaire de santé",
  certificate: "Certificat médical",
};

export type Licence = { licence_ok: boolean; fee_paid: boolean; health: HealthDoc };

/** Pièces manquantes, dans les mots d'une notification aux familles. */
export function missingItems(l: Licence | undefined) {
  const out: string[] = [];
  if (!l?.licence_ok) out.push("licence à valider");
  if (!l?.fee_paid) out.push("cotisation");
  if (!l || l.health === "missing") out.push("questionnaire ou certificat médical");
  return out;
}

export const isComplete = (l: Licence | undefined) => missingItems(l).length === 0;

/** Pièce que la famille peut signaler « faite » (licence_claims). */
export type ClaimItem = "licence" | "sante" | "cotisation";

export const CLAIM_LABELS: Record<ClaimItem, string> = {
  licence: "Demande de licence remplie en ligne",
  sante: "Questionnaire de santé ou certificat médical",
  cotisation: "Cotisation réglée",
};

/** Pièces encore manquantes d'un dossier, dans l'ordre d'affichage aux familles. */
export function missingClaimItems(l: Licence | undefined): ClaimItem[] {
  const out: ClaimItem[] = [];
  if (!l?.licence_ok) out.push("licence");
  if (!l || l.health === "missing") out.push("sante");
  if (!l?.fee_paid) out.push("cotisation");
  return out;
}
