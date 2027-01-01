// Calcul de la minute de jeu, partagé serveur / navigateur.

export type LiveState = {
  status: string;
  period: number; // 0 avant, 1 1re MT, 2 pause, 3 2e MT
  live_started_at: string | null;
  second_half_at: string | null;
  half_minutes: number;
};

export function liveMinute(s: LiveState, now = Date.now()): number | null {
  if (s.status !== "live") return null;
  if (s.period === 1 && s.live_started_at) {
    return Math.max(1, Math.floor((now - new Date(s.live_started_at).getTime()) / 60000) + 1);
  }
  if (s.period === 2) return s.half_minutes;
  if (s.period === 3 && s.second_half_at) {
    return s.half_minutes + Math.max(1, Math.floor((now - new Date(s.second_half_at).getTime()) / 60000) + 1);
  }
  return null;
}

/** « 23' », « 45+2' », « MT » */
export function liveLabel(s: LiveState, now = Date.now()): string {
  if (s.status !== "live") return "";
  if (s.period === 2) return "MT";
  const m = liveMinute(s, now);
  if (m == null) return "";
  const cap = s.period === 1 ? s.half_minutes : s.half_minutes * 2;
  return m > cap ? `${cap}+${m - cap}'` : `${m}'`;
}

export const EVENT_LABEL: Record<string, string> = {
  goal: "But",
  penalty_goal: "But (penalty)",
  own_goal: "But contre son camp",
  yellow: "Carton jaune",
  red: "Carton rouge",
};

export const EVENT_ICON: Record<string, string> = {
  goal: "⚽",
  penalty_goal: "⚽",
  own_goal: "⚽",
  yellow: "🟨",
  red: "🟥",
};
