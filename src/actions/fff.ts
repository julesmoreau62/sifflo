"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireStaff, canManageTeam } from "@/lib/auth";
import { getClub } from "@/lib/club";
import { notifyTeamAndFollowers } from "@/lib/notify";
import { notifyPredictionResults } from "@/lib/prediction-notify";
import { fmtDateTime } from "@/lib/dates";
import { check } from "@/lib/form";
import { buildPlan, parseReleve, teamSummary, type DbMatch, type DbStanding, type MatchChange, type SyncPlan, type TeamRef } from "@/lib/fff-sync";

/** Équipes du compte qui ont un code FFF, matchs et classements de la base pour ces équipes, puis le plan. */
async function plan(raw: string): Promise<SyncPlan> {
  const club = await getClub();
  const v = await requireStaff();
  if (raw.length > 400_000) throw new Error("Relevé trop volumineux");
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error("Relevé illisible : refais-le depuis la page FFF du club");
  }
  const releve = parseReleve(parsed);

  const supabase = await createClient();
  const { data: teamRows } = await supabase.from("teams").select("id, short_name, fff_code").not("fff_code", "is", null);
  const teams = ((teamRows ?? []) as TeamRef[]).filter((t) => canManageTeam(v, t.id));
  const ids = teams.map((t) => t.id);
  if (!ids.length) throw new Error("Aucune de tes équipes n'a de code FFF");

  const [{ data: matches, error: mErr }, { data: standings, error: sErr }] = await Promise.all([
    supabase.from("matches").select("id, team_id, fff_id, kickoff, status, score_for, score_against").in("team_id", ids).not("fff_id", "is", null),
    supabase.from("standings").select("team_id, position, team_name, played, won, drawn, lost, goals_for, goals_against, points").in("team_id", ids),
  ]);
  check(mErr);
  check(sErr);
  return buildPlan(releve, teams, (matches ?? []) as DbMatch[], (standings ?? []) as DbStanding[], club.name);
}

export async function previewFffSync(raw: string): Promise<SyncPlan> {
  return plan(raw);
}

export type ApplyResult = { added: number; updated: number; standings: number };

/**
 * Applique le relevé : le plan est recalculé ici (on ne fait pas confiance à l'aperçu du navigateur),
 * avec les droits du compte (RLS : encadrement de l'équipe ou dirigeant).
 * Une notification par équipe pour le calendrier, une par résultat récent.
 */
export async function applyFffSync(raw: string): Promise<ApplyResult> {
  const club = await getClub();
  const p = await plan(raw);
  const supabase = await createClient();
  const now = Date.now();
  const recent = (iso: string) => new Date(iso).getTime() > now - 7 * 86400e3;
  const upcoming = (iso: string) => new Date(iso).getTime() > now - 6 * 3600e3;

  // Nouveaux matchs
  const added = p.changes.filter((c) => !c.matchId);
  if (added.length) {
    check(
      (
        await supabase.from("matches").insert(
          added.map((c) => ({
            team_id: c.teamId,
            opponent: c.opponent,
            is_home: c.isHome,
            kickoff: c.kickoff,
            competition: c.competition || null,
            venue: c.isHome ? club.stadium.name || null : null,
            status: c.status,
            score_for: c.sf,
            score_against: c.sa,
            fff_id: c.fffId,
          })),
        )
      ).error,
    );
  }

  // Matchs connus : horaire, statut, score
  const updated = p.changes.filter((c): c is MatchChange & { matchId: string } => !!c.matchId);
  const results: MatchChange[] = [];
  for (const c of updated) {
    const row: Record<string, unknown> = {};
    if (c.timeChanged) row.kickoff = c.kickoff;
    if (c.statusChanged || c.scoreChanged) {
      row.status = c.status;
      row.score_for = c.sf;
      row.score_against = c.sa;
    }
    check((await supabase.from("matches").update(row).eq("id", c.matchId).neq("status", "live")).error);
    // L'horaire change : le rendez-vous de la convocation suit (comme dans saveMatch)
    if (c.timeChanged && c.before) {
      const delta = new Date(c.kickoff).getTime() - new Date(c.before.kickoff).getTime();
      const { data: conv } = await supabase.from("convocations").select("id, meet_at").eq("match_id", c.matchId).maybeSingle();
      if (conv) {
        const meet = new Date(new Date(conv.meet_at).getTime() + delta).toISOString();
        check((await supabase.from("convocations").update({ meet_at: meet }).eq("id", conv.id)).error);
      }
    }
    if (c.scoreChanged && recent(c.kickoff)) results.push(c);
  }

  // Classements : remplacés équipe par équipe
  for (const s of p.standings) {
    check((await supabase.from("standings").delete().eq("team_id", s.teamId)).error);
    check((await supabase.from("standings").insert(s.rows.map((r) => ({ team_id: s.teamId, ...r })))).error);
  }

  // Calendrier : une notification par équipe, seulement pour ce qui concerne les matchs à venir
  const byTeam = new Map<string, MatchChange[]>();
  for (const c of p.changes) {
    if (c.status === "played" || !upcoming(c.kickoff)) continue;
    if (c.matchId && !c.timeChanged && !c.statusChanged) continue;
    byTeam.set(c.teamId, [...(byTeam.get(c.teamId) ?? []), c]);
  }
  for (const [teamId, list] of byTeam) {
    const summary = teamSummary(list);
    if (!summary) continue;
    const first = list.find((c) => c.matchId && (c.timeChanged || c.statusChanged));
    notifyTeamAndFollowers(teamId, {
      title: `Calendrier mis à jour · ${list[0].team}`,
      body: list.length === 1 && first
        ? `${first.isHome ? `${club.shortName} – ${first.opponent}` : `${first.opponent} – ${club.shortName}`} : ${
            first.status === "postponed" ? "reporté" : first.status === "cancelled" ? "annulé" : fmtDateTime(first.kickoff)
          }`
        : `${summary.charAt(0).toUpperCase()}${summary.slice(1)}.`,
      url: list.length === 1 && first ? `/matchs/${first.matchId}` : `/equipes/${teamId}`,
    });
  }

  // Résultats récents : comme une saisie de score
  for (const c of results) {
    const home = c.isHome ? `${club.shortName} ${c.sf}` : `${c.opponent} ${c.sa}`;
    const away = c.isHome ? `${c.sa} ${c.opponent}` : `${c.sf} ${club.shortName}`;
    const verdict = c.sf! > c.sa! ? "Victoire" : c.sf! < c.sa! ? "Défaite" : "Match nul";
    const first = c.before?.status !== "played";
    notifyTeamAndFollowers(c.teamId, {
      title: `${first ? "Résultat" : "Score corrigé"} · ${c.team} · ${verdict}`,
      body: `${home} – ${away}`,
      url: `/matchs/${c.matchId}`,
    });
    if (first && c.matchId) notifyPredictionResults(club, c.matchId, `${home} – ${away}`);
  }

  revalidatePath("/");
  revalidatePath("/matchs");
  revalidatePath("/admin/matchs");
  for (const id of new Set([...p.changes.map((c) => c.teamId), ...p.standings.map((s) => s.teamId)])) revalidatePath(`/equipes/${id}`);
  for (const c of updated) revalidatePath(`/matchs/${c.matchId}`);

  return { added: added.length, updated: updated.length, standings: p.standings.length };
}
