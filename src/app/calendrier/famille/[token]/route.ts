import { createClient } from "@/lib/supabase/server";
import { getClub } from "@/lib/club";
import { icsDate } from "@/lib/ics";
import { calendarResponse, matchEvent, trainingEvent, type IcsMatch, type IcsTraining } from "@/lib/ics-events";

const TOKEN = /^[0-9a-f]{32}$/;

type FamilyCalendar = {
  matches: (IcsMatch & { team_short: string; meet_at: string | null; meet_place: string | null; convoked: string | null })[];
  trainings: (IcsTraining & { team_short: string })[];
};

/**
 * Agenda familial privé : /calendrier/famille/<jeton>.ics (lien créé depuis le profil).
 * Matchs et entraînements des équipes de mes enfants, avec le rendez-vous de leurs convocations.
 * L'appli Agenda l'interroge sans session : le jeton suffit, family_calendar() vérifie club et compte.
 */
export async function GET(_: Request, ctx: { params: Promise<{ token: string }> }) {
  const club = await getClub();
  const token = (await ctx.params).token.replace(/\.ics$/i, "");
  if (!TOKEN.test(token)) return new Response("Introuvable", { status: 404 });

  const supabase = await createClient();
  const { data } = await supabase.rpc("family_calendar", { p_token: token });
  const cal = data as FamilyCalendar | null;
  if (!cal) return new Response("Introuvable", { status: 404 });

  const stamp = icsDate(new Date());
  const events = [
    ...cal.matches.map((m) =>
      matchEvent(m, club, stamp, {
        prefix: m.team_short,
        meet: m.meet_at && m.convoked ? { at: m.meet_at, place: m.meet_place, who: m.convoked } : undefined,
      }),
    ),
    ...cal.trainings.map((t) => trainingEvent(t, t.team_short, stamp)),
  ];
  return calendarResponse(club.name, `${club.shortName} · Mon agenda`, events, "private, no-store");
}
