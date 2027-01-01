"use server";

import { after } from "next/server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireActive, type Viewer } from "@/lib/auth";
import { createClient, createAdminClient } from "@/lib/supabase/server";
import { pushToUsers } from "@/lib/push";
import { shortName } from "@/lib/notify";
import { dbMessage } from "@/lib/db-error";
import { getClub } from "@/lib/club";
import { str } from "@/lib/form";
import type { FormState } from "@/actions/auth";

// Échanges privés famille ↔ encadrement (staff_threads) : les droits des deux côtés sont vérifiés
// par la base (open_staff_thread, post_staff_message). Un mineur n'y participe jamais.

const UUID = /^[0-9a-f-]{36}$/i;

/** Prévient les autres participants, sans le texte du message (il reste dans l'appli). */
async function notifyThread(v: Viewer, threadId: string) {
  const club = await getClub();
  after(async () => {
    const admin = createAdminClient();
    const [{ data: users }, { data: t }] = await Promise.all([
      admin.rpc("staff_thread_audience", { p_thread: threadId }),
      admin.from("staff_threads").select("subject, players(first_name, last_name), teams(short_name)").eq("id", threadId).eq("club_id", club.id).maybeSingle(),
    ]);
    if (!t) return;
    const ids = ((users ?? []) as { user_id: string }[]).map((r) => r.user_id).filter((id) => id !== v.profile.id);
    const team = (t.teams as unknown as { short_name: string } | null)?.short_name ?? "";
    await pushToUsers(club.id, ids, {
      title: `Message de ${shortName(v.profile)} · ${team}`,
      body: `À propos de ${shortName(t.players as unknown as { first_name: string; last_name: string })} : ${t.subject}`,
      url: `/echanges/${threadId}`,
    });
  });
}

/** Nouvel échange : « équipe|joueur », objet et premier message, puis ouverture de l'échange. */
export async function openThread(_: FormState, form: FormData): Promise<FormState> {
  const v = await requireActive();
  const [teamId, playerId] = str(form, "about").split("|");
  const subject = str(form, "subject").slice(0, 120);
  const body = str(form, "body");
  if (!UUID.test(teamId ?? "") || !UUID.test(playerId ?? "")) return { error: "Choisis le joueur concerné." };
  if (!subject) return { error: "Indique l'objet du message." };
  if (!body) return { error: "Écris ton message." };
  if (body.length > 2000) return { error: "Message trop long (2000 caractères au plus)." };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("open_staff_thread", { p_team: teamId, p_player: playerId, p_subject: subject, p_body: body });
  if (error) return { error: dbMessage(error) };
  const id = data as string;
  await notifyThread(v, id);
  revalidatePath("/echanges");
  redirect(`/echanges/${id}`);
}

/** Réponse dans un échange. */
export async function replyThread(form: FormData): Promise<string | void> {
  const v = await requireActive();
  const threadId = str(form, "thread_id");
  const body = str(form, "body");
  if (!body) return "Écris ton message.";
  if (body.length > 2000) return "Message trop long (2000 caractères au plus).";
  const supabase = await createClient();
  const { error } = await supabase.rpc("post_staff_message", { p_thread: threadId, p_body: body });
  if (error) return dbMessage(error);
  await notifyThread(v, threadId);
  revalidatePath(`/echanges/${threadId}`);
  revalidatePath("/echanges");
}

/** Échange ouvert à l'écran : marqué comme lu (appelé par le navigateur, pas au préchargement). */
export async function markThreadRead(threadId: string) {
  await requireActive();
  if (!UUID.test(threadId)) return;
  const supabase = await createClient();
  await supabase.rpc("mark_staff_thread_read", { p_thread: threadId });
}
