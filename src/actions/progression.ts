"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { requireActive, requireStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getClub } from "@/lib/club";
import { check, opt, str } from "@/lib/form";
import { shortName, staffOf } from "@/lib/notify";
import { pushToUsers } from "@/lib/push";
import { POSITIONS, SKILL_IDS } from "@/lib/progression";

// Progression des joueurs (migration 0047). Les droits sont vérifiés par la base :
// famille (my_player_ids) pour ses joueurs, encadrement de l'équipe pour tout le reste.

function refresh(teamId?: string) {
  revalidatePath("/progression");
  if (teamId) revalidatePath(`/admin/equipes/${teamId}/progression`);
}

const rating = (form: FormData, k: string) => {
  const n = Number(str(form, k));
  return Number.isInteger(n) && n >= 1 && n <= 5 ? n : null;
};

// ---------------------------------------------------------------------------
// Objectifs personnels
// ---------------------------------------------------------------------------

export async function addGoal(form: FormData): Promise<string | void> {
  const v = await requireActive();
  const title = str(form, "title");
  if (title.length < 2 || title.length > 120) return "Un objectif de 2 à 120 caractères.";
  const supabase = await createClient();
  const { count } = await supabase
    .from("player_goals")
    .select("id", { count: "exact", head: true })
    .eq("player_id", str(form, "player_id"))
    .is("achieved_at", null);
  if ((count ?? 0) >= 3) return "Trois objectifs en cours au plus : valides-en un d'abord.";
  const { error } = await supabase.from("player_goals").insert({ player_id: str(form, "player_id"), title, author_id: v.profile.id });
  if (error) return "Objectif refusé.";
  refresh(str(form, "team_id"));
}

export async function checkinGoal(form: FormData): Promise<string | void> {
  const v = await requireActive();
  const r = rating(form, "rating");
  if (!r) return "Choisis une note de 1 à 5.";
  const supabase = await createClient();
  const { error } = await supabase.from("goal_checkins").insert({ goal_id: str(form, "goal_id"), rating: r, comment: opt(form, "comment"), author_id: v.profile.id });
  if (error) return "Point d'étape refusé.";
  refresh(str(form, "team_id"));
}

export async function setGoalAchieved(form: FormData) {
  await requireActive();
  const supabase = await createClient();
  const done = str(form, "done") === "1";
  check((await supabase.from("player_goals").update({ achieved_at: done ? new Date().toISOString() : null }).eq("id", str(form, "goal_id"))).error);
  refresh(str(form, "team_id"));
}

export async function deleteGoal(form: FormData) {
  await requireActive();
  const supabase = await createClient();
  check((await supabase.from("player_goals").delete().eq("id", str(form, "goal_id"))).error);
  refresh(str(form, "team_id"));
}

// ---------------------------------------------------------------------------
// Ressenti après match
// ---------------------------------------------------------------------------

export async function saveFeedback(form: FormData): Promise<string | void> {
  const v = await requireActive();
  const feeling = rating(form, "feeling");
  const fatigue = rating(form, "fatigue");
  if (!feeling || !fatigue) return "Choisis ton ressenti et ta fatigue.";
  const pain = form.get("pain") === "on";
  const matchId = str(form, "match_id");
  const playerId = str(form, "player_id");
  const supabase = await createClient();
  const { error } = await supabase.from("match_feedback").upsert(
    { match_id: matchId, player_id: playerId, feeling, fatigue, pain, comment: opt(form, "comment"), author_id: v.profile.id, updated_at: new Date().toISOString() },
    { onConflict: "match_id,player_id" },
  );
  if (error) return "Ressenti refusé : il se donne dans les 7 jours qui suivent le match.";

  // Une douleur prévient l'encadrement (sans le commentaire, qui reste dans l'appli).
  if (pain) {
    const club = await getClub();
    const [{ data: m }, { data: p }] = await Promise.all([
      supabase.from("matches").select("team_id, opponent").eq("id", matchId).maybeSingle(),
      supabase.from("players").select("first_name, last_name").eq("id", playerId).maybeSingle(),
    ]);
    if (m)
      after(async () => {
        const ids = await staffOf(m.team_id);
        await pushToUsers(club.id, ids, {
          title: `Douleur signalée : ${shortName(p)}`,
          body: `Après le match contre ${m.opponent}. À voir avant la prochaine séance.`,
          url: `/admin/equipes/${m.team_id}/progression`,
        });
      });
  }
  refresh();
}

// ---------------------------------------------------------------------------
// Carnet de compétences (encadrement) et postes préférés (famille)
// ---------------------------------------------------------------------------

export async function toggleSkill(form: FormData) {
  const v = await requireStaff();
  const skill = str(form, "skill");
  if (!SKILL_IDS.has(skill)) throw new Error("Compétence inconnue.");
  const playerId = str(form, "player_id");
  const supabase = await createClient();
  if (str(form, "acquired") === "1") check((await supabase.from("player_skills").delete().eq("player_id", playerId).eq("skill", skill)).error);
  else check((await supabase.from("player_skills").insert({ player_id: playerId, skill, author_id: v.profile.id })).error);
  refresh(str(form, "team_id"));
}

export async function savePositions(form: FormData): Promise<string | void> {
  await requireActive();
  const playerId = str(form, "player_id");
  const positions = [str(form, "pos1"), str(form, "pos2"), str(form, "pos3")].filter((p, i, all) => POSITIONS.includes(p) && all.indexOf(p) === i);
  const supabase = await createClient();
  const { error } = positions.length
    ? await supabase.from("player_positions").upsert({ player_id: playerId, positions, updated_at: new Date().toISOString() }, { onConflict: "player_id" })
    : await supabase.from("player_positions").delete().eq("player_id", playerId);
  if (error) return "Postes refusés.";
  refresh(str(form, "team_id"));
}
