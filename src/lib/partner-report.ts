// Bilan d'un partenaire du club (migration 0052, table partner_stats) : regroupements purs,
// testés dans tests/partner-report.test.mjs.

export type PartnerStatRow = { day: string; placement: string; views: number; clicks: number };
export type PartnerSummary = {
  views: number;
  clicks: number;
  placements: { key: string; label: string; views: number }[];
  months: { month: string; views: number; clicks: number }[];
};

/** Emplacements dans l'ordre du bilan, avec leur libellé pour le sponsor. */
export const PLACEMENTS = [
  { key: "accueil", label: "Accueil de l'appli" },
  { key: "match", label: "« Match présenté par »" },
  { key: "liste", label: "Page des partenaires" },
  { key: "fiche", label: "Sa fiche ouverte" },
] as const;

export function summarize(rows: PartnerStatRow[]): PartnerSummary {
  const byPlacement = new Map<string, number>();
  const months = new Map<string, { month: string; views: number; clicks: number }>();
  let views = 0;
  let clicks = 0;
  for (const r of rows) {
    const v = Number(r.views);
    const c = Number(r.clicks);
    views += v;
    clicks += c;
    byPlacement.set(r.placement, (byPlacement.get(r.placement) ?? 0) + v);
    const key = r.day.slice(0, 7);
    const m = months.get(key) ?? { month: key, views: 0, clicks: 0 };
    m.views += v;
    m.clicks += c;
    months.set(key, m);
  }
  return {
    views,
    clicks,
    placements: PLACEMENTS.map((p) => ({ key: p.key, label: p.label, views: byPlacement.get(p.key) ?? 0 })).filter((p) => p.views > 0),
    months: [...months.values()].sort((a, b) => b.month.localeCompare(a.month)),
  };
}

/** Début de la période du bilan (date « AAAA-MM-JJ ») : saison en cours (1er juillet) ou 30 derniers jours. */
export function periodStart(period: "saison" | "mois", season: string, today: string): string {
  if (period === "saison") return `${season.slice(0, 4)}-07-01`;
  const d = new Date(`${today}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 29);
  return d.toISOString().slice(0, 10);
}
