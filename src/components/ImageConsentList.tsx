import { createClient } from "@/lib/supabase/server";

/**
 * Rappel pour qui publie des photos : joueurs sans accord (refus ou pas de réponse).
 * La RLS limite la liste aux équipes encadrées (tout le club pour un dirigeant).
 */
export async function ImageConsentList() {
  const supabase = await createClient();
  const { data } = await supabase
    .from("team_players")
    .select("teams(short_name, sort_order), players!inner(id, first_name, last_name, image_consent, image_consent_at)")
    .eq("players.image_consent", false);
  type Row = {
    teams: { short_name: string; sort_order: number } | null;
    players: { id: string; first_name: string; last_name: string; image_consent_at: string | null };
  };
  const rows = (data ?? []) as unknown as Row[];
  if (!rows.length) return null;

  const byTeam = new Map<string, { order: number; refused: string[]; unknown: string[] }>();
  for (const r of rows) {
    const key = r.teams?.short_name ?? "—";
    const g = byTeam.get(key) ?? { order: r.teams?.sort_order ?? 999, refused: [], unknown: [] };
    (r.players.image_consent_at ? g.refused : g.unknown).push(`${r.players.first_name} ${r.players.last_name}`);
    byTeam.set(key, g);
  }
  const groups = [...byTeam.entries()].sort((a, b) => a[1].order - b[1].order);

  return (
    <details className="card space-y-2 border-l-[3px] border-l-accent">
      <summary className="cursor-pointer font-semibold">
        📷 Avant de publier une photo : {rows.length} joueur{rows.length > 1 ? "s" : ""} sans droit à l&apos;image
      </summary>
      <p className="text-xs text-muted">
        Ne pas les montrer reconnaissables (photo, vidéo, story). « Refus » : le parent a dit non ; « sans réponse » : à
        relancer.
      </p>
      <ul className="space-y-2 text-sm">
        {groups.map(([team, g]) => (
          <li key={team}>
            <span className="font-semibold">{team}</span>
            {!!g.refused.length && <span className="text-red-700 dark:text-red-400"> · Refus : {g.refused.join(", ")}</span>}
            {!!g.unknown.length && <span className="text-muted"> · Sans réponse : {g.unknown.join(", ")}</span>}
          </li>
        ))}
      </ul>
    </details>
  );
}
