/** Occupation des terrains : créneaux d'une semaine par lieu, et conflits (même lieu, même jour, horaires qui se chevauchent). */
export type Booking = {
  id: string;
  kind: "training" | "match" | "plateau";
  team: string;
  label: string;
  /** Lieu tel que saisi ; vide : lieu non précisé (jamais en conflit). */
  place: string;
  /** Jour, heure de Paris : AAAA-MM-JJ. */
  day: string;
  /** HH:MM, heure de Paris. */
  start: string;
  end: string;
  href?: string;
  /** Séance prévue par un créneau hebdomadaire, pas encore créée. */
  planned?: boolean;
  /** Horaire de match à confirmer : affiché, mais pas compté dans les conflits. */
  tbc?: boolean;
};

/** Clé d'un lieu : « Terrain  d'Honneur » et « terrain d'honneur » désignent le même terrain. */
export const placeKey = (place: string | null | undefined) =>
  (place ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

/** Lundi de la semaine d'un jour AAAA-MM-JJ. */
export function mondayOf(day: string) {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
}

export function addDays(day: string, n: number) {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** Les sept jours de la semaine, à partir du lundi. */
export const weekDays = (monday: string) => Array.from({ length: 7 }, (_, i) => addDays(monday, i));

export type Slot = { id: string; team_id: string; team: string; weekday: number; start_time: string; end_time: string; place: string | null };

/**
 * Séances prévues par les créneaux hebdomadaires et pas encore créées (la tâche planifiée ne crée que
 * trois semaines d'avance). `taken` : clés « équipe|jour|HH:MM » des séances existantes, annulées comprises
 * (une séance annulée ne doit pas réapparaître comme prévue). Rien avant `from` (aujourd'hui).
 */
export function plannedFromSlots(slots: Slot[], days: string[], taken: Set<string>, from: string): Booking[] {
  const out: Booking[] = [];
  for (const day of days) {
    if (day < from) continue;
    const weekday = ((new Date(`${day}T12:00:00Z`).getUTCDay() + 6) % 7) + 1; // 1 = lundi
    for (const s of slots) {
      const start = s.start_time.slice(0, 5);
      if (s.weekday !== weekday || taken.has(`${s.team_id}|${day}|${start}`)) continue;
      out.push({ id: `slot-${s.id}-${day}`, kind: "training", team: s.team, label: "Entraînement", place: s.place ?? "", day, start, end: s.end_time.slice(0, 5), planned: true });
    }
  }
  return out;
}

/** Identifiants des créneaux en conflit, et paires qui se chevauchent. */
export function findConflicts(bookings: Booking[]) {
  const groups = new Map<string, Booking[]>();
  for (const b of bookings) {
    const key = placeKey(b.place);
    if (!key || b.tbc) continue;
    const k = `${key}|${b.day}`;
    groups.set(k, [...(groups.get(k) ?? []), b]);
  }
  const ids = new Set<string>();
  const pairs: [Booking, Booking][] = [];
  for (const list of groups.values()) {
    list.sort((a, b) => a.start.localeCompare(b.start));
    for (let i = 0; i < list.length; i++)
      for (let j = i + 1; j < list.length && list[j].start < list[i].end; j++) {
        ids.add(list[i].id).add(list[j].id);
        pairs.push([list[i], list[j]]);
      }
  }
  return { ids, pairs };
}

/** Lieux de la semaine, dans l'ordre alphabétique, « lieu non précisé » en dernier. */
export function places(bookings: Booking[]) {
  const names = new Map<string, string>();
  for (const b of bookings) if (!names.has(placeKey(b.place))) names.set(placeKey(b.place), b.place.trim());
  return [...names].map(([key, name]) => ({ key, name })).sort((a, b) => (!a.key ? 1 : !b.key ? -1 : a.name.localeCompare(b.name, "fr")));
}
