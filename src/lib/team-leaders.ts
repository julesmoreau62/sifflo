// Classements de l'équipe (buteurs, passeurs, hommes du match), à partir de team_leaders (base) : logique pure.

export type LeaderRow = { player_id: string | null; player_name: string; goals: number; assists: number; motm: number };
export type LeaderKey = "goals" | "assists" | "motm";
export type Ranked = { rank: number; player_id: string | null; player_name: string; value: number };

/** Les n premiers sur un critère (valeur > 0), ex æquo au même rang (1, 1, 3), puis par nom. */
export function topBy(rows: LeaderRow[], key: LeaderKey, n = 5): Ranked[] {
  const sorted = rows
    .map((r) => ({ player_id: r.player_id, player_name: r.player_name, value: Number(r[key]) }))
    .filter((r) => r.value > 0)
    .sort((a, b) => b.value - a.value || a.player_name.localeCompare(b.player_name, "fr"));
  const out: Ranked[] = [];
  sorted.forEach((r, i) => {
    const rank = i > 0 && r.value === sorted[i - 1].value ? out[i - 1].rank : i + 1;
    out.push({ rank, ...r });
  });
  return out.slice(0, n);
}
