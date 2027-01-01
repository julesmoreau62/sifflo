// Joueurs rattachés au compte connecté (ses enfants, et lui-même s'il joue), lus une fois par requête.
import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { getViewer } from "@/lib/auth";

export type FamilyPlayer = {
  id: string;
  first_name: string;
  last_name: string;
  user_id: string | null;
  birth_date: string | null;
  shirt_number: number | null;
  image_consent: boolean;
  image_consent_at: string | null;
  card_public: boolean;
  photo_path: string | null;
  strong_foot: string | null;
  joined_year: number | null;
  bio: string | null;
  team_players: { teams: { id: string; short_name: string } | null }[] | null;
  /** true pour moi-même (compte joueur), false pour un enfant */
  self: boolean;
};

/**
 * Mes enfants d'abord (par prénom), puis moi si je joue. `playerIds` du compte (my_player_ids) suffit :
 * un dirigeant qui voit tous les joueurs par la RLS ne reçoit ici que les siens.
 */
export const getFamily = cache(async (): Promise<FamilyPlayer[]> => {
  const v = await getViewer();
  if (!v || v.profile.status !== "active" || !v.playerIds.length) return [];
  const supabase = await createClient();
  const { data } = await supabase
    .from("players")
    .select("id, first_name, last_name, user_id, birth_date, shirt_number, image_consent, image_consent_at, card_public, photo_path, strong_foot, joined_year, bio, team_players(teams(id, short_name))")
    .in("id", v.playerIds)
    .order("first_name");
  return ((data ?? []) as unknown as Omit<FamilyPlayer, "self">[])
    .map((p) => ({ ...p, self: p.user_id === v.profile.id }))
    .sort((a, b) => Number(a.self) - Number(b.self));
});

/** Libellé de l'onglet : « Famille » pour un parent, « Ma saison » pour un joueur seul. */
export function familyTabLabel(players: FamilyPlayer[]) {
  if (!players.length) return null;
  return players.some((p) => !p.self) ? "Famille" : "Ma saison";
}
