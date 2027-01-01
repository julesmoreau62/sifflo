// Cartons et suspensions : règle simplifiée des districts, à titre indicatif.
// - Carton rouge (ou deux jaunes dans le même match) : au moins un match de suspension.
// - Trois avertissements en trois mois : un match de suspension, puis le compteur repart.
// Une suspension est « purgée » dès que l'équipe du match fautif a joué un match depuis.
// La sanction officielle reste celle notifiée par le district.

export type Card = { player_id: string; kind: "yellow" | "red"; match_id: string; kickoff: string; team_id: string };
export type PlayedMatch = { team_id: string; kickoff: string };

export type Discipline = {
  /** Motif de la suspension en attente, sinon null */
  suspended: string | null;
  /** Avertissements comptés sur les trois derniers mois (depuis la dernière suspension) */
  yellows: number;
};

const THREE_MONTHS = 91 * 86400e3;

export function disciplineByPlayer(
  cards: Card[],
  played: PlayedMatch[],
  now = Date.now(),
  fmt: (iso: string) => string = (iso) => iso.slice(0, 10),
): Map<string, Discipline> {
  const byPlayer = new Map<string, Card[]>();
  for (const c of cards) byPlayer.set(c.player_id, [...(byPlayer.get(c.player_id) ?? []), c]);

  const served = (team: string, after: string) =>
    played.some((m) => m.team_id === team && Date.parse(m.kickoff) > Date.parse(after));

  const out = new Map<string, Discipline>();
  for (const [player, list] of byPlayer) {
    // Regrouper par match, dans l'ordre chronologique
    const matches = new Map<string, Card[]>();
    for (const c of [...list].sort((a, b) => Date.parse(a.kickoff) - Date.parse(b.kickoff))) {
      matches.set(c.match_id, [...(matches.get(c.match_id) ?? []), c]);
    }
    let window: number[] = []; // dates des avertissements comptés
    let pending: string | null = null;
    for (const cs of matches.values()) {
      const { kickoff, team_id } = cs[0];
      const t = Date.parse(kickoff);
      const reds = cs.filter((c) => c.kind === "red").length;
      const yellows = cs.filter((c) => c.kind === "yellow").length;
      let reason: string | null = null;
      if (reds > 0) reason = `carton rouge le ${fmt(kickoff)}`;
      else if (yellows >= 2) reason = `deux avertissements le ${fmt(kickoff)} (expulsion)`;
      else if (yellows === 1) {
        window = [...window.filter((d) => t - d < THREE_MONTHS), t];
        if (window.length >= 3) {
          reason = `trois avertissements en trois mois (le dernier le ${fmt(kickoff)})`;
          window = [];
        }
      }
      if (reason) pending = served(team_id, kickoff) ? null : reason;
    }
    out.set(player, { suspended: pending, yellows: window.filter((d) => now - d < THREE_MONTHS).length });
  }
  return out;
}
