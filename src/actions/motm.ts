"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireActive } from "@/lib/auth";

export async function voteMotm(form: FormData) {
  const v = await requireActive();
  const matchId = String(form.get("match_id") ?? "");
  const playerId = String(form.get("player_id") ?? "");
  const supabase = await createClient();
  // Un vote par compte : on remplace le précédent (la base vérifie la fenêtre de 24 h et le candidat)
  const { error } = await supabase
    .from("motm_votes")
    .upsert({ match_id: matchId, voter_id: v.profile.id, player_id: playerId }, { onConflict: "match_id,voter_id" });
  if (error) throw new Error("Le vote est fermé ou ce joueur n'est pas candidat.");
  revalidatePath(`/matchs/${matchId}`);
  revalidatePath("/");
}
