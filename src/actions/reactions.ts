"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireActive } from "@/lib/auth";
import { REACTIONS, type Reaction } from "@/lib/reactions";

/** Pose ou retire une réaction sur un but du club (la base vérifie le but et le compte). */
export async function toggleReaction(form: FormData) {
  const v = await requireActive();
  const matchId = String(form.get("match_id") ?? "");
  const eventId = String(form.get("event_id") ?? "");
  const reaction = String(form.get("reaction") ?? "") as Reaction;
  if (!REACTIONS.some((r) => r.key === reaction)) throw new Error("Réaction inconnue");
  const supabase = await createClient();
  const row = { event_id: eventId, user_id: v.profile.id, reaction };

  if (form.get("on") === "1") {
    const { error } = await supabase.from("goal_reactions").upsert(row, { ignoreDuplicates: true });
    if (error) throw new Error("Impossible de réagir à ce but.");
  } else {
    const { error } = await supabase.from("goal_reactions").delete().match(row);
    if (error) throw new Error("Impossible de retirer la réaction.");
  }
  revalidatePath(`/matchs/${matchId}`);
}
