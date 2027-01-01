import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { getViewer, hasGestion, isSecretary } from "@/lib/auth";
import { isPlateau } from "@/lib/matches";
import { nowMs } from "@/lib/dates";

/** Ce qui attend une action dans l'espace « Gérer ». */
export type GestionCounts = { toScore: number; pending: number; requests: number };

const NONE: GestionCounts = { toScore: 0, pending: 0, requests: 0 };

/**
 * Compteurs de l'espace « Gérer » : scores des deux dernières semaines à saisir, comptes à valider,
 * demandes de rattachement. Lus une fois par requête (la page /admin et la barre latérale les partagent) ;
 * la RLS limite d'elle-même ce que chaque rôle peut compter.
 */
export const getGestionCounts = cache(async (): Promise<GestionCounts> => {
  const v = await getViewer();
  if (!hasGestion(v) || !v) return NONE;
  const supabase = await createClient();
  const isAdmin = v.profile.is_admin;
  const secretary = isSecretary(v);
  const now = nowMs();
  let played = supabase
    .from("matches")
    .select("id, kind")
    .eq("status", "scheduled")
    .gte("kickoff", new Date(now - 14 * 86400 * 1000).toISOString())
    .lt("kickoff", new Date(now).toISOString());
  if (!isAdmin) played = played.in("team_id", v.staffTeamIds);
  const [{ count: pending }, { data: unscored }, { count: requests }] = await Promise.all([
    secretary ? supabase.from("club_members").select("user_id", { count: "exact", head: true }).eq("status", "pending") : { count: 0 },
    isAdmin || v.staffTeamIds.length ? played : { data: [] },
    secretary ? supabase.from("link_requests").select("id", { count: "exact", head: true }) : { count: 0 },
  ]);
  return { toScore: (unscored ?? []).filter((m) => !isPlateau(m)).length, pending: pending ?? 0, requests: requests ?? 0 };
});

/** Pastilles de la barre latérale : nombre d'actions en attente par rubrique. */
export function gestionBadges(c: GestionCounts): Record<string, number> {
  return { "/admin/matchs": c.toScore, "/admin/membres": c.pending + c.requests };
}
