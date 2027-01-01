// Chargement d'une carte de joueur (composants serveur et visuels).
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { getClub } from "@/lib/club";
import { seasonStart } from "@/lib/sport-data";
import type { PlayerCard } from "@/lib/player-card";
import { sharedRead, must } from "@/lib/public-cache";

const CAREER_START = "2000-01-01T00:00:00Z";

/** Carte publique (null pour un mineur ou une carte masquée) : toute la carrière au club, et la saison en cours. */
export const loadPlayerCard = cache(async (id: string) => {
  if (!/^[0-9a-f-]{36}$/.test(id)) return null;
  const [club, supabase] = await Promise.all([getClub(), createClient()]);
  // Carte publique (identique pour tous) : partagée 60 s entre les visiteurs (src/lib/public-cache.ts),
  // oubliée à chaque modification de la carte ou du droit à l'image (actions/player-card.ts, actions/consent.ts)
  const data = await sharedRead(`joueur/${id}`, 60, supabase, async (db) => must(await db.rpc("player_card", { p_player: id, p_since: CAREER_START }), "Carte du joueur"));
  const career = (data ?? null) as PlayerCard | null;
  if (!career) return null;
  const since = new Date(seasonStart(club.season)).getTime();
  const season: PlayerCard = { ...career, matches: career.matches.filter((m) => new Date(m.kickoff).getTime() >= since) };
  return { career, season };
});
