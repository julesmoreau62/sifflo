// Lectures de la progression des joueurs (migration 0047), pour les composants serveur.
// La base ne rend que ce que le compte peut lire : famille pour ses joueurs, encadrement pour ses équipes.
import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { PlayerCard } from "@/lib/player-card";
import type { Checkin, Feedback } from "@/lib/progression";

type Db = Awaited<ReturnType<typeof createClient>>;

export type Goal = { id: string; player_id: string; title: string; achieved_at: string | null; created_at: string; checkins: Checkin[] };
export type FeedbackRow = Feedback & { match_id: string; player_id: string; comment: string | null };

/** Bilan privé (toute la carrière au club) et la saison en cours. */
export async function loadPrivateCard(supabase: Db, playerId: string, seasonSince: string) {
  const { data } = await supabase.rpc("private_player_card", { p_player: playerId, p_since: "2000-01-01T00:00:00Z" });
  const career = (data ?? null) as PlayerCard | null;
  if (!career) return null;
  const since = new Date(seasonSince).getTime();
  return { career, season: { ...career, matches: career.matches.filter((m) => new Date(m.kickoff).getTime() >= since) } };
}

/** Objectifs (en cours d'abord) avec leurs points d'étape. */
export async function loadGoals(supabase: Db, playerIds: string[]) {
  const byPlayer = new Map<string, Goal[]>();
  if (!playerIds.length) return byPlayer;
  const { data } = await supabase
    .from("player_goals")
    .select("id, player_id, title, achieved_at, created_at, goal_checkins(rating, by_staff, created_at)")
    .in("player_id", playerIds)
    .order("created_at", { ascending: false })
    .limit(100);
  for (const g of data ?? []) {
    const goal: Goal = { ...g, checkins: (g.goal_checkins ?? []) as Checkin[] };
    byPlayer.set(g.player_id, [...(byPlayer.get(g.player_id) ?? []), goal]);
  }
  for (const list of byPlayer.values()) list.sort((a, b) => Number(!!a.achieved_at) - Number(!!b.achieved_at));
  return byPlayer;
}

export async function loadFeedback(supabase: Db, playerIds: string[]) {
  if (!playerIds.length) return [] as FeedbackRow[];
  const { data } = await supabase
    .from("match_feedback")
    .select("match_id, player_id, feeling, fatigue, pain, comment, updated_at")
    .in("player_id", playerIds)
    .order("updated_at", { ascending: false })
    .limit(200);
  return (data ?? []) as FeedbackRow[];
}

/** Matchs joués de ces équipes depuis 7 jours : ceux où le ressenti peut encore se donner (feedback_open). */
export async function loadRecentPlayed(supabase: Db, teamIds: string[]) {
  if (!teamIds.length) return [] as { id: string; opponent: string; kickoff: string; score_for: number | null; score_against: number | null }[];
  const now = Date.now();
  const { data } = await supabase
    .from("matches")
    .select("id, opponent, kickoff, score_for, score_against")
    .in("team_id", teamIds)
    .eq("status", "played")
    .gte("kickoff", new Date(now - 7 * 86400e3).toISOString())
    .lte("kickoff", new Date(now).toISOString())
    .order("kickoff", { ascending: false });
  return data ?? [];
}

export async function loadSkills(supabase: Db, playerIds: string[]) {
  const byPlayer = new Map<string, Set<string>>();
  if (!playerIds.length) return byPlayer;
  const { data } = await supabase.from("player_skills").select("player_id, skill").in("player_id", playerIds);
  for (const r of data ?? []) byPlayer.set(r.player_id, (byPlayer.get(r.player_id) ?? new Set()).add(r.skill));
  return byPlayer;
}

export async function loadPositions(supabase: Db, playerIds: string[]) {
  if (!playerIds.length) return new Map<string, string[]>();
  const { data } = await supabase.from("player_positions").select("player_id, positions").in("player_id", playerIds);
  return new Map((data ?? []).map((r) => [r.player_id, r.positions as string[]]));
}
