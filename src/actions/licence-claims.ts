"use server";

import { after } from "next/server";
import { revalidatePath } from "next/cache";
import { requireActive, requireBureau, requireGestion } from "@/lib/auth";
import { createClient, createAdminClient } from "@/lib/supabase/server";
import { pushToUsers } from "@/lib/push";
import { shortName } from "@/lib/notify";
import { dbMessage } from "@/lib/db-error";
import { CLAIM_LABELS, type ClaimItem } from "@/lib/licences";
import { forgetClub, getClub } from "@/lib/club";
import { str } from "@/lib/form";
import type { FormState } from "@/actions/auth";

// Signalements des familles sur leur dossier d'inscription (licence_claims) : la famille signale,
// l'encadrement ou le bureau vérifie et coche le dossier. Droits vérifiés par la base.

/** Famille : « c'est fait » pour une pièce manquante. L'encadrement du joueur et le bureau concerné sont prévenus. */
export async function claimLicenceItem(form: FormData): Promise<string | void> {
  const v = await requireActive();
  const club = await getClub();
  const playerId = str(form, "player_id");
  const item = str(form, "item") as ClaimItem;
  if (!(item in CLAIM_LABELS)) return "Pièce inconnue.";
  const supabase = await createClient();
  const { error } = await supabase.rpc("claim_licence_item", { p_player: playerId, p_season: club.season, p_item: item });
  if (error) return dbMessage(error);

  after(async () => {
    const admin = createAdminClient();
    const role = item === "cotisation" ? "tresorier" : "secretaire";
    const [{ data: player }, { data: teams }, { data: bureau }] = await Promise.all([
      admin.from("players").select("first_name, last_name").eq("id", playerId).eq("club_id", club.id).maybeSingle(),
      admin.from("team_players").select("team_id").eq("player_id", playerId).eq("club_id", club.id),
      admin.from("club_members").select("user_id").eq("club_id", club.id).eq("status", "active").contains("roles", [role]),
    ]);
    const teamIds = (teams ?? []).map((t) => t.team_id);
    const { data: staff } = teamIds.length ? await admin.from("team_staff").select("team_id, user_id").in("team_id", teamIds) : { data: [] };
    const payload = (url: string) => ({
      title: `Dossier de ${shortName(player)}`,
      body: `La famille signale : ${CLAIM_LABELS[item].toLowerCase()}. À vérifier puis cocher dans le dossier.`,
      url,
    });
    // Le bureau sur la page des dossiers, chaque éducateur sur les dossiers de son équipe.
    const sent = new Set([v.profile.id]);
    const bureauIds = (bureau ?? []).map((r) => r.user_id).filter((id) => !sent.has(id));
    bureauIds.forEach((id) => sent.add(id));
    await pushToUsers(club.id, bureauIds, payload("/admin/dossiers"));
    for (const t of teamIds) {
      const ids = (staff ?? []).filter((s) => s.team_id === t && !sent.has(s.user_id)).map((s) => s.user_id);
      ids.forEach((id) => sent.add(id));
      await pushToUsers(club.id, ids, payload(`/admin/equipes/${t}/licences`));
    }
  });
  revalidatePath("/profil");
}

/** Encadrement ou bureau : signalement traité (pièce cochée) ou erroné. */
export async function dismissLicenceClaim(form: FormData): Promise<string | void> {
  await requireGestion();
  const club = await getClub();
  const supabase = await createClient();
  const { error, count } = await supabase
    .from("licence_claims")
    .delete({ count: "exact" })
    .eq("player_id", str(form, "player_id"))
    .eq("season", club.season)
    .eq("item", str(form, "item"));
  if (error) return dbMessage(error);
  if (!count) return "Action non autorisée.";
  revalidatePath("/admin/dossiers");
  const teamId = str(form, "team_id");
  if (teamId) revalidatePath(`/admin/equipes/${teamId}/licences`);
  revalidatePath("/profil");
}

/** Trésorier : lien de paiement en ligne de la cotisation (vide pour le retirer). */
export async function saveFeePaymentUrl(_: FormState, form: FormData): Promise<FormState> {
  await requireBureau("tresorier");
  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_set_fee_payment_url", { p_url: str(form, "fee_payment_url") });
  if (error) return { error: dbMessage(error) };
  await forgetClub();
  revalidatePath("/profil");
  revalidatePath("/admin/dossiers/tarifs");
  return { ok: "Lien enregistré : les familles qui ont un reste dû le voient dans leur profil." };
}
