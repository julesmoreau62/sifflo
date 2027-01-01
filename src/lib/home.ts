import "server-only";
import { myTeamIds, type Viewer } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { nowMs, isoToParisLocal, parisToday } from "@/lib/dates";
import { isAdult } from "@/lib/player-card";
import { getClub } from "@/lib/club";
import type { MatchRow } from "@/components/ui";
import { versus } from "@/lib/matches";
import { matchSponsors } from "@/lib/sponsor";
import { publicLiveVersion } from "@/lib/live-version";
import { publicHomeData } from "@/lib/home-public";
import { selectFeaturedMatch, selectHomeAppointment, selectHomePoster, type Convocation, type HomeMatch } from "@/lib/home-appointment";

type VolunteerSlot = {
  id: string;
  title: string;
  starts_at: string;
  needed: number;
  volunteer_signups: { user_id: string }[];
};

const matchFields = "id, team_id, kind, ends_at, opponent, is_home, kickoff, time_tbc, venue, address, competition, status, score_for, score_against";
const matchColumns = `${matchFields}, teams(short_name, name)`;
const liveColumns = `${matchFields}, period, live_started_at, second_half_at, teams(short_name, name, half_minutes)`;

export type LiveMatch = MatchRow & {
  period: number;
  live_started_at: string | null;
  second_half_at: string | null;
  teams: { short_name: string; name: string; half_minutes: number } | null;
};

/** Données de l'accueil, lues avec la session et les règles d'accès du visiteur. */
export async function getHomeData(viewer: Viewer | null) {
  const club = await getClub();
  const supabase = await createClient();
  const now = nowMs();
  const nowIso = new Date(now).toISOString();
  const mine = myTeamIds(viewer);
  const matchesQuery = supabase.from("matches").select(`${matchFields}, teams!inner(short_name, name)`)
    .eq("teams.short_name", club.homeTeamShortName).eq("status", "scheduled")
    .gte("kickoff", nowIso).order("kickoff").limit(1);
  let votesQuery = supabase.from("matches")
    .select("id, opponent, ended_at, teams(short_name), motm_votes(voter_id)")
    .eq("status", "played").gt("ended_at", new Date(now - 24 * 3600e3).toISOString())
    .order("ended_at", { ascending: false }).limit(6);
  if (mine.length) votesQuery = votesQuery.in("team_id", mine);

  // Un match de mes équipes commence bientôt (ou aurait dû commencer) : l'accueil se rafraîchit
  // tout seul pour afficher le direct dès le coup d'envoi.
  const soonQuery = mine.length
    ? supabase.from("matches").select("id").in("team_id", mine).eq("status", "scheduled").neq("kind", "plateau")
      .gte("kickoff", new Date(now - 2 * 3600e3).toISOString()).lte("kickoff", new Date(now + 15 * 60e3).toISOString()).limit(1)
    : Promise.resolve({ data: [] as { id: string }[] });

  // « Mon prochain match » : équipes où je joue, où joue mon enfant, ou que j'encadre
  const myTeams = viewer ? [...new Set([...viewer.memberTeamIds, ...viewer.staffTeamIds])] : [];
  const myMatchesQuery = myTeams.length
    ? supabase.from("matches").select(matchColumns).in("team_id", myTeams).eq("status", "scheduled")
      .gte("kickoff", nowIso).order("kickoff").limit(6)
    : Promise.resolve({ data: [] });

  const today = parisToday();
  const [soon, shared, live, matches, news, announcement, events, volunteers, convocations, votes, polls, myMatches] = await Promise.all([
    soonQuery,
    // Partenaire de la semaine et fermetures de terrains : partagés entre visiteurs (src/lib/home-public.ts)
    publicHomeData(today),
    supabase.from("matches").select(liveColumns).eq("status", "live").order("kickoff"),
    matchesQuery,
    // Actu à la une : celle mise en avant par un dirigeant, sinon la plus récente
    supabase.from("news")
      .select("id, title, body, category, important, published_at, image_url, featured_at")
      .order("featured_at", { ascending: false, nullsFirst: false })
      .order("published_at", { ascending: false }).limit(1).maybeSingle(),
    viewer
      ? supabase.from("messages").select("id, title, body").is("team_id", null).order("created_at", { ascending: false }).limit(1).maybeSingle()
      : Promise.resolve({ data: null }),
    supabase.from("club_events").select("id, title, starts_at, place").gte("starts_at", nowIso).order("starts_at").limit(1).maybeSingle(),
    viewer
      ? supabase.from("volunteer_slots").select("id, title, starts_at, needed, volunteer_signups(user_id)")
        .gte("starts_at", nowIso).order("starts_at").limit(80)
      : Promise.resolve({ data: [] }),
    viewer ? myPlayersAndConvocations(nowIso, viewer.profile.id, viewer.playerIds, viewer.memberTeamIds) : Promise.resolve(emptyPersonal),
    viewer ? votesQuery : Promise.resolve({ data: [] }),
    // Sondages ouverts qui me concernent (la base filtre par équipe et public visé)
    viewer
      ? supabase.from("polls").select("id, question, teams(short_name), poll_answers(user_id)")
        // Ma réponse seulement : l'auteur d'un sondage recevrait sinon toutes les réponses à chaque accueil
        .eq("poll_answers.user_id", viewer.profile.id)
        .or(`closes_at.is.null,closes_at.gt."${nowIso}"`).order("created_at", { ascending: false }).limit(10)
      : Promise.resolve({ data: [] }),
    myMatchesQuery,
  ]);

  const liveMatches = (live.data ?? []) as unknown as LiveMatch[];
  const liveMine = liveMatches.filter((m) => mine.includes(m.team_id));
  const soonIds = (soon.data ?? []).map((m) => m.id);
  const voteOptions = ((votes.data ?? []) as unknown as {
    id: string; opponent: string; ended_at: string; teams: { short_name: string } | null; motm_votes: { voter_id: string }[];
  }[]).filter((match) => !match.motm_votes.length);
  // Une seule vague : sponsors des directs, empreinte du direct et votes « homme du match » ensemble
  const [liveSponsors, version, eligibleVotes] = await Promise.all([
    matchSponsors(supabase, liveMine.map((m) => m.id)),
    // Empreinte publique du direct, partagée entre spectateurs : l'accueil ne se recharge que si un match change
    liveMatches.length || soonIds.length ? publicLiveVersion(soonIds) : Promise.resolve(undefined),
    Promise.all(voteOptions.map(async (match) => {
      const { data } = await supabase.rpc("motm_candidates", { p_match: match.id });
      return data?.length ? match : null;
    })),
  ]);
  const personalConvocations = convocations.convocations;
  const upcoming = (matches.data ?? []) as unknown as HomeMatch[];
  const appointment = selectFeaturedMatch({
    matches: upcoming, teamShortName: club.homeTeamShortName, stadium: club.stadium,
  });

  // Mon prochain match (avec l'heure de rassemblement si je suis convoqué).
  // Les prénoms affichés sont ceux de mes enfants, jamais le mien.
  const myNext = selectHomeAppointment({
    matches: (myMatches.data ?? []) as unknown as HomeMatch[],
    convocations: personalConvocations.map((c) => c.players?.user_id === viewer?.profile.id ? { ...c, players: null } : c),
    players: convocations.players.filter((p) => !p.self),
    stadium: club.stadium,
  });
  // Joueur ou parent de joueur : son match prend la place de celui de l'équipe à la une
  const home = selectHomePoster({ featured: appointment, mine: myNext, personal: !!viewer?.memberTeamIds.length });

  const openSlots = ((volunteers.data ?? []) as unknown as VolunteerSlot[])
    .filter((slot) => slot.volunteer_signups.length < slot.needed);
  const volunteer = openSlots.find((slot) => !slot.volunteer_signups.some((s) => s.user_id === viewer?.profile.id));
  const summarizeSlot = (slot?: VolunteerSlot) => slot
    ? { id: slot.id, title: slot.title, startsAt: slot.starts_at, remaining: slot.needed - slot.volunteer_signups.length }
    : null;

  return {
    sponsor: shared.sponsor,
    // Directs de mes équipes en tête de l'accueil, les autres plus bas
    liveMine: liveMine.map((m) => ({ ...m, sponsor: liveSponsors.get(m.id) })),
    live: liveMatches.filter((m) => !mine.includes(m.team_id)),
    kickoffSoon: soonIds.length > 0,
    soonIds,
    version,
    appointment: home.poster,
    personalAppointment: home.personal,
    myAppointment: home.extra,
    pending: personalConvocations.filter((c) => c.response === "pending").map((c) => ({
      id: `${c.convocations.matches.id}-${c.player_id}`, href: `/matchs/${c.convocations.matches.id}`,
      matchId: c.convocations.matches.id, convocationId: c.convocation_id, playerId: c.player_id,
      meetAt: c.convocations.meet_at,
      player: c.players?.first_name ?? "", team: c.convocations.matches.teams?.short_name ?? "",
      opponent: c.convocations.matches.opponent, versus: versus(c.convocations.matches, club), kickoff: c.convocations.matches.kickoff, timeTbc: c.convocations.matches.time_tbc,
    })),
    vote: eligibleVotes.find((match) => match !== null) ?? null,
    poll: (((polls.data ?? []) as unknown as {
      id: string; question: string; teams: { short_name: string } | null; poll_answers: { user_id: string }[];
    }[]).find((p) => !p.poll_answers.some((a) => a.user_id === viewer?.profile.id))) ?? null,
    consents: convocations.consents,
    trainings: convocations.trainings,
    volunteer: summarizeSlot(volunteer), volunteerCall: summarizeSlot(openSlots[0]),
    // Terrains fermés aujourd'hui ou demain (bandeau en haut de l'accueil)
    closures: shared.closures
      .filter((c) => c.day === today || new Date(`${c.day}T12:00:00Z`).getTime() - new Date(`${today}T12:00:00Z`).getTime() === 86400e3)
      .map((c) => ({ ...c, isToday: c.day === today })),
    news: news.data, newsUnavailable: !!news.error, announcement: announcement.data, event: events.data,
  };
}

const emptyPersonal = {
  convocations: [] as Convocation[],
  players: [] as { team_id: string; first_name: string; self: boolean }[],
  consents: [] as { playerId: string; player: string }[],
  trainings: [] as { id: string; trainingId: string; playerId: string; player: string; team: string; startsAt: string }[],
};

/** Seuls les prénoms de ses propres joueurs/enfants sont nécessaires à l'accueil. */
async function myPlayersAndConvocations(nowIso: string, viewerId: string, ids: string[], teamIds: string[]) {
  if (!ids.length) return emptyPersonal;
  const supabase = await createClient();
  const soon = new Date(Date.parse(nowIso) + 3 * 86400e3).toISOString();
  // Équipes de mes joueurs (viewer.memberTeamIds) déjà connues : les séances se lisent dans la même vague
  const [responses, members, pendingConsent, guardianOf, next] = await Promise.all([
    supabase.from("convocation_players")
      .select(`convocation_id, player_id, response, players(first_name, user_id), convocations!inner(meet_at, meet_place, matches!inner(${matchColumns}))`)
      .in("player_id", ids).eq("convocations.published", true)
      .eq("convocations.matches.status", "scheduled").gte("convocations.matches.kickoff", nowIso),
    supabase.from("team_players").select("team_id, player_id, players!inner(first_name, user_id), teams(short_name)").in("player_id", ids),
    supabase.from("players").select("id, first_name, birth_date, user_id").in("id", ids).is("image_consent_at", null),
    supabase.from("guardians").select("player_id").eq("user_id", viewerId),
    teamIds.length
      ? supabase.from("trainings").select("id, team_id, starts_at")
        .in("team_id", teamIds).eq("cancelled", false).gt("starts_at", nowIso).lt("starts_at", soon).order("starts_at")
      : Promise.resolve({ data: [] as { id: string; team_id: string; starts_at: string }[] }),
  ]);
  const personalConvocations = ((responses.data ?? []) as unknown as Convocation[])
    .filter((row) => row.convocations?.matches)
    .sort((a, b) => Date.parse(a.convocations.matches.kickoff) - Date.parse(b.convocations.matches.kickoff));
  const membersWithNames = (members.data ?? []) as unknown as {
    team_id: string; player_id: string; players: { first_name: string; user_id: string | null }; teams: { short_name: string } | null;
  }[];

  // Droit à l'image sans réponse : à demander au parent (ou au joueur majeur lui-même)
  const guarded = new Set((guardianOf.data ?? []).map((g) => g.player_id));
  const consents = ((pendingConsent.data ?? []) as { id: string; first_name: string; birth_date: string | null; user_id: string | null }[])
    .filter((p) => guarded.has(p.id) || (p.user_id === viewerId && isAdult(p.birth_date)))
    .map((p) => ({ playerId: p.id, player: p.user_id === viewerId ? "" : p.first_name }));

  // Prochaine séance (sous 3 jours) sans réponse, hors absence déclarée
  let trainings: (typeof emptyPersonal)["trainings"] = [];
  {
    const sessions = next.data ?? [];
    if (sessions.length) {
      const [{ data: answered }, { data: absences }] = await Promise.all([
        supabase.from("training_players").select("training_id, player_id, response")
          .in("training_id", sessions.map((t) => t.id)).in("player_id", ids),
        supabase.from("player_absences").select("player_id, starts_on, ends_on").in("player_id", ids).gte("ends_on", nowIso.slice(0, 10)),
      ]);
      const done = new Set((answered ?? []).filter((a) => a.response !== "pending").map((a) => `${a.training_id}-${a.player_id}`));
      const seen = new Set<string>();
      for (const t of sessions) {
        const day = isoToParisLocal(t.starts_at).slice(0, 10);
        for (const m of membersWithNames.filter((x) => x.team_id === t.team_id)) {
          if (seen.has(m.player_id) || done.has(`${t.id}-${m.player_id}`)) continue;
          seen.add(m.player_id);
          if ((absences ?? []).some((a) => a.player_id === m.player_id && a.starts_on <= day && a.ends_on >= day)) continue;
          trainings.push({
            id: `${t.id}-${m.player_id}`, trainingId: t.id, playerId: m.player_id,
            player: m.players.first_name, team: m.teams?.short_name ?? "", startsAt: t.starts_at,
          });
        }
      }
      trainings = trainings.slice(0, 3);
    }
  }

  return {
    convocations: personalConvocations,
    players: membersWithNames.map((p) => ({ team_id: p.team_id, first_name: p.players.first_name, self: p.players.user_id === viewerId })),
    consents,
    trainings,
  };
}

export type ToConvoke = { matchId: string; team: string; versus: string; kickoff: string; draft: boolean };

/**
 * Encadrement : matchs de mes équipes dans les 8 prochains jours sans convocation publiée.
 * Affichés dans « À toi de jouer » pour ne pas oublier de convoquer.
 */
export async function getToConvoke(viewer: Viewer | null): Promise<ToConvoke[]> {
  if (!viewer?.staffTeamIds.length) return [];
  const club = await getClub();
  const supabase = await createClient();
  const now = nowMs();
  const { data } = await supabase
    .from("matches")
    .select("id, kind, opponent, is_home, kickoff, teams(short_name), convocations(published)")
    .in("team_id", viewer.staffTeamIds)
    .eq("status", "scheduled")
    .gte("kickoff", new Date(now).toISOString())
    .lte("kickoff", new Date(now + 8 * 864e5).toISOString())
    .order("kickoff")
    .limit(10);
  type Row = { id: string; kind: string | null; opponent: string; is_home: boolean; kickoff: string;
    teams: { short_name: string } | null; convocations: { published: boolean } | { published: boolean }[] | null };
  return ((data ?? []) as unknown as Row[]).flatMap((m) => {
    const conv = Array.isArray(m.convocations) ? m.convocations[0] : m.convocations;
    if (conv?.published) return [];
    return [{ matchId: m.id, team: m.teams?.short_name ?? "", versus: versus(m, club), kickoff: m.kickoff, draft: !!conv }];
  });
}
