"use server";

import { after } from "next/server";
import { revalidatePath } from "next/cache";
import { requireActive, requireStaff, canManageTeam } from "@/lib/auth";
import { createClient, createAdminClient } from "@/lib/supabase/server";
import { pushToUsers } from "@/lib/push";
import { staffOf, shortName } from "@/lib/notify";
import { dbMessage } from "@/lib/db-error";
import { fmtDateTime } from "@/lib/dates";
import { getClub } from "@/lib/club";
import { str } from "@/lib/form";
import { overridesSomeoneElse, notifyOverride } from "@/lib/answer-override";

/** Le parent (ou le joueur) prévient : présent ou absent à la séance. */
export async function respondTraining(form: FormData): Promise<string | void> {
  const club = await getClub();
  const v = await requireActive();
  const trainingId = str(form, "training_id");
  const playerId = str(form, "player_id");
  const response = str(form, "response");
  if (response !== "present" && response !== "absent") return "Réponse invalide.";
  const supabase = await createClient();
  const { data: prev } = await supabase
    .from("training_players")
    .select("response, responded_by")
    .eq("training_id", trainingId)
    .eq("player_id", playerId)
    .maybeSingle();
  const { error } = await supabase.rpc("respond_training", { p_training: trainingId, p_player: playerId, p_response: response });
  if (error) return dbMessage(error);

  // Parent et ado répondent tous les deux : celui dont la réponse est remplacée est prévenu
  if (overridesSomeoneElse(prev, v.profile.id, response)) {
    after(() =>
      notifyOverride({
        clubId: club.id,
        previousAuthor: prev!.responded_by!,
        author: v.profile.first_name,
        playerId,
        response,
        title: "Entraînement",
        url: `/entrainements/${trainingId}`,
      }),
    );
  }

  // Une absence est signalée à l'encadrement (sauf si c'est lui qui la saisit)
  if (response === "absent") {
    after(async () => {
      const admin = createAdminClient();
      const [{ data: t }, { data: p }] = await Promise.all([
        admin.from("trainings").select("team_id, starts_at, teams(short_name)").eq("id", trainingId).maybeSingle(),
        admin.from("players").select("first_name, last_name").eq("id", playerId).maybeSingle(),
      ]);
      if (!t) return;
      const ids = (await staffOf(t.team_id)).filter((id) => id !== v.profile.id);
      const team = (t.teams as unknown as { short_name: string } | null)?.short_name ?? "";
      await pushToUsers(club.id, ids, {
        title: `Entraînement · ${team}`,
        body: `${shortName(p)} sera absent ${fmtDateTime(t.starts_at)}.`,
        url: `/entrainements/${trainingId}`,
      });
    });
  }
  revalidatePath(`/entrainements/${trainingId}`);
  revalidatePath("/");
}

/** L'éducateur fait l'appel : cases cochées = présents, les autres joueurs de l'effectif = absents. */
export async function saveTrainingRollCall(form: FormData): Promise<string | void> {
  const v = await requireStaff();
  const trainingId = str(form, "training_id");
  const supabase = await createClient();
  const { data: t } = await supabase.from("trainings").select("team_id").eq("id", trainingId).maybeSingle();
  if (!t || !canManageTeam(v, t.team_id)) return "Action non autorisée.";

  const { data: roster } = await supabase.from("team_players").select("player_id").eq("team_id", t.team_id);
  const here = new Set(form.getAll("attended").map(String));
  const now = new Date().toISOString();
  const rows = (roster ?? []).map((r) => ({
    training_id: trainingId,
    player_id: r.player_id,
    attended: here.has(r.player_id),
    checked_by: v.profile.id,
    checked_at: now,
  }));
  if (!rows.length) return "L'effectif est vide.";
  // Table à part (réservée à l'encadrement) : la réponse du parent reste intacte
  const { error } = await supabase.from("training_attendance").upsert(rows, { onConflict: "training_id,player_id" });
  if (error) return dbMessage(error);
  revalidatePath(`/entrainements/${trainingId}`);
  revalidatePath(`/admin/equipes/${t.team_id}`);
}
