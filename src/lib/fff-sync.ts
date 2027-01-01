import { parisLocalToISO } from "./dates.ts";

/**
 * Mise à jour FFF depuis le relevé fait par le bouton favori (voir src/lib/fff-bookmarklet.ts) :
 * lecture du relevé, puis comparaison avec les matchs et classements de la base.
 * Logique pure, testée dans tests/fff-sync.test.mjs ; l'écriture est dans src/actions/fff.ts.
 *
 * Relevé : { v: 1, cal: { <fff_code>: [ligne…] }, std: { <fff_code>: [ligne…] } }
 *   ligne de calendrier : n° FFF | date | compétition | domicile | code domicile | extérieur | code extérieur | score | R (reporté), A (annulé) ou rien
 *   ligne de classement : rang \t nom \t J \t G \t N \t P \t BP \t BC \t Pts
 */

export type Releve = { cal: Record<string, string[]>; std: Record<string, string[]> };
export type Status = "scheduled" | "postponed" | "cancelled" | "played";

export type TeamRef = { id: string; short_name: string; fff_code: string };
export type DbMatch = {
  id: string;
  team_id: string;
  fff_id: string;
  kickoff: string;
  status: Status | "live";
  score_for: number | null;
  score_against: number | null;
};
export type DbStanding = {
  team_id: string;
  position: number;
  team_name: string;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goals_for: number;
  goals_against: number;
  points: number;
};

export type MatchChange = {
  fffId: string;
  teamId: string;
  team: string;
  /** null : nouveau match */
  matchId: string | null;
  opponent: string;
  isHome: boolean;
  competition: string;
  kickoff: string;
  status: Status;
  sf: number | null;
  sa: number | null;
  before: { kickoff: string; status: Status; sf: number | null; sa: number | null } | null;
  timeChanged: boolean;
  statusChanged: boolean;
  scoreChanged: boolean;
};
export type StandingRow = Omit<DbStanding, "team_id"> & { is_club: boolean };
export type StandingChange = { teamId: string; team: string; rows: StandingRow[]; /** lignes qui changent, lisibles */ diff: string[] };
export type SyncPlan = {
  changes: MatchChange[];
  standings: StandingChange[];
  /** équipes relevées : nombre de matchs lus */
  read: { team: string; matches: number; standings: number }[];
  /** codes du relevé qu'aucune équipe gérable ne porte */
  unknown: string[];
};

export const LIMITS = { codes: 40, lines: 120, chars: 400 };

const CODE = /^[\w-]{1,60}$/;

/** Relevé reçu du navigateur : on ne garde que ce qui a la bonne forme, dans des limites raisonnables. */
export function parseReleve(raw: unknown): Releve {
  if (!raw || typeof raw !== "object") throw new Error("Relevé illisible");
  const r = raw as { v?: unknown; cal?: unknown; std?: unknown };
  if (r.v !== 1) throw new Error("Relevé d'une ancienne version : remets à jour le bouton favori");
  const part = (x: unknown) => {
    const out: Record<string, string[]> = {};
    if (!x || typeof x !== "object") return out;
    const entries = Object.entries(x as Record<string, unknown>);
    if (entries.length > LIMITS.codes) throw new Error("Trop d'équipes dans le relevé");
    for (const [code, lines] of entries) {
      if (!CODE.test(code) || !Array.isArray(lines)) continue;
      if (lines.length > LIMITS.lines) throw new Error("Trop de lignes dans le relevé");
      out[code] = lines.filter((l): l is string => typeof l === "string" && l.length <= LIMITS.chars);
    }
    return out;
  };
  return { cal: part(r.cal), std: part(r.std) };
}

const deaccent = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "");

function month(word: string): number | null {
  const w = deaccent(word.toLowerCase()).replace(/\./g, "");
  if (w.startsWith("juil") || w === "jul") return 7;
  if (w.startsWith("juin") || w === "jun") return 6;
  const m: Record<string, number> = { jan: 1, fev: 2, mar: 3, avr: 4, mai: 5, aou: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
  return m[w.slice(0, 3)] ?? null;
}

/** « SAM 13 DÉC 2026 - 15H00 » (heure de Paris) → ISO UTC */
export function parseFffDate(s: string): string | null {
  const m = s.match(/(\d{1,2})\s+(\S+)\s+(\d{4})\s*-\s*(\d{1,2})h(\d{2})/i);
  if (!m) return null;
  const mo = month(m[2]);
  if (!mo) return null;
  const pad = (n: number | string) => String(n).padStart(2, "0");
  return parisLocalToISO(`${m[3]}-${pad(mo)}-${pad(m[1])}T${pad(m[4])}:${m[5]}`);
}

/** « US BOULOGNE 2 » → « US Boulogne 2 » */
export const title = (s: string) =>
  s
    .trim()
    .toLowerCase()
    .replace(/(^|[\s\-/.(])([a-zà-ÿ])/g, (_, a, b) => a + b.toUpperCase())
    .replace(/\b(Us|Es|Fc|Sc|As|Ca|Cs|Js|Afc|Usc|Uso|Asf|Fjep|Flc|Sl|Esl|Usco|Rc|Gj)\b/g, (x) => x.toUpperCase());

/** « SENIORS D1 - Senior Journée 5 » → « Seniors D1 · J5 » ; « Coupe D1D2D3 - Senior TOUR 1 » → « Coupe D1D2D3 · Tour 1 » */
export function competitionLabel(comp: string) {
  const [name, ...others] = comp.replace(/\bU(\d+)D(\d)\b/g, "U$1 D$2").split(" - ");
  const rest = others.join(" - ");
  const j = rest.match(/Journée (\d+)/i);
  const tour = rest.match(/(TOUR \d+|\d+(er|ème) Tour)/i);
  const n = title(name).replace(/\bD(\d)\b/g, "D$1").replace(/\bU(\d+)\b/gi, "U$1").replace(/\bD(\d)d(\d)d(\d)\b/gi, "D$1D$2D$3");
  const t = tour ? title(tour[1]).replace(/(\d)Er\b/, "$1er").replace(/(\d)Ème\b/, "$1e") : "";
  return `${n}${j ? ` · J${j[1]}` : t ? ` · ${t}` : ""}`.slice(0, 120);
}

/** Pour comparer les noms d'équipe : sans accents, ponctuation ni espaces. */
export const sameName = (s: string) => deaccent(s).toUpperCase().replace(/[^A-Z0-9]/g, "");

type FffLine = { fffId: string; kickoff: string; competition: string; isHome: boolean; ourName: string; opponent: string; status: Status; sf: number | null; sa: number | null };

/** Une ligne de calendrier vue du côté de l'équipe `code` (null : illisible, exempt ou autre équipe). */
export function readLine(line: string, code: string): FffLine | null {
  const [id, date, comp, hn, hc, an, ac, score, flag] = line.split("|").map((x) => (x ?? "").trim());
  if (!/^\d{1,12}$/.test(id ?? "") || ![hc, ac].includes(code)) return null;
  if (!hn || !an || /^EXEMPT$/i.test(hn) || /^EXEMPT$/i.test(an)) return null;
  const kickoff = parseFffDate(date ?? "");
  if (!kickoff) return null;
  const isHome = hc === code;
  const sc = (score ?? "").match(/^(\d{1,2})-(\d{1,2})$/);
  const [a, b] = sc ? [Number(sc[1]), Number(sc[2])] : [null, null];
  const status: Status = sc ? "played" : flag === "R" ? "postponed" : flag === "A" ? "cancelled" : "scheduled";
  return {
    fffId: id,
    kickoff,
    competition: comp ? competitionLabel(comp) : "",
    isHome,
    ourName: isHome ? hn : an,
    opponent: title(isHome ? an : hn).slice(0, 80),
    status,
    sf: sc ? (isHome ? a : b) : null,
    sa: sc ? (isHome ? b : a) : null,
  };
}

const NUM = /^-?\d{1,4}$/;

/** Lignes de classement ; `ours` : noms FFF de l'équipe du club (lus dans son calendrier). */
export function readStandings(lines: string[], ours: Set<string>, clubName: string): StandingRow[] {
  const rows: StandingRow[] = [];
  for (const l of lines) {
    const [pos, name, j, g, n, p, bp, bc, pts] = l.split("\t").map((x) => (x ?? "").trim());
    if (!name || ![pos, j, g, n, p, bp, bc, pts].every((x) => NUM.test(x ?? ""))) continue;
    const isClub = ours.has(sameName(name));
    rows.push({
      position: Number(pos),
      team_name: (isClub ? clubName + (name.match(/\s(\d)$/)?.[0] ?? "") : title(name)).slice(0, 80),
      is_club: isClub,
      played: Number(j),
      won: Number(g),
      drawn: Number(n),
      lost: Number(p),
      goals_for: Number(bp),
      goals_against: Number(bc),
      points: Number(pts),
    });
  }
  return rows;
}

const line = (r: { position: number; team_name: string; played: number; points: number; goals_for: number; goals_against: number }) =>
  `${r.position}. ${r.team_name} (${r.played} m., ${r.points} pts, ${r.goals_for}-${r.goals_against})`;

/** Lignes du classement qui changent : « avant → après », ou nouvelles / retirées. */
export function standingsDiff(a: StandingRow[], b: DbStanding[]) {
  const sorted = [...b].sort((x, y) => x.position - y.position);
  const out: string[] = [];
  for (let i = 0; i < Math.max(a.length, sorted.length); i++) {
    const now = a[i] ? line(a[i]) : "";
    const before = sorted[i] ? line(sorted[i]) : "";
    if (now !== before) out.push(before && now ? `${before} → ${now}` : now || `retirée : ${before}`);
  }
  return out;
}

const sameStandings = (a: StandingRow[], b: DbStanding[]) => {
  const sorted = [...b].sort((x, y) => x.position - y.position);
  return a.length === b.length && a.every((r, i) => {
    const d = sorted[i];
    return (
      d.position === r.position && d.team_name === r.team_name && d.played === r.played && d.won === r.won && d.drawn === r.drawn &&
      d.lost === r.lost && d.goals_for === r.goals_for && d.goals_against === r.goals_against && d.points === r.points
    );
  });
};

/**
 * Ce que le relevé change dans la base, pour les équipes `teams` (celles que le compte peut gérer).
 * Règles : un match en direct n'est jamais touché ; un match annulé dans l'appli le reste ;
 * un match joué dans l'appli ne redevient pas « à venir » tant que la FFF n'a pas de score ;
 * le score de la FFF (officiel) remplace celui de l'appli s'il diffère.
 */
export function buildPlan(releve: Releve, teams: TeamRef[], db: DbMatch[], dbStandings: DbStanding[], clubName: string): SyncPlan {
  const byCode = new Map(teams.map((t) => [t.fff_code, t]));
  const byFff = new Map(db.map((m) => [m.fff_id, m]));
  const seen = new Set<string>();
  const changes: MatchChange[] = [];
  const read: SyncPlan["read"] = [];
  const ourNames = new Map<string, Set<string>>();
  const unknown = [...new Set([...Object.keys(releve.cal), ...Object.keys(releve.std)])].filter((c) => !byCode.has(c));

  for (const [code, lines] of Object.entries(releve.cal)) {
    const team = byCode.get(code);
    if (!team) continue;
    const names = ourNames.get(code) ?? new Set<string>();
    ourNames.set(code, names);
    let count = 0;
    for (const line of lines) {
      const f = readLine(line, code);
      if (!f) continue;
      count++;
      names.add(sameName(f.ourName));
      if (seen.has(f.fffId)) continue; // match entre deux équipes du club : compté une fois
      seen.add(f.fffId);
      const d = byFff.get(f.fffId);
      if (!d) {
        changes.push({
          fffId: f.fffId, teamId: team.id, team: team.short_name, matchId: null, opponent: f.opponent, isHome: f.isHome,
          competition: f.competition, kickoff: f.kickoff, status: f.status, sf: f.sf, sa: f.sa, before: null,
          timeChanged: false, statusChanged: false, scoreChanged: false,
        });
        continue;
      }
      if (d.status === "live" || d.team_id !== team.id) continue;
      let status: Status = f.status;
      if (d.status === "cancelled") status = "cancelled";
      else if (d.status === "played" && f.status !== "played") status = "played";
      const timeChanged = Math.abs(new Date(d.kickoff).getTime() - new Date(f.kickoff).getTime()) >= 60e3;
      const scoreChanged = status === "played" && f.status === "played" && (d.score_for !== f.sf || d.score_against !== f.sa);
      const statusChanged = status !== d.status;
      if (!timeChanged && !scoreChanged && !statusChanged) continue;
      changes.push({
        fffId: f.fffId, teamId: team.id, team: team.short_name, matchId: d.id, opponent: f.opponent, isHome: f.isHome,
        competition: f.competition, kickoff: f.kickoff, status,
        sf: status === "played" ? (f.status === "played" ? f.sf : d.score_for) : null,
        sa: status === "played" ? (f.status === "played" ? f.sa : d.score_against) : null,
        before: { kickoff: d.kickoff, status: d.status, sf: d.score_for, sa: d.score_against },
        timeChanged, statusChanged, scoreChanged,
      });
    }
    read.push({ team: team.short_name, matches: count, standings: 0 });
  }

  const standings: StandingChange[] = [];
  for (const [code, lines] of Object.entries(releve.std)) {
    const team = byCode.get(code);
    if (!team || !lines.length) continue; // pas de classement public (U13…) : on garde celui de la base
    const rows = readStandings(lines, ourNames.get(code) ?? new Set(), clubName);
    if (!rows.length) continue;
    const entry = read.find((r) => r.team === team.short_name);
    if (entry) entry.standings = rows.length;
    else read.push({ team: team.short_name, matches: 0, standings: rows.length });
    const before = dbStandings.filter((s) => s.team_id === team.id);
    if (!sameStandings(rows, before)) standings.push({ teamId: team.id, team: team.short_name, rows, diff: standingsDiff(rows, before) });
  }

  changes.sort((a, b) => a.kickoff.localeCompare(b.kickoff));
  return { changes, standings, read, unknown };
}

/** Résumé d'une équipe pour sa notification : « 2 horaires modifiés, 1 match reporté ». */
export function teamSummary(list: MatchChange[]) {
  const n = (k: number, one: string, many: string) => (k ? `${k} ${k > 1 ? many : one}` : "");
  const added = list.filter((c) => !c.matchId).length;
  const time = list.filter((c) => c.matchId && c.timeChanged && !c.statusChanged && c.status === "scheduled").length;
  const post = list.filter((c) => c.statusChanged && c.status === "postponed").length;
  const canc = list.filter((c) => c.statusChanged && c.status === "cancelled").length;
  const back = list.filter((c) => c.statusChanged && c.status === "scheduled").length;
  return [
    n(added, "nouveau match", "nouveaux matchs"),
    n(time, "horaire modifié", "horaires modifiés"),
    n(post, "match reporté", "matchs reportés"),
    n(canc, "match annulé", "matchs annulés"),
    n(back, "match reprogrammé", "matchs reprogrammés"),
  ]
    .filter(Boolean)
    .join(", ");
}
