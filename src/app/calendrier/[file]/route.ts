import { createClient } from "@/lib/supabase/server";
import { getClub } from "@/lib/club";
import { icsDate } from "@/lib/ics";
import { calendarResponse, matchEvent, trainingEvent } from "@/lib/ics-events";

const UUID = /^[0-9a-f-]{36}$/i;

/**
 * Abonnement calendrier : /calendrier/club.ics (tout le club) ou /calendrier/<équipe>.ics.
 * Les applis Agenda (iPhone, Google, Outlook) le resynchronisent toutes seules.
 */
export async function GET(_: Request, ctx: { params: Promise<{ file: string }> }) {
  const club = await getClub();
  const { file } = await ctx.params;
  const key = file.replace(/\.ics$/i, "");
  const all = key === "club";
  if (!all && !UUID.test(key)) return new Response("Introuvable", { status: 404 });

  const supabase = await createClient();
  const since = new Date(Date.now() - 60 * 86400e3).toISOString();
  let mq = supabase.from("matches").select("*, teams(name, short_name)").gte("kickoff", since).order("kickoff").limit(500);
  let tq = supabase.from("trainings").select("*, teams(name, short_name)").gte("starts_at", since).order("starts_at").limit(500);
  if (!all) {
    mq = mq.eq("team_id", key);
    tq = tq.eq("team_id", key);
  }
  const [{ data: matches }, { data: trainings }, { data: team }] = await Promise.all([
    mq,
    all ? Promise.resolve({ data: [] }) : tq, // le calendrier du club : matchs seulement
    all ? Promise.resolve({ data: null }) : supabase.from("teams").select("name").eq("id", key).maybeSingle(),
  ]);
  if (!all && !team) return new Response("Introuvable", { status: 404 });
  const calName = all ? club.name : `${club.name} · ${team!.name}`;
  const stamp = icsDate(new Date());

  const events = [
    ...(matches ?? []).map((m) => matchEvent(m, club, stamp, { prefix: all ? m.teams?.short_name : undefined })),
    ...(trainings ?? []).map((t) => trainingEvent(t, t.teams?.short_name ?? "", stamp)),
  ];
  return calendarResponse(club.name, calName, events, "public, max-age=900");
}
