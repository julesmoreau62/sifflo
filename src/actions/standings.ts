"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireStaff, canManageTeam } from "@/lib/auth";
import { getClub } from "@/lib/club";

const NUM = /^-?\d+$/;

/**
 * Remplace le classement d'une équipe à partir d'un texte collé
 * (une ligne par équipe : rang, nom, J, G, N, P, BP, BC, Pts),
 * séparé par des tabulations, des points-virgules ou plusieurs espaces.
 */
export async function saveStandings(form: FormData) {
  const club = await getClub();
  const v = await requireStaff();
  const teamId = String(form.get("team_id") ?? "");
  if (!canManageTeam(v, teamId)) throw new Error("Non autorisé");
  const raw = String(form.get("table") ?? "");
  const clubName = String(form.get("club_name") ?? club.name).trim().toLowerCase();

  const rows = raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .map((line, i) => {
      const cells = line.split(/\t|;|\s{2,}/).map((c) => c.trim()).filter(Boolean);
      // Rang facultatif en tête ; le nom est la première cellule non numérique
      const nameIdx = cells.findIndex((c) => !NUM.test(c));
      if (nameIdx < 0) return null;
      const pos = nameIdx > 0 && NUM.test(cells[0]) ? Number(cells[0]) : i + 1;
      const name = cells[nameIdx];
      const n = cells.slice(nameIdx + 1).filter((c) => NUM.test(c)).map(Number);
      const [played = 0, won = 0, drawn = 0, lost = 0, gf = 0, ga = 0, pts] = n;
      return {
        team_id: teamId,
        position: pos,
        team_name: name,
        is_club: name.toLowerCase().includes(clubName),
        played,
        won,
        drawn,
        lost,
        goals_for: gf,
        goals_against: ga,
        points: pts ?? won * 3 + drawn,
      };
    })
    .filter((r): r is NonNullable<typeof r> => !!r);

  const supabase = await createClient();
  const del = await supabase.from("standings").delete().eq("team_id", teamId);
  if (del.error) throw new Error(del.error.message);
  if (rows.length) {
    const ins = await supabase.from("standings").insert(rows);
    if (ins.error) throw new Error(ins.error.message);
  }
  const zones = await supabase
    .from("teams")
    .update({ standings_up: Number(form.get("up") || 0), standings_down: Number(form.get("down") || 0) })
    .eq("id", teamId);
  // Seuls les dirigeants modifient la fiche équipe : on ignore l'erreur pour un éducateur
  void zones;
  revalidatePath(`/equipes/${teamId}`);
  revalidatePath(`/admin/equipes/${teamId}`);
}
