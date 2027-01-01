"use server";

import { after } from "next/server";
import { revalidatePath } from "next/cache";
import { requireActive, requireStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { pushToUsers } from "@/lib/push";
import { getClub } from "@/lib/club";
import type { FormState } from "@/actions/auth";

/** Marque comme lus les messages affichés (la base refuse ceux que je ne peux pas voir). */
export async function markMessagesRead(ids: string[]) {
  const v = await requireActive();
  const list = [...new Set(ids)].filter((id) => /^[0-9a-f-]{36}$/i.test(id)).slice(0, 100);
  if (!list.length) return;
  const supabase = await createClient();
  await supabase
    .from("message_reads")
    .upsert(list.map((message_id) => ({ message_id, user_id: v.profile.id })), { onConflict: "message_id,user_id", ignoreDuplicates: true });
}

/** Relance uniquement les personnes qui n'ont pas encore lu (une fois toutes les 12 h au plus). */
export async function remindUnread(_: FormState, form: FormData): Promise<FormState> {
  const club = await getClub();
  await requireStaff();
  const id = String(form.get("message_id") ?? "");
  const supabase = await createClient();
  const { data: msg } = await supabase.from("messages").select("id, title, team_id, teams(short_name)").eq("id", id).maybeSingle();
  if (!msg) return { error: "Message introuvable." };
  const { data, error } = await supabase.rpc("message_remind", { p_message: id });
  if (error) return { error: "Réservé à l'encadrement." };
  const ids = ((data ?? []) as { user_id: string }[]).map((r) => r.user_id);
  if (!ids.length) return { ok: "Rien à relancer : tout le monde a lu, ou une relance a déjà été faite il y a moins de 12 h." };

  const from = (msg.teams as unknown as { short_name: string } | null)?.short_name ?? club.name;
  after(() => pushToUsers(club.id, ids, { title: `Rappel · ${from}`, body: `Message à lire : ${msg.title}`, url: "/messages" }));
  revalidatePath(`/messages/${id}`);
  return { ok: `Rappel envoyé à ${ids.length} personne${ids.length > 1 ? "s" : ""} qui n'avai${ids.length > 1 ? "en" : ""}t pas lu.` };
}
