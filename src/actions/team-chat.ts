"use server";

import { after } from "next/server";
import { revalidatePath } from "next/cache";
import { requireActive, requireAdmin, type Viewer } from "@/lib/auth";
import { createClient, createAdminClient } from "@/lib/supabase/server";
import { pushToUsers } from "@/lib/push";
import { shortName } from "@/lib/notify";
import { dbMessage } from "@/lib/db-error";
import { getClub } from "@/lib/club";
import { str } from "@/lib/form";
import { CHAT_MAX } from "@/lib/team-chat";

// Chat d'équipe (0053) : équipes seniors et vétérans, encadrement et joueurs majeurs seulement.
// Tous les droits sont vérifiés par la base (post_team_chat, delete_team_chat…) ; un mineur n'y a jamais accès.

const UUID = /^[0-9a-f-]{36}$/i;

/** Prévient les membres du chat, sans le texte du message (au plus une fois par quart d'heure, géré par la base). */
async function notifyChat(v: Viewer, teamId: string, messageId: string) {
  const club = await getClub();
  after(async () => {
    const admin = createAdminClient();
    const [{ data: users }, { data: team }] = await Promise.all([
      admin.rpc("team_chat_notify", { p_message: messageId }),
      admin.from("teams").select("short_name").eq("id", teamId).eq("club_id", club.id).maybeSingle(),
    ]);
    const ids = ((users ?? []) as { user_id: string }[]).map((r) => r.user_id);
    if (!ids.length) return;
    await pushToUsers(club.id, ids, {
      title: `Chat ${team?.short_name ?? "de l'équipe"}`,
      body: `Nouveau message de ${shortName(v.profile)}`,
      url: `/equipes/${teamId}/chat`,
    });
  });
}

const chatPath = (teamId: string) => `/equipes/${teamId}/chat`;

/** Nouveau message dans le chat d'une équipe. */
export async function postTeamChat(form: FormData): Promise<string | void> {
  const v = await requireActive();
  const teamId = str(form, "team_id");
  const body = str(form, "body");
  if (!UUID.test(teamId)) return "Équipe introuvable.";
  if (!body) return "Écris ton message.";
  if (body.length > CHAT_MAX) return `Message trop long (${CHAT_MAX} caractères au plus).`;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("post_team_chat", { p_team: teamId, p_body: body });
  if (error) return dbMessage(error);
  await notifyChat(v, teamId, data as string);
  revalidatePath(chatPath(teamId));
}

/** L'auteur supprime son message, ou l'encadrement le masque (motif facultatif). */
export async function deleteTeamChat(form: FormData): Promise<string | void> {
  await requireActive();
  const teamId = str(form, "team_id");
  const messageId = str(form, "message_id");
  if (!UUID.test(messageId)) return "Message introuvable.";
  const reason = str(form, "reason").slice(0, 200);
  const supabase = await createClient();
  const { error } = await supabase.rpc("delete_team_chat", { p_message: messageId, p_reason: reason || null });
  if (error) return dbMessage(error);
  if (UUID.test(teamId)) revalidatePath(chatPath(teamId));
}

/** Signalement d'un message aux dirigeants du club. */
export async function reportTeamChat(form: FormData): Promise<string | void> {
  await requireActive();
  const messageId = str(form, "message_id");
  if (!UUID.test(messageId)) return "Message introuvable.";
  const reason = str(form, "reason").slice(0, 300);
  const supabase = await createClient();
  const { error } = await supabase.rpc("report_team_chat", { p_message: messageId, p_reason: reason || null });
  if (error) return dbMessage(error);
  const club = await getClub();
  after(async () => {
    // Les dirigeants sont prévenus qu'il y a un signalement, sans le texte du message.
    const admin = createAdminClient();
    const { data: admins } = await admin.from("club_members").select("user_id").eq("club_id", club.id).eq("status", "active").eq("is_admin", true);
    await pushToUsers(club.id, (admins ?? []).map((a) => a.user_id), {
      title: "Message signalé",
      body: "Un message d'un chat d'équipe a été signalé. À examiner dans Gérer › Signalements.",
      url: "/admin/signalements",
    });
  });
}

/** Couper ou rétablir les notifications d'un chat. */
export async function muteTeamChat(form: FormData): Promise<string | void> {
  await requireActive();
  const teamId = str(form, "team_id");
  if (!UUID.test(teamId)) return "Équipe introuvable.";
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_team_chat_muted", { p_team: teamId, p_muted: str(form, "muted") === "1" });
  if (error) return dbMessage(error);
  revalidatePath(chatPath(teamId));
}

/** Chat affiché à l'écran : marqué comme lu (appelé par le navigateur, pas au préchargement). */
export async function markTeamChatRead(teamId: string) {
  await requireActive();
  if (!UUID.test(teamId)) return;
  const supabase = await createClient();
  await supabase.rpc("mark_team_chat_read", { p_team: teamId });
}

/** Un dirigeant classe les signalements d'un message : « rien à redire » ou masquage. */
export async function resolveTeamChatReport(form: FormData): Promise<string | void> {
  await requireAdmin();
  const messageId = str(form, "message_id");
  if (!UUID.test(messageId)) return "Message introuvable.";
  const supabase = await createClient();
  const { error } = await supabase.rpc("resolve_team_chat_report", { p_message: messageId, p_hide: str(form, "hide") === "1" });
  if (error) return dbMessage(error);
  revalidatePath("/admin/signalements");
}
