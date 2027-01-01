// Composants sans dépendance au club : utilisables côté navigateur.
// Mots génériques ignorés pour les initiales d'un adversaire (« AS Voisins » → « VO »)
const GENERIC = new Set(["AS", "ES", "US", "FC", "CS", "SC", "AC", "JS", "RC", "OC", "SO", "AAE", "USM", "ASC", "FCO", "ENT", "ENTENTE", "STADE", "OLYMPIQUE", "UNION", "ETOILE", "ÉTOILE"]);

export function teamInitials(name: string) {
  const words = name.toLocaleUpperCase("fr-FR").replace(/[^\p{L}\d ]/gu, " ").split(/\s+/).filter(Boolean);
  const word = words.find((w) => !GENERIC.has(w) && !/^\d+$/.test(w)) ?? words[0] ?? "?";
  return word.slice(0, 2);
}

export function Empty({ children }: { children: React.ReactNode }) {
  return <p className="empty-state">{children}</p>;
}

export type MatchRow = {
  id: string;
  team_id: string;
  kind?: string | null;
  ends_at?: string | null;
  opponent: string;
  is_home: boolean;
  kickoff: string;
  time_tbc: boolean;
  venue: string | null;
  competition: string | null;
  status: "scheduled" | "postponed" | "cancelled" | "live" | "played";
  score_for: number | null;
  score_against: number | null;
  teams?: { short_name: string; name: string } | null;
};

export function StatusChip({ status }: { status: MatchRow["status"] }) {
  if (status === "postponed") return <span className="chip bg-amber-100 text-amber-800">Reporté</span>;
  if (status === "cancelled") return <span className="chip bg-red-100 text-red-700">Annulé</span>;
  if (status === "live") return <span className="chip gap-1.5 bg-red-600 text-white"><span aria-hidden="true" className="live-dot" />Direct</span>;
  return null;
}

export function FormError({ error }: { error?: string | null }) {
  if (!error) return null;
  return <p role="alert" className="form-error rounded-[10px] bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950/50 dark:text-red-300">{error}</p>;
}

export function Notice({ children }: { children: React.ReactNode }) {
  return <p role="status" className="notice rounded-[10px] bg-emerald-50 px-3 py-2 text-sm text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300">{children}</p>;
}
