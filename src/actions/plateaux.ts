"use server";

import { revalidatePath } from "next/cache";
import { requireStaff, canManageTeam } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { dbMessage } from "@/lib/db-error";
import { str } from "@/lib/form";

const goals = (f: FormData, k: string) => {
  const n = Number(str(f, k));
  return Number.isInteger(n) && n >= 0 && n <= 99 ? n : null;
};

async function hostedPlateau(matchId: string) {
  const v = await requireStaff();
  const supabase = await createClient();
  const { data: m } = await supabase.from("matches").select("team_id, kind, is_home").eq("id", matchId).maybeSingle();
  if (!m || !canManageTeam(v, m.team_id)) return { error: "Action non autorisée." } as const;
  if (m.kind !== "plateau" || !m.is_home) return { error: "Réservé aux plateaux organisés chez nous." } as const;
  return { v, supabase } as const;
}

/** L'éducateur saisit une rencontre du plateau (y compris entre deux clubs invités). */
export async function addPlateauGame(form: FormData): Promise<string | void> {
  const matchId = str(form, "match_id");
  const ctx = await hostedPlateau(matchId);
  if ("error" in ctx) return ctx.error;
  const home = str(form, "home_club");
  const away = str(form, "away_club");
  const hg = goals(form, "home_goals");
  const ag = goals(form, "away_goals");
  if (!home || !away) return "Indique les deux clubs.";
  if (home.toLocaleLowerCase("fr-FR") === away.toLocaleLowerCase("fr-FR")) return "Un club ne joue pas contre lui-même.";
  if (hg === null || ag === null) return "Score invalide.";
  const { error } = await ctx.supabase.from("plateau_games").insert({
    match_id: matchId,
    home_club: home,
    away_club: away,
    home_goals: hg,
    away_goals: ag,
    created_by: ctx.v.profile.id,
  });
  if (error) return dbMessage(error);
  revalidatePath(`/admin/matchs/${matchId}/rencontres`);
}

export async function deletePlateauGame(form: FormData): Promise<string | void> {
  const matchId = str(form, "match_id");
  const ctx = await hostedPlateau(matchId);
  if ("error" in ctx) return ctx.error;
  const { error } = await ctx.supabase.from("plateau_games").delete().eq("id", str(form, "id")).eq("match_id", matchId);
  if (error) return dbMessage(error);
  revalidatePath(`/admin/matchs/${matchId}/rencontres`);
}
