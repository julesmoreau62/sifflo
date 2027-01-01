import "server-only";
import { cache } from "react";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { forgetStoredClub, loadClub, type Club } from "@/lib/club-lookup";

export type { Club };

/** Le club de cette installation. Page 404 tant qu'il n'est pas créé (le proxy affiche déjà un message). */
export const getClub = cache(async (): Promise<Club> => {
  const club = await loadClub((await headers()).get("host"));
  if (!club) notFound();
  return club;
});

/** Après une modification des réglages du club : sa fiche est relue partout d'ici une minute, ici tout de suite. */
export async function forgetClub() {
  await forgetStoredClub((await headers()).get("host"));
}
