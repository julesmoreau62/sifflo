// Statistiques de la carte d'un joueur, à partir de player_card (base) : logique pure.
import { minutesPlayed, type Sub } from "./lineup.ts";
import type { BadgeIcon, Tier } from "./badge-icons.ts";

/** Majeur d'après la date de naissance (même règle que is_minor en base : sans date = mineur). */
export function isAdult(birth: string | null | undefined, now = new Date()) {
  if (!birth) return false;
  const [y, m, d] = birth.split("-").map(Number);
  const limit = new Date(Date.UTC(now.getUTCFullYear() - 18, now.getUTCMonth(), now.getUTCDate()));
  return Date.UTC(y, m - 1, d) <= limit.getTime();
}

export type CardMatch = {
  id: string;
  kickoff: string;
  opponent: string;
  is_home: boolean;
  score_for: number | null;
  score_against: number | null;
  team: string;
  total: number;
  role: "starter" | "sub" | null;
  /** place dans la composition (0 = gardien), titulaires seulement */
  slot?: number | null;
  selected: boolean;
  subs: Sub[];
  events: { kind: "goal" | "penalty_goal" | "own_goal" | "yellow" | "red"; side: "club" | "opp"; minute: number | null }[];
  motm: boolean;
  /** passes décisives du joueur dans ce match */
  assists: number;
};

export type PlayerCard = {
  id: string;
  first_name: string;
  last_name: string;
  shirt_number: number | null;
  position: string | null;
  photo_path: string | null;
  strong_foot: "droit" | "gauche" | "deux" | null;
  joined_year: number | null;
  bio: string | null;
  teams: { id: string; name: string; short_name: string }[];
  matches: CardMatch[];
};

export type MatchLine = CardMatch & { minutes: number | null; played: boolean; goals: number; assists: number; yellow: number; red: number };

export type CardStats = {
  selections: number;
  played: number;
  starts: number;
  minutes: number;
  /** minutes jouées / minutes des matchs où il était sur la feuille (null sans composition) */
  playRate: number | null;
  goals: number;
  assists: number;
  yellow: number;
  red: number;
  motm: number;
  /** matchs à exactement 2 buts */
  doubles: number;
  /** matchs à 3 buts ou plus */
  triples: number;
  /** gardien titulaire (place 0 de la composition) */
  keeperMatches: number;
  /** gardien titulaire et aucun but encaissé par l'équipe */
  cleanSheets: number;
  /** buts encaissés par l'équipe sur ses matchs de gardien titulaire */
  conceded: number;
  lines: MatchLine[];
};

const isGoal = (e: CardMatch["events"][number]) => (e.kind === "goal" || e.kind === "penalty_goal") && e.side === "club";

export function cardStats(card: Pick<PlayerCard, "id" | "matches">): CardStats {
  const s: CardStats = { selections: 0, played: 0, starts: 0, minutes: 0, playRate: null, goals: 0, assists: 0, yellow: 0, red: 0, motm: 0, doubles: 0, triples: 0, keeperMatches: 0, cleanSheets: 0, conceded: 0, lines: [] };
  let squad = 0;
  for (const m of card.matches) {
    const goals = m.events.filter(isGoal).length;
    const yellow = m.events.filter((e) => e.kind === "yellow").length;
    const red = m.events.filter((e) => e.kind === "red").length;
    let minutes: number | null = null;
    if (m.role) {
      const starters = m.role === "starter" ? [card.id] : [];
      const exits = m.events
        .filter((e) => e.kind === "red")
        .map((e) => ({ minute: Math.min(e.minute ?? m.total, m.total), player_id: card.id }));
      minutes = minutesPlayed(starters, m.subs, exits, m.total).get(card.id) ?? 0;
      squad += m.total;
      s.minutes += minutes;
      if (m.role === "starter") s.starts++;
    }
    const assists = m.assists ?? 0;
    // Joué : sur le terrain d'après la composition, ou à défaut un but, une passe ou un carton sans composition saisie.
    const played = m.role ? m.role === "starter" || (minutes ?? 0) > 0 : goals + assists + yellow + red > 0;
    if (played) s.played++;
    if (m.selected || played) s.selections++;
    s.goals += goals;
    s.assists += assists;
    s.yellow += yellow;
    s.red += red;
    if (m.motm) s.motm++;
    if (goals === 2) s.doubles++;
    if (goals >= 3) s.triples++;
    if (m.role === "starter" && m.slot === 0) {
      s.keeperMatches++;
      s.conceded += m.score_against ?? 0;
      if (m.score_against === 0) s.cleanSheets++;
    }
    s.lines.push({ ...m, minutes, played, goals, assists, yellow, red });
  }
  s.playRate = squad ? Math.round((100 * s.minutes) / squad) : null;
  return s;
}

/** Saison d'un match (« 2026-2027 »), coupure au 1er juillet comme seasonStart (src/lib/sport-data.ts). */
export function seasonOf(iso: string) {
  const d = new Date(iso);
  const y = d.getUTCFullYear();
  return d.getUTCMonth() >= 6 ? `${y}-${y + 1}` : `${y - 1}-${y}`;
}

export type SeasonLine = { season: string; teams: string[]; stats: CardStats };

/** Statistiques saison par saison, la plus récente d'abord. */
export function careerBySeason(card: Pick<PlayerCard, "id" | "matches">): SeasonLine[] {
  const bySeason = new Map<string, CardMatch[]>();
  for (const m of card.matches) {
    const k = seasonOf(m.kickoff);
    bySeason.set(k, [...(bySeason.get(k) ?? []), m]);
  }
  return [...bySeason.entries()]
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([season, matches]) => ({
      season,
      teams: [...new Set(matches.map((m) => m.team))],
      stats: cardStats({ id: card.id, matches }),
    }));
}

export type Badge = {
  id: string;
  icon: BadgeIcon;
  label: string;
  detail: string;
  tier: Tier;
  /** nombre de fois (doublés, triplés, homme du match) : affiché « ×N » à partir de 2 */
  count?: number;
};

/** Plus haut palier atteint : [seuil, niveau]. */
const reached = (value: number, steps: [number, Tier][]) => [...steps].reverse().find(([min]) => value >= min);
const plural = (n: number, word: string) => `${n} ${word}${n > 1 ? "s" : ""}`;

/** Badges de la carrière au club (tous les matchs enregistrés dans l'appli), du bronze à l'or. */
export function cardBadges(card: Pick<PlayerCard, "id" | "matches" | "joined_year">, now = new Date()): Badge[] {
  const s = cardStats(card);
  const out: Badge[] = [];
  const played = reached(s.played, [[10, 1], [25, 1], [50, 2], [100, 2], [200, 3], [300, 3]]);
  if (played) out.push({ id: "matchs", icon: "shirt", label: `${played[0]} matchs`, detail: `${plural(s.played, "match")} joué${s.played > 1 ? "s" : ""}`, tier: played[1] });
  const goals = reached(s.goals, [[1, 1], [10, 1], [25, 2], [50, 2], [100, 3], [200, 3]]);
  if (goals) out.push({ id: "buts", icon: "ball", label: goals[0] === 1 ? "Premier but" : `${goals[0]} buts`, detail: `${plural(s.goals, "but")} au club`, tier: goals[1] });
  const assists = reached(s.assists, [[1, 1], [10, 1], [25, 2], [50, 2], [100, 3]]);
  if (assists) out.push({ id: "passes", icon: "shoe", label: assists[0] === 1 ? "Première passe" : `${assists[0]} passes`, detail: s.assists > 1 ? `${s.assists} passes décisives` : "1 passe décisive", tier: assists[1] });
  const doubles = reached(s.doubles, [[1, 1], [5, 2], [10, 3]]);
  if (doubles) out.push({ id: "doubles", icon: "flame", label: "Doublé", detail: plural(s.doubles, "doublé"), tier: doubles[1], count: s.doubles });
  const triples = reached(s.triples, [[1, 2], [3, 3]]);
  if (triples) out.push({ id: "triples", icon: "crown", label: "Triplé", detail: plural(s.triples, "triplé"), tier: triples[1], count: s.triples });
  const motm = reached(s.motm, [[1, 1], [5, 2], [10, 3]]);
  if (motm) out.push({ id: "motm", icon: "star", label: "Homme du match", detail: `Élu ${s.motm} fois`, tier: motm[1], count: s.motm });
  const walls = reached(s.cleanSheets, [[1, 1], [5, 2], [15, 3]]);
  if (walls) out.push({ id: "clean-sheets", icon: "glove", label: "Cage inviolée", detail: `${plural(s.cleanSheets, "match")} sans encaisser`, tier: walls[1], count: s.cleanSheets });
  const bestRun = cardStreaks(card).best.scoring;
  const fire = reached(bestRun, [[3, 1], [5, 2], [8, 3]]);
  if (fire) out.push({ id: "serie", icon: "bolt", label: `Série de ${fire[0]}`, detail: `A marqué ${bestRun} matchs de suite`, tier: fire[1] });
  const fair = !s.yellow && !s.red && reached(s.played, [[10, 1], [50, 2], [100, 3]]);
  if (fair) out.push({ id: "fair-play", icon: "handshake", label: "Fair-play", detail: `${s.played} matchs sans carton`, tier: fair[1] });
  if (card.joined_year) {
    const loyal = reached(now.getUTCFullYear() - card.joined_year, [[5, 1], [10, 2], [20, 3]]);
    if (loyal) out.push({ id: "fidele", icon: "shieldHeart", label: `Fidèle ${loyal[0]} ans`, detail: `Au club depuis ${card.joined_year}`, tier: loyal[1] });
  }
  return out;
}

export type StreakSet = {
  /** matchs joués de suite avec au moins un but */
  scoring: number;
  /** matchs joués de suite avec un but ou une passe décisive */
  decisive: number;
  /** matchs joués de suite sans défaite */
  unbeaten: number;
  /** matchs de suite au but (gardien titulaire) sans encaisser */
  cleanSheets: number;
};

const isKeeper = (l: MatchLine) => l.role === "starter" && l.slot === 0;
const STREAKS: Record<keyof StreakSet, { only: (l: MatchLine) => boolean; ok: (l: MatchLine) => boolean }> = {
  scoring: { only: (l) => l.played, ok: (l) => l.goals > 0 },
  decisive: { only: (l) => l.played, ok: (l) => l.goals + l.assists > 0 },
  unbeaten: { only: (l) => l.played && l.score_for != null && l.score_against != null, ok: (l) => l.score_for! >= l.score_against! },
  cleanSheets: { only: isKeeper, ok: (l) => l.score_against === 0 },
};

/**
 * Séries du joueur : « en cours » (depuis son dernier match joué, en remontant) et record.
 * Seuls comptent les matchs qu'il a joués (ou, pour les clean sheets, ceux où il était gardien titulaire).
 */
export function cardStreaks(card: Pick<PlayerCard, "id" | "matches">): { current: StreakSet; best: StreakSet } {
  const lines = [...cardStats(card).lines].sort((a, b) => new Date(a.kickoff).getTime() - new Date(b.kickoff).getTime());
  const current = { scoring: 0, decisive: 0, unbeaten: 0, cleanSheets: 0 };
  const best = { ...current };
  for (const key of Object.keys(STREAKS) as (keyof StreakSet)[]) {
    const { only, ok } = STREAKS[key];
    let run = 0;
    for (const l of lines.filter(only)) {
      run = ok(l) ? run + 1 : 0;
      best[key] = Math.max(best[key], run);
    }
    current[key] = run;
  }
  return { current, best };
}

/** Séries en cours à mettre en avant (assez longues pour être remarquables), la plus parlante d'abord. */
export function highlightStreaks(current: StreakSet): string[] {
  const out: string[] = [];
  if (current.scoring >= 2) out.push(`Marque depuis ${current.scoring} matchs`);
  else if (current.decisive >= 2) out.push(`Décisif depuis ${current.decisive} matchs`);
  if (current.cleanSheets >= 2) out.push(`${current.cleanSheets} clean sheets de suite`);
  if (current.unbeaten >= 3) out.push(`Invaincu depuis ${current.unbeaten} matchs`);
  return out;
}
