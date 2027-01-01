"use server";

import { after } from "next/server";
import { revalidatePath } from "next/cache";
import { getViewer, requireBureau } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getClub } from "@/lib/club";
import { pushToUsers } from "@/lib/push";
import type { FormState } from "@/actions/auth";
import { str, check } from "@/lib/form";

export type InviteState = { code?: string; error?: string } | undefined;

/** Code d'invitation d'une équipe (créé au besoin, renouvelé sur demande). Encadrement de l'équipe et secrétariat : vérifié dans la base. */
export async function getInviteCode(_: InviteState, form: FormData): Promise<InviteState> {
  const v = await getViewer();
  if (!v || v.profile.status !== "active") return { error: "Connexion requise." };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("team_invite_code", { p_team: str(form, "team_id"), p_renew: form.get("renew") === "1" });
  if (error) return { error: error.message };
  return { code: data as string };
}

/** Un compte connecté demande à être rattaché à un joueur de l'équipe du lien. */
export async function requestLink(_: FormState, form: FormData): Promise<FormState> {
  const v = await getViewer();
  if (!v) return { error: "Connecte-toi d'abord." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("request_link", {
    p_code: str(form, "code"),
    p_child: str(form, "child_name"),
    p_kind: str(form, "kind") === "self" ? "self" : "parent",
  });
  if (error) return { error: error.message };
  revalidatePath("/admin/membres");
  return { ok: "Demande envoyée. Le secrétariat du club te rattache, tu recevras une notification." };
}

/** Le secrétariat accepte : compte validé et rattaché au joueur choisi. */
export async function approveLinkRequest(form: FormData) {
  const club = await getClub();
  await requireBureau("secretaire");
  const supabase = await createClient();
  const requestId = str(form, "request_id");
  const playerId = str(form, "player_id");
  if (!playerId) return;
  const { data: req } = await supabase.from("link_requests").select("user_id").eq("id", requestId).maybeSingle();
  check((await supabase.rpc("approve_link_request", { p_request: requestId, p_player: playerId })).error);
  if (req?.user_id) {
    after(() =>
      pushToUsers(club.id, [req.user_id], {
        title: club.name,
        body: "Ton compte est rattaché à ton joueur : convocations, matchs et messages de l'équipe sont dans l'appli.",
        url: "/",
      }),
    );
  }
  revalidatePath("/admin/membres");
}

export async function rejectLinkRequest(form: FormData) {
  await requireBureau("secretaire");
  const supabase = await createClient();
  check((await supabase.from("link_requests").delete().eq("id", str(form, "request_id"))).error);
  revalidatePath("/admin/membres");
}
