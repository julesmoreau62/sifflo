// Formats du bilan partenaire, testés dans tests/report-format.test.mjs.

/** Taux de clic en clair : « 2,4 % », « — » sans vue. */
export function ctr(views: number, clicks: number): string {
  if (views <= 0) return "—";
  return `${((clicks / views) * 100).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} %`;
}

/** « 2026-11 » → « novembre 2026 ». */
export function monthLabel(month: string): string {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, 15)).toLocaleDateString("fr-FR", { month: "long", year: "numeric", timeZone: "UTC" });
}

/** Grand nombre lisible : « 12 400 ». */
export const fmtInt = (n: number) => Math.round(n).toLocaleString("fr-FR");
