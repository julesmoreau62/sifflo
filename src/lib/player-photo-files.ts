import "server-only";
import type { createClient } from "@/lib/supabase/server";

/**
 * Supprime du stockage les photos d'un joueur qui ne sont plus sur sa carte (droit à l'image retiré :
 * la base détache la photo, le fichier doit disparaître aussi). Sans effet si l'auteur n'en a pas le droit.
 */
export async function purgeDetachedPhotos(supabase: Awaited<ReturnType<typeof createClient>>, playerId: string) {
  const [{ data: files }, { data: p }] = await Promise.all([
    supabase.storage.from("players").list(playerId),
    supabase.from("players").select("photo_path").eq("id", playerId).maybeSingle(),
  ]);
  const stale = (files ?? []).map((f) => `${playerId}/${f.name}`).filter((path) => path !== p?.photo_path);
  if (stale.length) await supabase.storage.from("players").remove(stale);
}
