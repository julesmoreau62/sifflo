import "server-only";
import type { Viewer } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { fmtTime } from "@/lib/dates";
import type { CardNote } from "@/components/ui";

/**
 * Calendrier : pour chaque match à venir, où en est la convocation de mes joueurs
 * (mes enfants, ou moi si je joue). Lu avec ma session : la base ne renvoie que les
 * convocations de mes équipes. Les 60 premiers matchs seulement (filtre dans l'adresse).
 */
export async function convocationNotes(v: Viewer | null, matches: { id: string; team_id: string }[]): Promise<Map<string, CardNote>> {
  const notes = new Map<string, CardNote>();
  if (!v || v.profile.status !== "active" || !v.playerIds.length) return notes;
  const mine = matches.filter((m) => v.memberTeamIds.includes(m.team_id)).slice(0, 60);
  if (!mine.length) return notes;
  const supabase = await createClient();
  const { data: convs } = await supabase
    .from("convocations")
    .select("id, match_id, meet_at, published")
    .in("match_id", mine.map((m) => m.id))
    .eq("published", true);
  if (!convs?.length) return notes;
  const { data: rows } = await supabase
    .from("convocation_players")
    .select("convocation_id, player_id, response")
    .in("convocation_id", convs.map((c) => c.id))
    .in("player_id", v.playerIds);
  for (const c of convs) {
    const answers = (rows ?? []).filter((r) => r.convocation_id === c.id);
    const rdv = `RDV ${fmtTime(c.meet_at)}`;
    const many = answers.length > 1 ? `${answers.length} convoqués` : "Convoqué";
    if (!answers.length) notes.set(c.match_id, { text: "Pas convoqué", tone: "muted" });
    else if (answers.some((a) => a.response === "pending")) notes.set(c.match_id, { text: `${many} · ${rdv} · réponse à donner`, tone: "todo" });
    else if (answers.every((a) => a.response === "absent")) notes.set(c.match_id, { text: "Convoqué · absent", tone: "off" });
    else notes.set(c.match_id, { text: `${many} · ${rdv} · présent`, tone: "ok" });
  }
  return notes;
}

export type CalendarTraining = { id: string; starts_at: string; ends_at: string; place: string | null; cancelled: boolean; team: string };

/** Entraînements des 3 prochaines semaines de mes équipes (joueur, parent, encadrement). */
export async function myTrainings(v: Viewer | null): Promise<CalendarTraining[]> {
  if (!v || v.profile.status !== "active") return [];
  const teams = [...new Set([...v.memberTeamIds, ...v.staffTeamIds])];
  if (!teams.length) return [];
  const supabase = await createClient();
  const now = Date.now();
  const { data } = await supabase
    .from("trainings")
    .select("id, starts_at, ends_at, place, cancelled, teams(short_name)")
    .in("team_id", teams)
    .gte("starts_at", new Date(now).toISOString())
    .lte("starts_at", new Date(now + 21 * 864e5).toISOString())
    .order("starts_at")
    .limit(60);
  return ((data ?? []) as unknown as (Omit<CalendarTraining, "team"> & { teams: { short_name: string } | null })[]).map((t) => ({
    id: t.id, starts_at: t.starts_at, ends_at: t.ends_at, place: t.place, cancelled: t.cancelled, team: t.teams?.short_name ?? "",
  }));
}
