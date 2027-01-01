import "server-only";
import { after } from "next/server";
import { pushToUsers, teamAudience, type PushPayload } from "@/lib/push";
import { createAdminClient } from "@/lib/supabase/server";

/** Prévient l'équipe (staff, joueurs, parents) et ceux qui la suivent, après la réponse. */
export function notifyTeamAndFollowers(teamId: string, payload: PushPayload) {
  after(async () => {
    const { data: team } = await createAdminClient().from("teams").select("club_id").eq("id", teamId).maybeSingle();
    if (!team) return;
    const ids = await teamAudience(teamId, "all", true);
    await pushToUsers(team.club_id, ids, payload, "matches");
  });
}

/** Comptes à prévenir pour des joueurs : leurs parents, et eux-mêmes s'ils ont un compte. */
export async function familyOf(playerIds: string[]) {
  if (!playerIds.length || !process.env.SUPABASE_SECRET_KEY) return [];
  const admin = createAdminClient();
  const [{ data: self }, { data: par }] = await Promise.all([
    admin.from("players").select("user_id").in("id", playerIds),
    admin.from("guardians").select("user_id").in("player_id", playerIds),
  ]);
  return [...(self ?? []), ...(par ?? [])].map((r) => r.user_id).filter((id): id is string => !!id);
}

/** Encadrement d'une équipe (comptes). */
export async function staffOf(teamId: string) {
  if (!process.env.SUPABASE_SECRET_KEY) return [];
  const { data } = await createAdminClient().from("team_staff").select("user_id").eq("team_id", teamId);
  return (data ?? []).map((r) => r.user_id);
}

/** « Lucas M. » : jamais le nom complet d'un joueur dans une notification. */
export const shortName = (p: { first_name: string; last_name: string } | null | undefined) =>
  p ? `${p.first_name} ${p.last_name.slice(0, 1)}.` : "";
