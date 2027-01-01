import type { MatchRow } from "@/components/ui";

export type HomeMatch = MatchRow & { address: string | null };
export type Convocation = {
  convocation_id: string;
  player_id: string;
  response: "pending" | "present" | "absent";
  players: { first_name: string; user_id?: string | null } | null;
  convocations: { meet_at: string; meet_place: string | null; matches: HomeMatch };
};
export type Training = {
  id: string; team_id: string; starts_at: string; place: string | null;
  teams: { short_name: string; name: string } | null;
};
export type Appointment = {
  kind: "match" | "training";
  title: string;
  team: string;
  startsAt: string;
  kickoff?: string;
  timeTbc: boolean;
  meeting: boolean;
  place: string | null;
  destination: string | null;
  players: string[];
  href: string;
  /** Matchs seulement : pour l'affiche (écussons, domicile / extérieur) */
  opponent?: string;
  isHome?: boolean;
  competition?: string | null;
};

/** Le prochain match de l'équipe à la une est commun à tous les visiteurs. */
export function selectFeaturedMatch({ matches, teamShortName, stadium }: {
  matches: HomeMatch[];
  teamShortName: string;
  stadium: { name: string; address: string };
}): Appointment | null {
  return selectHomeAppointment({
    matches: matches.filter((match) => match.teams?.short_name === teamShortName && match.status === "scheduled"),
    convocations: [], players: [], stadium,
  });
}

/**
 * Grande affiche de l'accueil. Un joueur ou un parent de joueur (`personal`) y voit son prochain match
 * (ou celui de son enfant) ; les autres, ou s'il n'a pas de match à venir, celui de l'équipe à la une.
 * `extra` : rappel de mon prochain match sous l'affiche (encadrement), seulement s'il diffère de l'affiche.
 */
export function selectHomePoster({ featured, mine, personal }: {
  featured: Appointment | null;
  mine: Appointment | null;
  personal: boolean;
}): { poster: Appointment | null; personal: boolean; extra: Appointment | null } {
  if (personal && mine) return { poster: mine, personal: true, extra: null };
  return { poster: featured, personal: false, extra: mine && mine.href !== featured?.href ? mine : null };
}

/** Un seul rendez-vous, comparé à l'heure de rassemblement lorsqu'elle est connue. */
export function selectHomeAppointment({ matches, convocations, training, players, stadium }: {
  matches: HomeMatch[];
  convocations: Convocation[];
  training?: Training;
  players: { team_id: string; first_name: string }[];
  stadium: { name: string; address: string };
}): Appointment | null {
  const appointments: Appointment[] = [];
  for (const match of matches) {
    const responses = convocations.filter((c) => c.convocations.matches.id === match.id);
    const attending = responses.filter((c) => c.response !== "absent");
    // Une absence ne masque pas le rendez-vous d'un autre enfant convoqué au même match.
    if (responses.length && !attending.length) continue;
    const meeting = attending[0]?.convocations;
    appointments.push({
      kind: "match", title: `Face à ${match.opponent}`, team: match.teams?.short_name ?? "",
      startsAt: meeting?.meet_at ?? match.kickoff, kickoff: match.kickoff,
      timeTbc: match.time_tbc, meeting: !!meeting,
      place: meeting?.meet_place || match.venue || (match.is_home ? stadium.name : null),
      destination: meeting?.meet_place || match.address || match.venue || (match.is_home ? stadium.address : null),
      players: attending.length
        ? attending.flatMap((c) => c.players?.first_name ? [c.players.first_name] : [])
        : players.filter((p) => p.team_id === match.team_id).map((p) => p.first_name),
      href: `/matchs/${match.id}`,
      opponent: match.opponent, isHome: match.is_home, competition: match.competition,
    });
  }
  if (training) {
    appointments.push({
      kind: "training", title: "Entraînement", team: training.teams?.short_name ?? "",
      startsAt: training.starts_at, timeTbc: false, meeting: false, place: training.place,
      destination: training.place,
      players: players.filter((p) => p.team_id === training.team_id).map((p) => p.first_name),
      href: `/equipes/${training.team_id}`,
    });
  }
  appointments.sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt));
  return appointments[0] ?? null;
}
