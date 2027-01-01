// Niveaux, série hebdomadaire et récap du lundi (migration 0048) : logique pure, testée dans tests/engagement.test.mjs.
// Les points viennent de la base (activity_events) : même barème que KINDS ci-dessous.

/** Qui peut gagner ces points : tout le monde, la famille d'un joueur (lui et ses parents), l'encadrement. */
export type Audience = "tous" | "famille" | "encadrement";

export const KINDS: Record<string, { label: string; one: string; xp: number; who: Audience[] }> = {
  convocation: { label: "Convocations répondues", one: "Répondre à une convocation", xp: 10, who: ["famille"] },
  seance: { label: "Séances répondues", one: "Répondre pour une séance", xp: 5, who: ["famille"] },
  presence: { label: "Présences à l'entraînement", one: "Être présent à l'entraînement", xp: 10, who: ["famille"] },
  ressenti: { label: "Ressentis après match", one: "Donner son ressenti après match", xp: 10, who: ["famille"] },
  prono: { label: "Pronostics", one: "Faire un pronostic", xp: 5, who: ["tous"] },
  vote: { label: "Votes homme du match", one: "Voter pour l'homme du match", xp: 5, who: ["tous"] },
  sondage: { label: "Sondages", one: "Répondre à un sondage", xp: 5, who: ["tous"] },
  benevole: { label: "Créneaux de bénévole", one: "Donner un coup de main (buvette, table de marque…)", xp: 10, who: ["tous"] },
  objectif: { label: "Points d'objectif", one: "Faire le point sur un objectif", xp: 5, who: ["famille", "encadrement"] },
  but: { label: "Buts", one: "Marquer un but", xp: 20, who: ["famille"] },
  passe: { label: "Passes décisives", one: "Faire une passe décisive", xp: 10, who: ["famille"] },
  // Encadrement : une fois par séance, par convocation ou par match (barème bas, migration 0049)
  appel: { label: "Appels à l'entraînement", one: "Faire l'appel d'une séance", xp: 3, who: ["encadrement"] },
  convocation_publiee: { label: "Convocations publiées", one: "Publier une convocation", xp: 3, who: ["encadrement"] },
  direct: { label: "Matchs suivis en direct", one: "Tenir le direct d'un match", xp: 5, who: ["encadrement"] },
};

/** Gestes qui rapportent des points à ce compte, d'après ses rôles (un supporter ne voit que les siens). */
export function kindsFor(roles: { family: boolean; staff: boolean }) {
  return Object.entries(KINDS)
    .filter(([, k]) => k.who.includes("tous") || (roles.family && k.who.includes("famille")) || (roles.staff && k.who.includes("encadrement")))
    .sort(([, a], [, b]) => b.xp - a.xp);
}

export const LEVELS = [
  { name: "Rookie", min: 0, icon: "🌱" },
  { name: "Espoir", min: 50, icon: "⚡" },
  { name: "Titulaire", min: 150, icon: "👟" },
  { name: "Cadre", min: 350, icon: "🛡️" },
  { name: "Capitaine", min: 700, icon: "©️" },
  { name: "Légende", min: 1200, icon: "👑" },
];

/**
 * Paliers d'un supporter : il n'a ni convocation, ni séance, ni but (10 à 20 points par semaine
 * contre 30 à 40 pour une famille). Mêmes niveaux, paliers à 40 % : Légende à 480 au lieu de 1 200.
 */
export const SUPPORTER_SCALE = 0.4;

/** Paliers pour un compte : complets pour une famille ou l'encadrement, réduits pour un supporter. */
export const levelsFor = (scale = 1) => LEVELS.map((l) => ({ ...l, min: Math.round((l.min * scale) / 5) * 5 }));

/** Niveau atteint, prochain palier et avancement (0 à 100) vers lui. */
export function levelOf(xp: number, scale = 1) {
  const levels = levelsFor(scale);
  const i = levels.findLastIndex((l) => xp >= l.min);
  const level = levels[Math.max(0, i)];
  const next = levels[i + 1] ?? null;
  const pct = next ? Math.round((100 * (xp - level.min)) / (next.min - level.min)) : 100;
  return { level, next, pct, toNext: next ? next.min - xp : 0 };
}

const DAY = 86400e3;
/** Lundi (aaaa-mm-jj) de la semaine d'une date « aaaa-mm-jj » (même découpage que paris_week en base). */
export function mondayOf(ymd: string) {
  const d = new Date(`${ymd}T12:00:00Z`);
  const back = (d.getUTCDay() + 6) % 7;
  return new Date(d.getTime() - back * DAY).toISOString().slice(0, 10);
}
const shiftWeeks = (monday: string, n: number) => new Date(new Date(`${monday}T12:00:00Z`).getTime() + n * 7 * DAY).toISOString().slice(0, 10);

/**
 * Série : semaines de suite avec au moins un geste, en remontant depuis la semaine en cours.
 * - La semaine en cours ne casse pas la série tant qu'elle n'est pas finie (on peut encore jouer).
 * - Joker : une semaine manquée est pardonnée si la précédente était active et qu'aucun joker
 *   n'a servi dans les 4 semaines d'avant (au plus un par mois). Deux semaines manquées de suite cassent la série.
 * `weeks` : lundis des semaines actives. Renvoie la série, si cette semaine est déjà faite, et si un joker a servi.
 */
export function weeklyStreak(weeks: string[], today: string) {
  const active = new Set(weeks);
  const current = mondayOf(today);
  const doneThisWeek = active.has(current);
  let streak = doneThisWeek ? 1 : 0;
  let w = shiftWeeks(current, -1);
  let lastJoker: string | null = null;
  let jokerUsed = false;
  for (let guard = 0; guard < 120; guard++) {
    if (active.has(w)) {
      streak++;
    } else {
      const older = shiftWeeks(w, -1);
      const jokerOk = streak > 0 && active.has(older) && (!lastJoker || weeksBetween(w, lastJoker) >= 4);
      if (!jokerOk) break;
      lastJoker = w;
      jokerUsed = true;
    }
    w = shiftWeeks(w, -1);
  }
  return { streak, doneThisWeek, jokerUsed };
}
const weeksBetween = (a: string, b: string) => Math.round(Math.abs(new Date(b).getTime() - new Date(a).getTime()) / (7 * DAY));

export type EngagementRow = { week: string; kind: string; n: number; xp: number };

/** Synthèse de mes gestes de la saison : points, niveau, série et détail par type. */
export function engagementSummary(rows: EngagementRow[], today: string, scale = 1) {
  const xp = rows.reduce((s, r) => s + r.xp, 0);
  const byKind = new Map<string, { n: number; xp: number }>();
  for (const r of rows) {
    const k = byKind.get(r.kind) ?? { n: 0, xp: 0 };
    byKind.set(r.kind, { n: k.n + r.n, xp: k.xp + r.xp });
  }
  const thisWeek = mondayOf(today);
  const weekXp = rows.filter((r) => r.week === thisWeek).reduce((s, r) => s + r.xp, 0);
  return {
    xp,
    weekXp,
    ...levelOf(xp, scale),
    ...weeklyStreak([...new Set(rows.map((r) => r.week))], today),
    details: [...byKind.entries()]
      .map(([kind, v]) => ({ kind, label: KINDS[kind]?.label ?? kind, ...v }))
      .sort((a, b) => b.xp - a.xp),
  };
}

export type DigestRow = { weeks: string[]; xp_total: number; xp_week: number; prono_points: number; goals: number; assists: number; supporter?: boolean };

/**
 * Récap du lundi : une notification courte, seulement s'il y a quelque chose à dire.
 * `today` est le lundi d'envoi : la semaine écoulée est celle d'avant.
 */
export function recapMessage(d: DigestRow, today: string): { title: string; body: string } | null {
  const lastWeek = shiftWeeks(mondayOf(today), -1);
  // Série au soir de la semaine écoulée : calculée comme si on était dimanche dernier
  const lastSunday = new Date(new Date(`${lastWeek}T12:00:00Z`).getTime() + 6 * DAY).toISOString().slice(0, 10);
  const { streak } = weeklyStreak(d.weeks, lastSunday);
  const parts: string[] = [];
  if (d.goals) parts.push(`${d.goals} but${d.goals > 1 ? "s" : ""}`);
  if (d.assists) parts.push(`${d.assists} passe${d.assists > 1 ? "s" : ""} déc.`);
  if (d.prono_points) parts.push(`+${d.prono_points} pt${d.prono_points > 1 ? "s" : ""} aux pronos`);
  if (d.xp_week) parts.push(`+${d.xp_week} XP`);
  if (streak >= 2 && d.weeks.includes(lastWeek)) parts.push(`série de ${streak} semaines 🔥`);
  const { level, next, toNext } = levelOf(d.xp_total, d.supporter ? SUPPORTER_SCALE : 1);
  if (!parts.length) {
    // Rien la semaine passée : on rappelle la série à sauver, sans culpabiliser
    if (streak >= 2) return { title: "Ta série t'attend 🔥", body: `${streak} semaines d'affilée : un geste cette semaine pour la garder (réponse, prono, vote…).` };
    return null;
  }
  return {
    title: `${level.icon} Ton récap de la semaine`,
    body: parts.join(" · ") + (next && toNext <= 50 ? ` · plus que ${toNext} XP avant ${next.name} !` : ""),
  };
}
