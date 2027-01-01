// Lecture de mes points d'activité (my_engagement, migration 0048), pour les composants serveur.
import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { getClub } from "@/lib/club";
import { seasonStart } from "@/lib/sport-data";
import { parisToday } from "@/lib/dates";
import { engagementSummary, SUPPORTER_SCALE, type EngagementRow } from "@/lib/engagement";
import { getViewer } from "@/lib/auth";

/** Points, niveau et série de la saison pour le compte connecté (une seule requête, partagée dans la page). */
export const loadEngagement = cache(async () => {
  const [club, supabase, v] = await Promise.all([getClub(), createClient(), getViewer()]);
  const { data, error } = await supabase.rpc("my_engagement", { p_since: seasonStart(club.season) });
  if (error) return null; // migration 0048 absente : la carte ne s'affiche pas
  // Supporter : ni joueur rattaché, ni équipe encadrée, pas dirigeant → paliers réduits
  const supporter = !!v && !v.playerIds.length && !v.staffTeamIds.length && !v.profile.is_admin;
  return { ...engagementSummary((data ?? []) as EngagementRow[], parisToday(), supporter ? SUPPORTER_SCALE : 1), scale: supporter ? SUPPORTER_SCALE : 1 };
});
