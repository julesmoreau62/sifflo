"use server";

import { after } from "next/server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireStaff, canManageTeam } from "@/lib/auth";
import { pushToUsers } from "@/lib/push";
import { fmtDateTime } from "@/lib/dates";
import { fixtureLabel } from "@/lib/matches";
import { OFFICIAL_ROLES, OFFICIAL_LABELS, type OfficialRole } from "@/lib/officials";
import { getClub } from "@/lib/club";
import { str } from "@/lib/form";

/** Désigne (ou retire) l'arbitre, l'assistant ou le délégué d'un match à domicile. La personne est prévenue. */
export async function setOfficial(form: FormData): Promise<string | void> {
  const club = await getClub();
  const v = await requireStaff();
  const supabase = await createClient();
  const matchId = str(form, "match_id");
  const role = str(form, "role") as OfficialRole;
  const userId = str(form, "user_id");
  if (!OFFICIAL_ROLES.includes(role)) return "Rôle inconnu.";

  const { data: m } = await supabase
    .from("matches")
    .select("id, team_id, kind, opponent, is_home, kickoff, time_tbc, teams(short_name)")
    .eq("id", matchId)
    .maybeSingle();
  if (!m || !canManageTeam(v, m.team_id)) return "Réservé à l'encadrement de l'équipe.";
  if (!m.is_home || m.kind !== "match") return "Seulement pour les matchs à domicile.";

  const { data: current } = await supabase.from("match_officials").select("user_id").eq("match_id", matchId).eq("role", role).maybeSingle();
  if ((current?.user_id ?? "") === userId) return;

  if (!userId) {
    const { error } = await supabase.from("match_officials").delete().eq("match_id", matchId).eq("role", role);
    if (error) return "Impossible de retirer la désignation.";
  } else {
    const { error } = await supabase
      .from("match_officials")
      .upsert({ match_id: matchId, role, user_id: userId, assigned_by: v.profile.id, reminded_at: null }, { onConflict: "match_id,role" });
    if (error) return "Impossible d'enregistrer la désignation.";
    if (userId !== v.profile.id) {
      const team = (m.teams as unknown as { short_name: string } | null)?.short_name ?? "";
      after(() =>
        pushToUsers(club.id, [userId], {
          title: `Désignation · ${OFFICIAL_LABELS[role]}`,
          body: `${team} · ${fixtureLabel(m, club)}, ${m.time_tbc ? "horaire à confirmer" : fmtDateTime(m.kickoff)}. Rappel la veille.`,
          url: `/matchs/${matchId}`,
        }),
      );
    }
  }
  revalidatePath(`/matchs/${matchId}`);
  revalidatePath(`/admin/matchs/${matchId}`);
  revalidatePath("/");
}
