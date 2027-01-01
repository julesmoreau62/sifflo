"use server";

import { after } from "next/server";
import { revalidatePath } from "next/cache";
import { requireActive } from "@/lib/auth";
import { createClient, createAdminClient } from "@/lib/supabase/server";
import { pushToUsers } from "@/lib/push";
import { fmtDateOnly, parisToday } from "@/lib/dates";
import type { FormState } from "@/actions/auth";
import { getClub } from "@/lib/club";
import { str } from "@/lib/form";

const isDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));

const period = (from: string, to: string) =>
  from === to ? `le ${fmtDateOnly(from)}` : `du ${fmtDateOnly(from)} au ${fmtDateOnly(to)}`;

/**
 * Le parent (ou le joueur) prévient d'une absence, pour un ou plusieurs de ses joueurs à la fois
 * (vacances en famille) ; les convocations concernées passent à « absent » (migration 0008).
 */
export async function addAbsence(_: FormState, form: FormData): Promise<FormState> {
  const club = await getClub();
  const v = await requireActive();
  const playerIds = [...new Set(form.getAll("player_id").map(String).filter(Boolean))];
  const from = str(form, "starts_on");
  const to = str(form, "ends_on") || from;
  const reason = str(form, "reason").slice(0, 120) || null;

  if (!playerIds.length) return { error: "Choisis au moins un joueur." };
  if (!isDate(from) || !isDate(to)) return { error: "Dates invalides." };
  if (to < from) return { error: "La date de fin est avant la date de début." };
  if (to < parisToday()) return { error: "Cette période est déjà passée." };
  if (Date.parse(to) - Date.parse(from) > 366 * 86400e3) return { error: "Une absence ne peut pas dépasser un an." };

  const supabase = await createClient();
  const { data: players } = await supabase.from("players").select("id, first_name, last_name").in("id", playerIds);
  if (players?.length !== playerIds.length) return { error: "Impossible d'enregistrer cette absence." };
  const { error } = await supabase
    .from("player_absences")
    .insert(playerIds.map((id) => ({ player_id: id, starts_on: from, ends_on: to, reason, created_by: v.profile.id })));
  if (error) return { error: "Impossible d'enregistrer cette absence." };

  // Prévenir l'encadrement des équipes de chaque joueur (sauf l'auteur s'il en fait partie)
  after(async () => {
    const admin = createAdminClient();
    for (const player of players) {
      const { data: teams } = await admin.from("team_players").select("team_id, teams(short_name)").eq("player_id", player.id);
      const teamIds = (teams ?? []).map((t) => t.team_id);
      if (!teamIds.length) continue;
      const { data: staff } = await admin.from("team_staff").select("user_id").in("team_id", teamIds);
      const names = (teams ?? [])
        .map((t) => (t.teams as unknown as { short_name: string } | null)?.short_name)
        .filter(Boolean)
        .join(", ");
      await pushToUsers(club.id, (staff ?? []).map((s) => s.user_id).filter((id) => id !== v.profile.id),
        {
          title: `Absence · ${player.first_name} ${player.last_name.slice(0, 1)}.${names ? ` (${names})` : ""}`,
          body: `Absent ${period(from, to)}${reason ? ` · ${reason}` : ""}.`,
          url: "/absences",
        },
      );
    }
  });

  revalidatePath("/", "layout");
  return { ok: `Absence enregistrée ${period(from, to)}${players.length > 1 ? ` pour ${players.map((p) => p.first_name).join(" et ")}` : ""}. Les convocations de ces jours passent à « absent ».` };
}

export async function deleteAbsence(form: FormData) {
  await requireActive();
  const supabase = await createClient();
  const { error } = await supabase.from("player_absences").delete().eq("id", str(form, "absence_id"));
  if (error) throw new Error("Impossible de supprimer cette absence.");
  revalidatePath("/", "layout");
}
