"use server";

import { revalidatePath } from "next/cache";
import { requireActive } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { dbMessage } from "@/lib/db-error";
import { purgeDetachedPhotos } from "@/lib/player-photo-files";
import { forgetShared } from "@/lib/public-cache";

/** Le parent (ou le joueur majeur) accorde ou refuse le droit à l'image ; révocable à tout moment. */
export async function setImageConsent(form: FormData): Promise<string | void> {
  await requireActive();
  const consent = String(form.get("consent") ?? "");
  if (consent !== "1" && consent !== "0") return "Réponse invalide.";
  const supabase = await createClient();
  const playerId = String(form.get("player_id") ?? "");
  const { error } = await supabase.rpc("set_image_consent", { p_player: playerId, p_consent: consent === "1" });
  if (error) return dbMessage(error);
  if (consent === "0") await purgeDetachedPhotos(supabase, playerId);
  // Photo retirée ou rendue : la carte (cache partagé 60 s) est relue tout de suite
  await forgetShared(`joueur/${playerId}`);
  revalidatePath("/droit-image");
  revalidatePath("/");
}
