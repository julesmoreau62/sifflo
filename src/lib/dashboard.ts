// Tableau de bord : calculs purs, sans accès aux données.

export type ConvRow = {
  team_id: string;
  match_id: string;
  label: string;
  kickoff: string;
  responses: ("pending" | "present" | "absent")[];
};

export type TeamConvStats = {
  team_id: string;
  convoked: number;
  answered: number;
  present: number;
  pending: number;
  /** taux de réponse en %, null sans convocation */
  rate: number | null;
};

/** Taux de réponse aux convocations par équipe (réponses « présent » ou « absent » / convoqués). */
export function convocationStats(rows: ConvRow[]): Map<string, TeamConvStats> {
  const out = new Map<string, TeamConvStats>();
  for (const r of rows) {
    const s = out.get(r.team_id) ?? { team_id: r.team_id, convoked: 0, answered: 0, present: 0, pending: 0, rate: null };
    for (const resp of r.responses) {
      s.convoked++;
      if (resp === "pending") s.pending++;
      else s.answered++;
      if (resp === "present") s.present++;
    }
    s.rate = s.convoked ? Math.round((100 * s.answered) / s.convoked) : null;
    out.set(r.team_id, s);
  }
  return out;
}

/** Matchs à venir où il manque encore des réponses, les plus urgents d'abord. */
export function awaitingAnswers(rows: ConvRow[], now: number, limit = 6) {
  return rows
    .filter((r) => Date.parse(r.kickoff) > now)
    .map((r) => ({ ...r, pending: r.responses.filter((x) => x === "pending").length, total: r.responses.length }))
    .filter((r) => r.pending > 0)
    .sort((a, b) => Date.parse(a.kickoff) - Date.parse(b.kickoff))
    .slice(0, limit);
}

export type SlotRow = {
  id: string;
  title: string;
  starts_at: string;
  needed: number;
  signed: number;
  group: { key: string; label: string; date: string };
};

export type VolunteerGroup = { key: string; label: string; date: string; needed: number; signed: number; missing: number; slots: SlotRow[] };

/** Bénévoles regroupés par événement, match ou journée : places prévues, inscrits, manquants. */
export function volunteerGroups(slots: SlotRow[]): VolunteerGroup[] {
  const groups = new Map<string, VolunteerGroup>();
  for (const s of slots) {
    const g = groups.get(s.group.key) ?? { ...s.group, needed: 0, signed: 0, missing: 0, slots: [] };
    g.needed += s.needed;
    g.signed += Math.min(s.signed, s.needed);
    g.missing += Math.max(0, s.needed - s.signed);
    g.slots.push(s);
    groups.set(s.group.key, g);
  }
  return [...groups.values()].sort((a, b) => Date.parse(a.date) - Date.parse(b.date));
}
