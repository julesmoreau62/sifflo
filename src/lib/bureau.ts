import type { HealthDoc } from "@/lib/licences";

/** Ligne de licence_overview() : un joueur des effectifs et son dossier de la saison (jamais la date de naissance). */
export type DossierRow = {
  player_id: string;
  first_name: string;
  last_name: string;
  teams: string | null;
  licence_ok: boolean;
  fee_paid: boolean;
  fee_amount: number | string | null;
  fee_method: FeeMethod | null;
  fee_paid_on: string | null;
  health: HealthDoc;
  note: string | null;
  /** Montant convenu pour la saison (remplace le tarif), saisi par le trésorier. */
  fee_due: number | string | null;
  /** Attendu : montant convenu, sinon tarif de l'équipe moins la réduction fratrie. Null sans tarif. */
  fee_expected: number | string | null;
  payments: number;
  /** Dernière relance envoyée à la famille (bureau ou éducateur). */
  reminded_at: string | null;
};

/** Total payé, attendu et reste dû d'un dossier (null quand aucun tarif n'est connu). */
export function feeBalance(r: Pick<DossierRow, "fee_amount" | "fee_expected">) {
  const paid = Number(r.fee_amount ?? 0);
  const expected = r.fee_expected == null ? null : Number(r.fee_expected);
  return { paid, expected, left: expected == null ? null : Math.max(0, Math.round((expected - paid) * 100) / 100) };
}

export type FeeMethod = "especes" | "cheque" | "virement" | "carte" | "en_ligne" | "pass_sport" | "coupon_sport" | "autre";

export const FEE_METHODS: Record<FeeMethod, string> = {
  especes: "Espèces",
  cheque: "Chèque",
  virement: "Virement",
  carte: "Carte",
  en_ligne: "En ligne",
  pass_sport: "Pass'Sport",
  coupon_sport: "Coupons Sport (ANCV)",
  autre: "Autre",
};

/** Montant en euros, ou null. Accepte « 120 », « 120,50 », « 120.5 ». */
export function parseAmount(raw: string): number | null | "invalide" {
  const s = raw.replace(/\s|€/g, "").replace(",", ".");
  if (!s) return null;
  if (!/^\d{1,6}(\.\d{1,2})?$/.test(s)) return "invalide";
  return Number(s);
}

export const fmtEuros = (n: number) => n.toLocaleString("fr-FR", { style: "currency", currency: "EUR" });

/** Montant pour un champ de saisie : « 120,5 », ou vide. */
export const amountInput = (n: number | string | null) => (n == null ? "" : String(Number(n)).replace(".", ","));

/** Saison qui suit « 2026-2027 ». */
export function nextSeason(season: string) {
  const y = Number(season.slice(0, 4));
  return Number.isFinite(y) ? `${y + 1}-${y + 2}` : "";
}
