"use server";

import { revalidatePath } from "next/cache";
import { requireActive } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { check } from "@/lib/form";

// Lien de l'agenda familial (calendar_feeds) : un par compte et par club, droits vérifiés par la base.

export async function createCalendarFeed() {
  await requireActive();
  const supabase = await createClient();
  const { error } = await supabase.from("calendar_feeds").insert({});
  // Déjà créé (double clic) : rien à faire.
  if (error && !/duplicate|unique/i.test(error.message)) check(error);
  revalidatePath("/profil");
}

/** Nouveau lien : l'ancien cesse de fonctionner (lien partagé par erreur, téléphone perdu). */
export async function renewCalendarFeed() {
  const v = await requireActive();
  const supabase = await createClient();
  check((await supabase.from("calendar_feeds").delete().eq("user_id", v.profile.id)).error);
  check((await supabase.from("calendar_feeds").insert({})).error);
  revalidatePath("/profil");
}
