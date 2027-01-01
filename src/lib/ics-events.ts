// Événements iCalendar des abonnements (équipe, club, agenda familial).
import { isPlateau, plateauTitle, PLATEAU_DEFAULT_MS, type ClubNames } from "@/lib/matches";
import { TZ, fmtTime } from "@/lib/dates";
import { icsDate, esc } from "@/lib/ics";

type IcsClub = ClubNames & { stadium: { address: string } };

export type IcsMatch = {
  id: string;
  kind?: string | null;
  opponent: string;
  is_home: boolean;
  kickoff: string;
  ends_at: string | null;
  time_tbc: boolean;
  venue: string | null;
  address: string | null;
  competition: string | null;
  status: string;
  score_for: number | null;
  score_against: number | null;
};

export type IcsTraining = { id: string; starts_at: string; ends_at: string; place: string | null; cancelled: boolean };

/**
 * Un match. `prefix` : nom court de l'équipe devant le titre (calendrier à plusieurs équipes).
 * `meet` : rendez-vous de la convocation (agenda familial) ; l'événement commence alors au rendez-vous.
 */
export function matchEvent(
  m: IcsMatch,
  club: IcsClub,
  stamp: string,
  opts: { prefix?: string; meet?: { at: string; place: string | null; who: string } } = {},
) {
  const kickoff = new Date(m.kickoff);
  const title = `${opts.prefix ? `${opts.prefix} · ` : ""}${isPlateau(m) ? plateauTitle(m, club) : m.is_home ? `${club.shortName} – ${m.opponent}` : `${m.opponent} – ${club.shortName}`}${
    m.status === "played" && m.score_for != null ? ` (${m.score_for}-${m.score_against})` : ""
  }`;
  const where = m.address || m.venue || (m.is_home ? club.stadium.address : "");
  const start = opts.meet ? new Date(opts.meet.at) : kickoff;
  const end = m.ends_at ? new Date(m.ends_at) : new Date(kickoff.getTime() + (isPlateau(m) ? PLATEAU_DEFAULT_MS : 2 * 3600e3));
  const description = [
    opts.meet && `Convoqué : ${opts.meet.who}. Rendez-vous ${fmtTime(opts.meet.at)}${opts.meet.place ? `, ${opts.meet.place}` : ""}.`,
    opts.meet && !m.time_tbc && `Coup d'envoi ${fmtTime(m.kickoff)}.`,
    m.competition,
  ]
    .filter(Boolean)
    .join("\n");
  return [
    "BEGIN:VEVENT",
    `UID:match-${m.id}@sifflo.app`,
    `DTSTAMP:${stamp}`,
    `DTSTART:${icsDate(start)}`,
    `DTEND:${icsDate(end > start ? end : new Date(start.getTime() + 2 * 3600e3))}`,
    `SUMMARY:${esc(opts.meet ? `${title} (RDV ${fmtTime(opts.meet.at)})` : title)}`,
    where ? `LOCATION:${esc(where)}` : "",
    description ? `DESCRIPTION:${esc(description)}` : "",
    m.status === "cancelled" ? "STATUS:CANCELLED" : m.time_tbc ? "STATUS:TENTATIVE" : "STATUS:CONFIRMED",
    "END:VEVENT",
  ]
    .filter(Boolean)
    .join("\r\n");
}

export function trainingEvent(t: IcsTraining, teamShort: string, stamp: string) {
  return [
    "BEGIN:VEVENT",
    `UID:training-${t.id}@sifflo.app`,
    `DTSTAMP:${stamp}`,
    `DTSTART:${icsDate(new Date(t.starts_at))}`,
    `DTEND:${icsDate(new Date(t.ends_at))}`,
    `SUMMARY:${esc(`Entraînement ${teamShort}${t.cancelled ? " (annulé)" : ""}`)}`,
    t.place ? `LOCATION:${esc(t.place)}` : "",
    t.cancelled ? "STATUS:CANCELLED" : "STATUS:CONFIRMED",
    "END:VEVENT",
  ]
    .filter(Boolean)
    .join("\r\n");
}

/** Fichier complet. `cache` : en-tête Cache-Control (privé pour un agenda personnel). */
export function calendarResponse(clubName: string, calName: string, events: string[], cache: string) {
  const body = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    `PRODID:-//${clubName}//FR`,
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${esc(calName)}`,
    `X-WR-TIMEZONE:${TZ}`,
    "REFRESH-INTERVAL;VALUE=DURATION:PT6H",
    "X-PUBLISHED-TTL:PT6H",
    ...events,
    "END:VCALENDAR",
  ].join("\r\n");
  return new Response(body, { headers: { "Content-Type": "text/calendar; charset=utf-8", "Cache-Control": cache } });
}
