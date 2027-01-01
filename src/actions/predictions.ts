"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireActive } from "@/lib/auth";
import { str } from "@/lib/form";

/** Score saisi : un entier de 0 à 30, sinon null. */
function score(form: FormData, key: string): number | null {
  const raw = str(form, key);
  if (!/^\d{1,2}$/.test(raw)) return null;
  const n = Number(raw);
  return n <= 30 ? n : null;
}

/**
 * Enregistre ou remplace mon pronostic. La base vérifie que le match est encore ouvert
 * (programmé, pas commencé, pas un plateau). Renvoie un message en cas de refus (voir ActionForm).
 */
export async function savePrediction(form: FormData): Promise<string | void> {
  const v = await requireActive();
  const matchId = str(form, "match_id");
  const scoreFor = score(form, "score_for");
  const scoreAgainst = score(form, "score_against");
  if (!matchId || scoreFor === null || scoreAgainst === null) return "Indique un score entre 0 et 30 pour chaque équipe.";
  // Buteur facultatif (migration 0048) : la base vérifie qu'il joue dans l'équipe du match
  const rawScorer = str(form, "scorer_id");
  const scorer = /^[0-9a-f-]{36}$/i.test(rawScorer) ? rawScorer : null;
  const supabase = await createClient();
  const row = { match_id: matchId, user_id: v.profile.id, score_for: scoreFor, score_against: scoreAgainst, ...(form.has("scorer_id") ? { scorer_id: scorer } : {}) };
  const { error } = await supabase.from("predictions").upsert(row, { onConflict: "match_id,user_id" });
  if (error) return /buteur/i.test(error.message) ? "Choisis un buteur dans l'équipe du match." : "Les pronostics sont fermés pour ce match.";
  revalidatePath(`/matchs/${matchId}`);
  revalidatePath("/pronostics");
}

// ---------- Mini-ligues (migration 0043) ----------
// Créer et rejoindre passent par des fonctions de la base (code, limites) ; leurs messages sont en français.

const leagueError = (message: string) =>
  /ligue|code|membres|Donne un nom|validés/i.test(message) ? message.replace(/^.*?: /, "") : "Impossible pour le moment. Réessaie dans un instant.";

export async function createLeague(form: FormData): Promise<string | void> {
  await requireActive();
  const name = str(form, "name");
  if (!name) return "Donne un nom à ta ligue.";
  const supabase = await createClient();
  const { error } = await supabase.rpc("create_prediction_league", { p_name: name });
  if (error) return leagueError(error.message);
  revalidatePath("/pronostics");
}

export async function joinLeague(form: FormData): Promise<string | void> {
  await requireActive();
  const code = str(form, "code").toUpperCase();
  if (!/^[A-Z0-9]{6}$/.test(code)) return "Le code d'une ligue fait 6 caractères.";
  const supabase = await createClient();
  const { error } = await supabase.rpc("join_prediction_league", { p_code: code });
  if (error) return leagueError(error.message);
  revalidatePath("/pronostics");
}

/** Quitter une ligue (membre) ou la supprimer (créateur) : la base n'autorise que ces deux cas. */
export async function leaveLeague(form: FormData): Promise<string | void> {
  const v = await requireActive();
  const id = str(form, "league_id");
  const supabase = await createClient();
  const { data: own } = await supabase.from("prediction_leagues").select("owner_id").eq("id", id).maybeSingle();
  const { error } = own?.owner_id === v.profile.id
    ? await supabase.from("prediction_leagues").delete().eq("id", id)
    : await supabase.from("prediction_league_members").delete().eq("league_id", id).eq("user_id", v.profile.id);
  if (error) return "Impossible pour le moment. Réessaie dans un instant.";
  revalidatePath("/pronostics");
}
