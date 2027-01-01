import "server-only";
import { createClient } from "@/lib/supabase/server";
import { disciplineByPlayer, type Card } from "@/lib/discipline";
import { fmtDayShort } from "@/lib/dates";
import { seasonPlayingTime, minutesPlayed, onField, subMinute, type MatchPlay } from "@/lib/lineup";
import { liveMinute } from "@/lib/live";
import { getClub } from "@/lib/club";

/** Début de la saison en cours (1er juillet). */
export const seasonStart = (season: string) => `${season.slice(0, 4)}-07-01T00:00:00Z`;

type Db = Awaited<ReturnType<typeof createClient>>;

/** Suspensions en attente et avertissements en cours pour des joueurs (cartons de l'année écoulée). */
export async function loadDiscipline(supabase: Db, playerIds: string[]) {
  if (!playerIds.length) return disciplineByPlayer([], []);
  const since = new Date(Date.now() - 365 * 86400e3).toISOString();
  const { data: ev } = await supabase
    .from("match_events")
    .select("player_id, kind, match_id, matches!inner(kickoff, team_id)")
    .in("kind", ["yellow", "red"])
    .in("player_id", playerIds)
    .gte("matches.kickoff", since);
  const cards: Card[] = (ev ?? []).map((e) => {
    const m = e.matches as unknown as { kickoff: string; team_id: string };
    return { player_id: e.player_id!, kind: e.kind as "yellow" | "red", match_id: e.match_id, kickoff: m.kickoff, team_id: m.team_id };
  });
  if (!cards.length) return disciplineByPlayer([], []);
  const teams = [...new Set(cards.map((c) => c.team_id))];
  const first = cards.map((c) => c.kickoff).sort()[0];
  const { data: played } = await supabase
    .from("matches")
    .select("team_id, kickoff")
    .in("team_id", teams)
    .eq("status", "played")
    .gt("kickoff", first);
  return disciplineByPlayer(cards, played ?? [], Date.now(), fmtDayShort);
}

/** Temps de jeu de la saison d'une équipe (matchs joués avec une composition). Lecture réservée à l'encadrement (RLS). */
export async function loadPlayingTime(supabase: Db, teamId: string, halfMinutes: number) {
  const { data: ms } = await supabase
    .from("matches")
    .select("id, match_lineups!inner(player_id, role), match_substitutions(minute, player_out, player_in)")
    .eq("team_id", teamId)
    .eq("kind", "match")
    .eq("status", "played")
    .gte("kickoff", seasonStart((await getClub()).season));
  const ids = (ms ?? []).map((m) => m.id);
  const { data: reds } = ids.length
    ? await supabase.from("match_events").select("match_id, minute, player_id").in("match_id", ids).eq("kind", "red").not("player_id", "is", null)
    : { data: [] };
  const total = 2 * halfMinutes;
  const plays: MatchPlay[] = (ms ?? []).map((m) => ({
    total,
    lineup: m.match_lineups as MatchPlay["lineup"],
    subs: (m.match_substitutions ?? []) as MatchPlay["subs"],
    exits: (reds ?? [])
      .filter((r) => r.match_id === m.id)
      .map((r) => ({ minute: Math.min(r.minute ?? total, total), player_id: r.player_id! })),
  }));
  return { matches: plays.length, byPlayer: seasonPlayingTime(plays) };
}

/** Terrain, banc et changements d'un match, avec le temps de jeu de chacun à l'instant présent. */
export async function loadMatchSubs(
  supabase: Db,
  m: { id: string; status: string; period: number; live_started_at: string | null; second_half_at: string | null },
  halfMinutes: number,
  nameOf: (playerId: string) => string,
) {
  const [{ data: lineup }, { data: subs }, { data: reds }] = await Promise.all([
    supabase.from("match_lineups").select("player_id, role").eq("match_id", m.id),
    supabase.from("match_substitutions").select("id, minute, player_out, player_in").eq("match_id", m.id).order("minute").order("created_at"),
    supabase.from("match_events").select("minute, player_id").eq("match_id", m.id).eq("kind", "red").not("player_id", "is", null),
  ]);
  if (!lineup?.length) return null;
  const total = 2 * halfMinutes;
  const now =
    m.status === "live" ? subMinute(liveMinute({ ...m, half_minutes: halfMinutes }), m.period, halfMinutes) : total;
  const starters = lineup.filter((l) => l.role === "starter").map((l) => l.player_id);
  const exits = (reds ?? []).map((r) => ({ minute: Math.min(r.minute ?? total, total), player_id: r.player_id! }));
  const field = onField(starters, subs ?? [], exits);
  const mins = minutesPlayed(starters, (subs ?? []).filter((s) => s.minute <= now), exits.filter((e) => e.minute <= now), now);
  const sentOff = new Set(exits.map((e) => e.player_id));
  const row = (id: string) => ({ id, name: nameOf(id), minutes: mins.get(id) ?? 0 });
  return {
    now,
    total,
    field: [...field].map(row),
    bench: lineup.map((l) => l.player_id).filter((p) => !field.has(p) && !sentOff.has(p)).map(row),
    subs: (subs ?? []).map((s) => ({ id: s.id, minute: s.minute, out: nameOf(s.player_out), in: nameOf(s.player_in) })),
  };
}
