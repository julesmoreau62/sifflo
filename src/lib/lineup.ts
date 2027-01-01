// Composition et temps de jeu : logique partagée, sans accès aux données.

/** Systèmes proposés selon le nombre de joueurs sur le terrain (gardien compris). */
export const FORMATIONS: Record<number, string[]> = {
  11: ["4-4-2", "4-3-3", "4-2-3-1", "3-5-2", "3-4-3", "5-3-2"],
  8: ["2-3-2", "3-3-1", "3-2-2", "2-4-1"],
  5: ["2-2", "1-2-1"],
};

/** Football à 8 jusqu'aux U13, à 11 au-delà (à défaut d'indication). */
export function defaultFormation(team: { short_name?: string | null; category?: string | null }) {
  const label = `${team.short_name ?? ""} ${team.category ?? ""}`;
  const u = /U\s?(\d{1,2})/i.exec(label);
  if (u && Number(u[1]) <= 13) return FORMATIONS[8][0];
  return FORMATIONS[11][0];
}

export const lines = (formation: string) => formation.split("-").map(Number);

/** Nombre de titulaires, gardien compris. */
export const starterCount = (formation: string) => 1 + lines(formation).reduce((a, b) => a + b, 0);

export type Spot = { slot: number; x: number; y: number; label: string };

/** Places sur le schéma (en % de la largeur et de la hauteur) ; 0 = gardien, en bas. */
export function spots(formation: string): Spot[] {
  const ls = lines(formation);
  const out: Spot[] = [{ slot: 0, x: 50, y: 90, label: "G" }];
  let slot = 1;
  ls.forEach((n, i) => {
    const y = ls.length === 1 ? 50 : 72 - (i * 54) / (ls.length - 1);
    const label = i === 0 ? "D" : i === ls.length - 1 ? "A" : "M";
    for (let k = 0; k < n; k++) out.push({ slot: slot++, x: ((k + 1) * 100) / (n + 1), y, label });
  });
  return out;
}

export type Sub = { minute: number; player_out: string; player_in: string };
export type Exit = { minute: number; player_id: string }; // carton rouge

/** Joueurs sur le terrain à un instant donné (après tous les changements saisis). */
export function onField(starters: string[], subs: Sub[], exits: Exit[] = []) {
  const set = new Set(starters);
  const evts = [
    ...subs.map((s) => ({ minute: s.minute, out: s.player_out, in: s.player_in as string | null })),
    ...exits.map((e) => ({ minute: e.minute, out: e.player_id, in: null })),
  ].sort((a, b) => a.minute - b.minute);
  for (const e of evts) {
    set.delete(e.out);
    if (e.in) set.add(e.in);
  }
  return set;
}

/**
 * Minutes jouées par joueur sur un match de `total` minutes. Les changements
 * peuvent être « volants » (un joueur sort puis revient) ; un carton rouge fait sortir.
 */
export function minutesPlayed(starters: string[], subs: Sub[], exits: Exit[], total: number) {
  const clamp = (m: number) => Math.max(0, Math.min(total, m));
  const since = new Map<string, number>(starters.map((p) => [p, 0]));
  const played = new Map<string, number>(starters.map((p) => [p, 0]));
  const add = (p: string, until: number) => {
    const s = since.get(p);
    if (s == null) return;
    played.set(p, (played.get(p) ?? 0) + Math.max(0, clamp(until) - s));
    since.delete(p);
  };
  const evts = [
    ...subs.map((s) => ({ minute: clamp(s.minute), out: s.player_out, in: s.player_in as string | null, order: 0 })),
    ...exits.map((e) => ({ minute: clamp(e.minute), out: e.player_id, in: null, order: 1 })),
  ].sort((a, b) => a.minute - b.minute || a.order - b.order);
  for (const e of evts) {
    add(e.out, e.minute);
    if (e.in && !since.has(e.in)) {
      since.set(e.in, e.minute);
      if (!played.has(e.in)) played.set(e.in, 0);
    }
  }
  for (const p of [...since.keys()]) add(p, total);
  return played;
}

export type MatchPlay = {
  total: number;
  lineup: { player_id: string; role: "starter" | "sub" }[];
  subs: Sub[];
  exits: Exit[];
};

export type SeasonPlay = { player_id: string; matches: number; starts: number; minutes: number; squadMinutes: number };

/** Cumul de la saison : minutes jouées et minutes possibles (matchs où le joueur était sur la feuille). */
export function seasonPlayingTime(matches: MatchPlay[]): Map<string, SeasonPlay> {
  const out = new Map<string, SeasonPlay>();
  const row = (p: string) => {
    if (!out.has(p)) out.set(p, { player_id: p, matches: 0, starts: 0, minutes: 0, squadMinutes: 0 });
    return out.get(p)!;
  };
  for (const m of matches) {
    const starters = m.lineup.filter((l) => l.role === "starter").map((l) => l.player_id);
    const mins = minutesPlayed(starters, m.subs, m.exits, m.total);
    for (const l of m.lineup) {
      const r = row(l.player_id);
      r.squadMinutes += m.total;
      if (l.role === "starter") r.starts++;
    }
    for (const [p, n] of mins) {
      const r = row(p);
      r.minutes += n;
      if (n > 0 || starters.includes(p)) r.matches++;
    }
  }
  return out;
}

/** Minute d'un changement saisi en direct : bornée à la mi-temps en jeu (pas de temps additionnel). */
export function subMinute(minute: number | null, period: number, half: number) {
  const m = minute ?? 0;
  if (period === 1) return Math.min(m, half);
  if (period === 2) return half;
  return Math.max(half, Math.min(m, 2 * half));
}

/** Équité du temps de jeu (moitié du match au moins) suivie pour le football d'animation et à 8 : jusqu'aux U13. */
export function tracksFairPlay(team: { short_name?: string | null; category?: string | null }) {
  const u = /U\s?(\d{1,2})/i.exec(`${team.short_name ?? ""} ${team.category ?? ""}`);
  return !!u && Number(u[1]) <= 13;
}

export type FairPlayAlert = { id: string; name: string; minutes: number; latest: number; late: boolean };

/**
 * Remplaçants qui n'ont pas encore joué la moitié du match : dernière minute pour les faire entrer
 * (`latest`), ou `late` s'il est déjà trop tard. Les plus urgents d'abord.
 */
export function fairPlayAlerts(bench: { id: string; name: string; minutes: number }[], now: number, total: number): FairPlayAlert[] {
  const half = Math.ceil(total / 2);
  return bench
    .filter((p) => p.minutes < half)
    .map((p) => {
      const latest = total - (half - p.minutes);
      return { ...p, latest, late: latest < now };
    })
    .sort((a, b) => a.latest - b.latest);
}
