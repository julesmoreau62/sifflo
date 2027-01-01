import "server-only";
import type { Viewer } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { nowMs } from "@/lib/dates";
import { isPlateau } from "@/lib/matches";

/** Match d'une équipe que j'encadre, à portée de main au bord du terrain. */
export type BenchMatch = {
  id: string;
  team: string;
  opponent: string;
  is_home: boolean;
  kickoff: string;
  status: "scheduled" | "live" | "played";
  period: number;
  live_started_at: string | null;
  second_half_at: string | null;
  half_minutes: number;
  score_for: number | null;
  score_against: number | null;
  present: number | null;
  /** Compo saisie : sans elle, pas de panneau des changements sur la page du match */
  lineup: boolean;
};

const columns = "id, kind, opponent, is_home, kickoff, status, ended_at, period, live_started_at, second_half_at, score_for, score_against, teams(short_name, half_minutes)";

type Row = {
  id: string; kind: string | null; opponent: string; is_home: boolean; kickoff: string; status: string; ended_at: string | null;
  period: number; live_started_at: string | null; second_half_at: string | null; score_for: number | null; score_against: number | null;
  teams: { short_name: string; half_minutes: number } | null;
};

/**
 * Banc de touche de l'accueil, pour l'encadrement de l'équipe (pas les dirigeants : ils verraient tous les matchs du club).
 * Même fenêtre que la saisie de la page du match : de 2 h avant à 4 h après le coup d'envoi,
 * tout le direct, puis 3 h après le coup de sifflet final.
 */
export async function getBenchMatches(viewer: Viewer | null): Promise<BenchMatch[]> {
  if (!viewer || viewer.profile.status !== "active" || !viewer.staffTeamIds.length) return [];
  const supabase = await createClient();
  const now = nowMs();
  const { data } = await supabase.from("matches").select(columns)
    .in("team_id", viewer.staffTeamIds).in("status", ["scheduled", "live", "played"])
    .gte("kickoff", new Date(now - 12 * 3600e3).toISOString()).lte("kickoff", new Date(now + 2 * 3600e3).toISOString())
    .order("kickoff").limit(6);
  const rows = ((data ?? []) as unknown as Row[]).filter((m) => {
    if (isPlateau(m)) return false;
    const kickoff = Date.parse(m.kickoff);
    if (m.status === "live") return true;
    if (m.status === "scheduled") return now > kickoff - 2 * 3600e3 && now < kickoff + 4 * 3600e3;
    return !!m.ended_at && now - Date.parse(m.ended_at) < 3 * 3600e3;
  });
  if (!rows.length) return [];

  // Présents annoncés (convocation publiée ou non : c'est l'encadrement qui regarde) et compos saisies
  const pending = rows.filter((m) => m.status === "scheduled").map((m) => m.id);
  const present = new Map<string, number>();
  const [{ data: conv }, { data: lineups }] = await Promise.all([
    pending.length
      ? supabase.from("convocations").select("match_id, convocation_players(response)").in("match_id", pending)
      : Promise.resolve({ data: [] }),
    supabase.from("match_lineups").select("match_id").in("match_id", rows.map((m) => m.id)),
  ]);
  const withLineup = new Set((lineups ?? []).map((l) => l.match_id as string));
  for (const c of (conv ?? []) as { match_id: string; convocation_players: { response: string }[] }[]) {
    present.set(c.match_id, c.convocation_players.filter((p) => p.response === "present").length);
  }

  return rows.map((m) => ({
    id: m.id, team: m.teams?.short_name ?? "", opponent: m.opponent, is_home: m.is_home, kickoff: m.kickoff,
    status: m.status as BenchMatch["status"], period: m.period, live_started_at: m.live_started_at,
    second_half_at: m.second_half_at, half_minutes: m.teams?.half_minutes ?? 45,
    score_for: m.score_for, score_against: m.score_against, present: present.get(m.id) ?? null,
    lineup: withLineup.has(m.id),
  }));
}

/** Directs des équipes que j'encadre, pour la pastille affichée sur toutes les pages. */
export async function getBenchLive(viewer: Viewer | null) {
  if (!viewer || viewer.profile.status !== "active" || !viewer.staffTeamIds.length) return [];
  const supabase = await createClient();
  const { data } = await supabase.from("matches").select("id, score_for, score_against, teams(short_name)")
    .in("team_id", viewer.staffTeamIds).eq("status", "live").order("kickoff").limit(2);
  return ((data ?? []) as unknown as { id: string; score_for: number | null; score_against: number | null; teams: { short_name: string } | null }[])
    .map((m) => ({ id: m.id, team: m.teams?.short_name ?? "", score: `${m.score_for ?? 0}–${m.score_against ?? 0}` }));
}
