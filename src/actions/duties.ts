"use server";

import { after } from "next/server";
import { revalidatePath } from "next/cache";
import { canManageTeam, requireActive, requireStaff } from "@/lib/auth";
import { createClient, createAdminClient } from "@/lib/supabase/server";
import { pushToUsers } from "@/lib/push";
import { familyOf, shortName, staffOf } from "@/lib/notify";
import { dbMessage } from "@/lib/db-error";
import { fmtDayShort, nowMs } from "@/lib/dates";
import { fixtureLabel } from "@/lib/matches";
import { rotateDuties } from "@/lib/duties";
import { getClub } from "@/lib/club";
import { str } from "@/lib/form";

// Tours de rôle (match_duties) : droits vérifiés par la base. L'encadrement crée et attribue,
// une famille prend une tâche libre ou rend la sienne (take_duty / release_duty).

type MatchInfo = { id: string; team_id: string; kind: string; is_home: boolean; opponent: string; kickoff: string; teams: { short_name: string } | null };

async function matchInfo(matchId: string) {
  const { data } = await createAdminClient()
    .from("matches")
    .select("id, team_id, kind, is_home, opponent, kickoff, teams(short_name)")
    .eq("id", matchId)
    .maybeSingle();
  return data as unknown as MatchInfo | null;
}

/** Prévient la famille de chaque joueur de sa tâche (une notification par tâche), après la réponse. */
async function notifyAssigned(assignments: { playerId: string; label: string; matchId: string }[]) {
  if (!assignments.length) return;
  const club = await getClub();
  after(async () => {
    const admin = createAdminClient();
    const { data: players } = await admin.from("players").select("id, first_name, last_name").in("id", [...new Set(assignments.map((a) => a.playerId))]);
    for (const a of assignments) {
      const m = await matchInfo(a.matchId);
      if (!m) continue;
      await pushToUsers(club.id, await familyOf([a.playerId]), {
        title: `Tour de rôle · ${m.teams?.short_name ?? ""}`,
        body: `${a.label} : c'est au tour de ${shortName(players?.find((p) => p.id === a.playerId))} (${fixtureLabel(m, club)}, ${fmtDayShort(m.kickoff)}).`,
        url: `/matchs/${a.matchId}#tours`,
      });
    }
  });
}

function refresh(matchId: string, teamId?: string) {
  revalidatePath(`/matchs/${matchId}`);
  if (teamId) revalidatePath(`/admin/equipes/${teamId}`);
}

/** Encadrement : ajouter une tâche à un match, confiée à un joueur ou « à prendre ». */
export async function addDuty(form: FormData): Promise<string | void> {
  const v = await requireStaff();
  const matchId = str(form, "match_id");
  const label = str(form, "label").slice(0, 60);
  const playerId = str(form, "player_id") || null;
  if (!label) return "Indique la tâche (ex. lavage des maillots).";
  const m = await matchInfo(matchId);
  if (!m || !canManageTeam(v, m.team_id)) return "Action non autorisée.";
  const supabase = await createClient();
  const { error } = await supabase.from("match_duties").insert({ match_id: matchId, label, player_id: playerId });
  if (error) return dbMessage(error);
  if (playerId) await notifyAssigned([{ playerId, label, matchId }]);
  refresh(matchId);
}

/** Encadrement : changer la famille chargée d'une tâche (ou la remettre « à prendre »). */
export async function assignDuty(form: FormData): Promise<string | void> {
  await requireStaff();
  const dutyId = str(form, "duty_id");
  const playerId = str(form, "player_id") || null;
  const supabase = await createClient();
  const { data, error } = await supabase.from("match_duties").update({ player_id: playerId }).eq("id", dutyId).select("match_id, label").maybeSingle();
  if (error) return dbMessage(error);
  if (!data) return "Action non autorisée.";
  if (playerId) await notifyAssigned([{ playerId, label: data.label, matchId: data.match_id }]);
  refresh(data.match_id);
}

export async function deleteDuty(form: FormData): Promise<string | void> {
  await requireStaff();
  const supabase = await createClient();
  const { data, error } = await supabase.from("match_duties").delete().eq("id", str(form, "duty_id")).select("match_id").maybeSingle();
  if (error) return dbMessage(error);
  if (!data) return "Action non autorisée.";
  refresh(data.match_id);
}

/** Famille : « je m'en charge » pour l'un de ses enfants. */
export async function takeDuty(form: FormData): Promise<string | void> {
  await requireActive();
  const supabase = await createClient();
  const { data: matchId, error } = await supabase.rpc("take_duty", { p_duty: str(form, "duty_id"), p_player: str(form, "player_id") });
  if (error) return dbMessage(error);
  refresh(matchId as string);
}

/** Famille : rendre sa tâche. L'encadrement est prévenu pour trouver quelqu'un d'autre. */
export async function releaseDuty(form: FormData): Promise<string | void> {
  const v = await requireActive();
  const club = await getClub();
  const dutyId = str(form, "duty_id");
  const supabase = await createClient();
  const { data: duty } = await supabase.from("match_duties").select("label").eq("id", dutyId).maybeSingle();
  const { data: matchId, error } = await supabase.rpc("release_duty", { p_duty: dutyId });
  if (error) return dbMessage(error);
  const id = matchId as string;
  after(async () => {
    const m = await matchInfo(id);
    if (!m) return;
    await pushToUsers(club.id, (await staffOf(m.team_id)).filter((u) => u !== v.profile.id), {
      title: `Tour de rôle à reprendre · ${m.teams?.short_name ?? ""}`,
      body: `${shortName(v.profile)} ne peut plus assurer « ${duty?.label ?? "une tâche"} » (${fixtureLabel(m, club)}, ${fmtDayShort(m.kickoff)}).`,
      url: `/matchs/${id}#tours`,
    });
  });
  refresh(id);
}

/**
 * Encadrement : répartir une tâche à tour de rôle sur les prochains matchs de l'équipe
 * (ceux qui ne l'ont pas encore), en reprenant après la dernière famille chargée.
 */
export async function rotateTeamDuty(form: FormData): Promise<string | void> {
  const v = await requireStaff();
  const teamId = str(form, "team_id");
  const label = str(form, "label").slice(0, 60);
  const count = Math.min(Math.max(Number(form.get("count")) || 0, 1), 20);
  if (!label) return "Indique la tâche (ex. lavage des maillots).";
  if (!canManageTeam(v, teamId)) return "Action non autorisée.";

  const supabase = await createClient();
  const [{ data: roster }, { data: matches }, { data: done }] = await Promise.all([
    supabase.rpc("team_roster", { p_team: teamId }),
    supabase
      .from("matches")
      .select("id, kickoff, match_duties(label)")
      .eq("team_id", teamId)
      .eq("status", "scheduled")
      .gt("kickoff", new Date(nowMs()).toISOString())
      .order("kickoff")
      .limit(60),
    // Dernière famille chargée de cette tâche, tous matchs confondus
    supabase
      .from("match_duties")
      .select("player_id, matches!inner(team_id, kickoff)")
      .eq("label", label)
      .eq("matches.team_id", teamId)
      .not("player_id", "is", null),
  ]);
  const order = ((roster ?? []) as { player_id: string }[]).map((r) => r.player_id);
  if (!order.length) return "L'effectif est vide : ajoute d'abord les joueurs.";
  const todo = ((matches ?? []) as { id: string; match_duties: { label: string }[] }[])
    .filter((m) => !m.match_duties.some((d) => d.label.toLowerCase() === label.toLowerCase()))
    .slice(0, count);
  if (!todo.length) return "Tous les prochains matchs ont déjà cette tâche.";

  // PostgREST ne trie pas les lignes parentes sur une table liée : on trie ici.
  const last =
    ((done ?? []) as unknown as { player_id: string; matches: { kickoff: string } }[]).sort((a, b) => b.matches.kickoff.localeCompare(a.matches.kickoff))[0]
      ?.player_id ?? null;
  const players = rotateDuties(order, last, todo.length);
  const rows = todo.map((m, i) => ({ match_id: m.id, label, player_id: players[i] }));
  const { error } = await supabase.from("match_duties").insert(rows);
  if (error) return dbMessage(error);
  await notifyAssigned(rows.map((r) => ({ playerId: r.player_id, label, matchId: r.match_id })));
  revalidatePath(`/admin/equipes/${teamId}`);
  for (const r of rows) revalidatePath(`/matchs/${r.match_id}`);
}
