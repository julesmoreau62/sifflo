
/** Tous les clubs sont en France : un seul fuseau, pour la saisie, l'affichage et les calendriers. */
export const TZ = "Europe/Paris";

/** Heure courante (les pages sont rendues à chaque requête). */
export const nowMs = () => Date.now();

function fmt(iso: string | Date, opts: Intl.DateTimeFormatOptions) {
  return new Intl.DateTimeFormat("fr-FR", { timeZone: TZ, ...opts }).format(new Date(iso));
}

export const fmtDay = (iso: string | Date) =>
  fmt(iso, { weekday: "long", day: "numeric", month: "long" });
export const fmtDayShort = (iso: string | Date) =>
  fmt(iso, { weekday: "short", day: "numeric", month: "short" });
export const fmtTime = (iso: string | Date) => fmt(iso, { hour: "2-digit", minute: "2-digit" });
export const fmtDateTime = (iso: string | Date) => `${fmtDayShort(iso)} · ${fmtTime(iso)}`;

function parisParts(d: Date) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(d);
  const get = (t: string) => Number(parts.find((p) => p.type === t)!.value);
  return { y: get("year"), m: get("month"), d: get("day"), h: get("hour"), mi: get("minute"), s: get("second") };
}

/** "2026-11-07T15:00" (heure de Paris) → ISO UTC */
export function parisLocalToISO(local: string): string {
  const [date, time = "00:00"] = local.split("T");
  const [y, m, d] = date.split("-").map(Number);
  const [h, mi] = time.split(":").map(Number);
  const wanted = Date.UTC(y, m - 1, d, h, mi);
  let guess = wanted;
  for (let i = 0; i < 2; i++) {
    const p = parisParts(new Date(guess));
    const shown = Date.UTC(p.y, p.m - 1, p.d, p.h, p.mi);
    guess += wanted - shown;
  }
  return new Date(guess).toISOString();
}

/** ISO UTC → "2026-11-07T15:00" (heure de Paris), pour <input type="datetime-local"> */
export function isoToParisLocal(iso: string): string {
  const p = parisParts(new Date(iso));
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${p.y}-${pad(p.m)}-${pad(p.d)}T${pad(p.h)}:${pad(p.mi)}`;
}

export const WEEKDAYS = ["", "Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi", "Dimanche"];

/** Date du jour à Paris, « 2026-11-05 » */
export function parisToday(): string {
  const p = parisParts(new Date());
  return `${p.y}-${String(p.m).padStart(2, "0")}-${String(p.d).padStart(2, "0")}`;
}

/** « 2026-11-15 » (date sans heure) → « sam. 15 nov. » */
export const fmtDateOnly = (ymd: string) => fmtDayShort(`${ymd}T12:00:00Z`);
