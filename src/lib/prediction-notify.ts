import "server-only";
import { after } from "next/server";
import { createAdminClient } from "@/lib/supabase/server";
import { pushToUsers } from "@/lib/push";
import { seasonStart } from "@/lib/sport-data";
import { resultMessage } from "@/lib/predictions";

/**
 * Après le coup de sifflet final : chaque pronostiqueur reçoit ses points et son rang de la saison
 * (prediction_results, migration 0043). Une seule lecture pour tout le match, envois groupés par message identique.
 * Après la réponse, jamais bloquant ; préférence « matchs » respectée.
 */
export function notifyPredictionResults(club: { id: string; season: string }, matchId: string, fixture: string) {
  if (!process.env.SUPABASE_SECRET_KEY) return;
  after(async () => {
    const { data, error } = await createAdminClient().rpc("prediction_results", { p_match: matchId, p_since: seasonStart(club.season) });
    if (error) return console.error("Résultats des pronostics :", error.message);
    const groups = new Map<string, string[]>();
    for (const r of (data ?? []) as { user_id: string; points: number; bonus?: number; rank: number; players: number }[]) {
      const body = resultMessage(r.points, r.rank, r.players, r.bonus ?? 0);
      groups.set(body, [...(groups.get(body) ?? []), r.user_id]);
    }
    for (const [body, users] of groups) {
      await pushToUsers(club.id, users, { title: `Ton prono · ${fixture}`, body, url: `/matchs/${matchId}#pronostic` }, "matches");
    }
  });
}
