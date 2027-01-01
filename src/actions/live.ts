"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireStaff, canManageTeam } from "@/lib/auth";
import { notifyTeamAndFollowers } from "@/lib/notify";
import { notifyPredictionResults } from "@/lib/prediction-notify";
import { liveMinute } from "@/lib/live";
import { getClub } from "@/lib/club";
import { str, check, clickTime, opId, isDuplicate } from "@/lib/form";

type M = {
  id: string;
  team_id: string;
  opponent: string;
  is_home: boolean;
  status: string;
  period: number;
  live_started_at: string | null;
  second_half_at: string | null;
  score_for: number | null;
  score_against: number | null;
  teams: { short_name: string; half_minutes: number } | null;
};

async function load(id: string) {
  const v = await requireStaff();
  const supabase = await createClient();
  const { data } = await supabase
    .from("matches")
    .select("id, team_id, kind, opponent, is_home, status, period, live_started_at, second_half_at, score_for, score_against, teams(short_name, half_minutes)")
    .eq("id", id)
    .single();
  const m = data as unknown as M | null;
  if (!m || !canManageTeam(v, m.team_id)) throw new Error("Non autorisé");
  if ((m as { kind?: string }).kind === "plateau") throw new Error("Un plateau n'a pas de direct");
  return { v, supabase, m };
}

const scoreLine = (club: { shortName: string }, m: M, sf: number, sa: number) =>
  m.is_home ? `${club.shortName} ${sf} – ${sa} ${m.opponent}` : `${m.opponent} ${sa} – ${sf} ${club.shortName}`;

const done = (id: string) => {
  revalidatePath(`/matchs/${id}`);
  revalidatePath("/");
  revalidatePath("/matchs");
};

export async function startLive(form: FormData) {
  const club = await getClub();
  const { supabase, m } = await load(str(form, "match_id"));
  // Seulement un match à venir : un envoi rejoué en retard ne relance pas un match déjà terminé (score remis à 0)
  if (m.status !== "scheduled") return;
  check(
    (
      await supabase
        .from("matches")
        .update({
          status: "live",
          period: 1,
          live_started_at: new Date(clickTime(form)).toISOString(),
          second_half_at: null,
          ended_at: null,
          score_for: 0,
          score_against: 0,
        })
        .eq("id", m.id)
    ).error,
  );
  notifyTeamAndFollowers(m.team_id, {
    title: `Coup d'envoi · ${m.teams?.short_name ?? ""}`,
    body: `${scoreLine(club, m, 0, 0)}. Suis le match en direct.`,
    url: `/matchs/${m.id}`,
  });
  done(m.id);
}

export async function setPeriod(form: FormData) {
  const club = await getClub();
  const { supabase, m } = await load(str(form, "match_id"));
  if (m.status !== "live") throw new Error("Le match n'est pas en direct");
  const to = str(form, "to");
  if (to === "halftime") {
    check((await supabase.from("matches").update({ period: 2 }).eq("id", m.id)).error);
    notifyTeamAndFollowers(m.team_id, {
      title: `Mi-temps · ${m.teams?.short_name ?? ""}`,
      body: scoreLine(club, m, m.score_for ?? 0, m.score_against ?? 0),
      url: `/matchs/${m.id}`,
    });
  } else if (to === "second") {
    check((await supabase.from("matches").update({ period: 3, second_half_at: new Date(clickTime(form)).toISOString() }).eq("id", m.id)).error);
  }
  done(m.id);
}

/** Bouton de secours : recale le chrono sur la minute réelle. */
export async function fixClock(form: FormData) {
  const { supabase, m } = await load(str(form, "match_id"));
  const minute = Number(form.get("minute"));
  if (!Number.isFinite(minute) || minute < 0 || minute > 130) throw new Error("Minute invalide");
  const half = m.teams?.half_minutes ?? 45;
  const now = clickTime(form);
  if (m.period === 3) {
    const elapsed = Math.max(0, minute - half);
    check((await supabase.from("matches").update({ second_half_at: new Date(now - elapsed * 60000).toISOString() }).eq("id", m.id)).error);
  } else {
    check((await supabase.from("matches").update({ live_started_at: new Date(now - minute * 60000).toISOString() }).eq("id", m.id)).error);
  }
  done(m.id);
}

export async function addEvent(form: FormData) {
  const club = await getClub();
  const { v, supabase, m } = await load(str(form, "match_id"));
  if (m.status !== "live" && m.status !== "played") throw new Error("Le match n'a pas commencé");
  const kind = str(form, "kind") as "goal" | "penalty_goal" | "own_goal" | "yellow" | "red";
  const side = (str(form, "side") || "club") as "club" | "opp";
  const playerId = str(form, "player_id") || null;
  // Passe décisive : seulement sur un but du club dans le jeu, jamais le buteur lui-même (contrôlé aussi par la base).
  const assistInput = str(form, "assist_id") || null;
  const assistId = kind === "goal" && side === "club" && assistInput !== playerId ? assistInput : null;
  const minuteInput = str(form, "minute");
  const minute = minuteInput
    ? Number(minuteInput)
    : liveMinute({ ...m, half_minutes: m.teams?.half_minutes ?? 45 }, clickTime(form));

  const op = opId(form);
  const { error } = await supabase.from("match_events").insert({
    ...(op ? { id: op } : {}),
    match_id: m.id,
    kind,
    side,
    minute,
    player_id: side === "club" ? playerId : null,
    assist_player_id: assistId,
    created_by: v.profile.id,
  });
  // Même envoi rejoué après une coupure du réseau : le but est déjà compté et la notification déjà partie
  if (op && isDuplicate(error)) return done(m.id);
  check(error);

  if (kind === "goal" || kind === "penalty_goal" || kind === "own_goal") {
    const { data: after } = await supabase.from("matches").select("score_for, score_against").eq("id", m.id).single();
    let scorer = "";
    if (side === "club" && playerId && kind !== "own_goal") {
      const { data: p } = await supabase.from("players").select("first_name, last_name").eq("id", playerId).single();
      if (p) scorer = `${p.first_name} ${p.last_name.slice(0, 1)}.`;
    }
    if (scorer && assistId) {
      const { data: a } = await supabase.from("players").select("first_name, last_name").eq("id", assistId).single();
      if (a) scorer += ` (passe de ${a.first_name} ${a.last_name.slice(0, 1)}.)`;
    }
    notifyTeamAndFollowers(m.team_id, {
      title: side === "club" ? `BUT pour ${club.name} !${minute ? ` (${minute}')` : ""}` : `But adverse${minute ? ` (${minute}')` : ""}`,
      body: `${scoreLine(club, m, after?.score_for ?? 0, after?.score_against ?? 0)}${scorer ? ` · ${scorer}` : ""}`,
      url: `/matchs/${m.id}`,
    });
  }
  done(m.id);
}

export async function deleteEvent(form: FormData) {
  const { supabase, m } = await load(str(form, "match_id"));
  check((await supabase.from("match_events").delete().eq("id", str(form, "event_id")).eq("match_id", m.id)).error);
  done(m.id);
}

export async function endLive(form: FormData) {
  const club = await getClub();
  const { supabase, m } = await load(str(form, "match_id"));
  if (m.status !== "live") return;
  check(
    (await supabase.from("matches").update({ status: "played", period: 0, ended_at: new Date(clickTime(form)).toISOString() }).eq("id", m.id))
      .error,
  );
  const sf = m.score_for ?? 0;
  const sa = m.score_against ?? 0;
  notifyTeamAndFollowers(m.team_id, {
    title: `Fin du match · ${m.teams?.short_name ?? ""} · ${sf > sa ? "Victoire" : sf < sa ? "Défaite" : "Match nul"}`,
    body: `${scoreLine(club, m, sf, sa)}. Vote pour l'homme du match !`,
    url: `/matchs/${m.id}`,
  });
  // Points et rang de chaque pronostiqueur
  notifyPredictionResults(club, m.id, scoreLine(club, m, sf, sa));
  done(m.id);
}

/** Bouton de secours : annule le direct (lancé par erreur). */
export async function cancelLive(form: FormData) {
  const { supabase, m } = await load(str(form, "match_id"));
  check((await supabase.from("match_events").delete().eq("match_id", m.id)).error);
  check((await supabase.from("match_substitutions").delete().eq("match_id", m.id)).error);
  check(
    (
      await supabase
        .from("matches")
        .update({ status: "scheduled", period: 0, live_started_at: null, second_half_at: null, ended_at: null, score_for: null, score_against: null })
        .eq("id", m.id)
    ).error,
  );
  done(m.id);
}
