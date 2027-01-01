// Analyse d'une liste de joueurs collée depuis un tableur, Footclubs ou une liste écrite à la main.
// Logique pure (sans base) : utilisée par le formulaire pour l'aperçu et par l'action serveur.

export type ImportedPlayer = {
  first_name: string;
  last_name: string;
  birth_date: string | null; // AAAA-MM-JJ
  shirt_number: number | null;
  position: string | null;
};

export type ParsedLine = { line: number; raw: string } & ({ ok: true; player: ImportedPlayer } | { ok: false; error: string });

export const MAX_IMPORT = 80;

type Col = "last" | "first" | "full" | "birth" | "number" | "position";

const norm = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim();

/** Clé de comparaison des noms : sans accents, casse, tirets ni espaces multiples. */
export const nameKey = (first: string, last: string) =>
  `${norm(first)}|${norm(last)}`.replace(/[-'’]/g, " ").replace(/\s+/g, " ");

function headerCol(cell: string): Col | null {
  const c = norm(cell).replace(/[.:()]/g, "");
  if (!c) return null;
  if (/naiss|^ne le|^nee? le|^ne\(e\)|^date$|^ddn$/.test(c)) return "birth";
  if (/^prenom/.test(c)) return "first";
  if (/^nom ?(et|&) ?prenom|^joueur|^nom complet/.test(c)) return "full";
  if (/^nom|^patronyme/.test(c)) return "last";
  if (/^n°|^no$|^num|^maillot|^dossard|^#$/.test(c)) return "number";
  if (/^poste/.test(c)) return "position";
  return null;
}

/** « 12/03/2014 », « 12-3-14 », « 12.03.2014 » ou « 2014-03-12 » → « 2014-03-12 ». */
export function parseBirthDate(s: string, now = new Date()): string | null | undefined {
  const t = s.trim();
  if (!t) return null;
  let d: number, m: number, y: number;
  let r = t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (r) [y, m, d] = [+r[1], +r[2], +r[3]];
  else {
    r = t.match(/^(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{2}|\d{4})$/);
    if (!r) return undefined;
    [d, m, y] = [+r[1], +r[2], +r[3]];
    if (r[3].length === 2) {
      const yy = now.getFullYear() % 100;
      y += y <= yy ? 2000 : 1900;
    }
  }
  const date = new Date(Date.UTC(y, m - 1, d));
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) return undefined;
  if (y < 1930 || date.getTime() > now.getTime()) return undefined;
  return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

/** « MARTIN » → « Martin », « DUPONT-LAJOIE » → « Dupont-Lajoie » ; une saisie en casse mixte est gardée. */
export function tidyName(s: string): string {
  const t = s.trim().replace(/\s+/g, " ");
  if (t !== t.toUpperCase() && t !== t.toLowerCase()) return t;
  return t.toLowerCase().replace(/(^|[\s\-'’])(\p{L})/gu, (_, sep: string, l: string) => sep + l.toUpperCase());
}

const isUpperWord = (w: string) => /\p{L}/u.test(w) && w === w.toUpperCase() && w !== w.toLowerCase();

/** « MARTIN Lucas », « Lucas MARTIN », « Martin, Lucas » → nom + prénom. */
function splitFullName(s: string): { first: string; last: string } | null {
  const t = s.trim().replace(/\s+/g, " ");
  if (t.includes(",")) {
    const [last, first] = t.split(",").map((x) => x.trim());
    return first && last ? { first, last } : null;
  }
  const words = t.split(" ");
  if (words.length < 2) return null;
  const upper = words.map(isUpperWord);
  // Le nom est la suite de mots en capitales, au début ou à la fin.
  if (upper.some(Boolean) && !upper.every(Boolean)) {
    if (upper[0]) {
      const n = upper.indexOf(false);
      return { last: words.slice(0, n).join(" "), first: words.slice(n).join(" ") };
    }
    if (upper[upper.length - 1]) {
      const n = upper.lastIndexOf(false) + 1;
      return { first: words.slice(0, n).join(" "), last: words.slice(n).join(" ") };
    }
  }
  // Sinon : premier mot = prénom, le reste = nom.
  return { first: words[0], last: words.slice(1).join(" ") };
}

function detectSeparator(lines: string[]): string | null {
  for (const sep of ["\t", ";"]) if (lines.some((l) => l.includes(sep))) return sep;
  // La virgule ne sépare des colonnes que si chaque ligne en a autant (sinon c'est « Martin, Lucas »).
  const counts = lines.map((l) => (l.match(/,/g) ?? []).length);
  if (counts.every((c) => c >= 2 && c === counts[0])) return ",";
  return null;
}

/** Une ligne sans séparateur : date et numéro repérés, le reste est le nom complet. */
function parseFreeLine(raw: string, now: Date): ImportedPlayer | string {
  let rest = raw.replace(/\s+/g, " ").trim();
  let birth: string | null = null;
  const dm = rest.match(/(\d{1,2}[/.\-]\d{1,2}[/.\-]\d{2,4}|\d{4}-\d{1,2}-\d{1,2})/);
  if (dm) {
    const b = parseBirthDate(dm[1], now);
    if (b === undefined) return `date de naissance « ${dm[1]} » illisible`;
    birth = b;
    rest = rest.replace(dm[1], " ");
  }
  let number: number | null = null;
  const nm = rest.match(/^\s*(?:n°\s*)?(\d{1,2})\b[\s.\-]*|\s(\d{1,2})\s*$/i);
  if (nm) {
    number = Number(nm[1] ?? nm[2]);
    rest = rest.replace(nm[0], " ");
  }
  rest = rest.replace(/\s+/g, " ").trim();
  const n = splitFullName(rest);
  if (!n) return "nom et prénom introuvables";
  return { first_name: tidyName(n.first), last_name: tidyName(n.last), birth_date: birth, shirt_number: number, position: null };
}

function fromCells(cells: string[], cols: (Col | null)[], now: Date): ImportedPlayer | string {
  const get = (c: Col) => {
    const i = cols.indexOf(c);
    return i >= 0 ? (cells[i] ?? "").trim() : "";
  };
  let first = get("first");
  let last = get("last");
  const full = get("full");
  if (full && (!first || !last)) {
    const n = splitFullName(full);
    if (!n) return "nom et prénom introuvables";
    first ||= n.first;
    last ||= n.last;
  }
  if (!first || !last) return !last ? "nom manquant" : "prénom manquant";
  const birthRaw = get("birth");
  const birth = parseBirthDate(birthRaw, now);
  if (birth === undefined) return `date de naissance « ${birthRaw} » illisible`;
  const numRaw = get("number").replace(/^n°\s*/i, "");
  let number: number | null = null;
  if (numRaw) {
    if (!/^\d{1,2}$/.test(numRaw)) return `numéro « ${numRaw} » invalide`;
    number = Number(numRaw);
  }
  const position = get("position").slice(0, 40) || null;
  return { first_name: tidyName(first), last_name: tidyName(last), birth_date: birth, shirt_number: number, position };
}

/**
 * Lit le texte collé. Avec une ligne d'en-tête (Nom, Prénom, Date de naissance, N°, Poste), les colonnes
 * sont reconnues dans n'importe quel ordre ; sans en-tête : Nom, Prénom, Date de naissance, N°, Poste.
 * Sans séparateur, chaque ligne est lue comme « MARTIN Lucas 12/03/2014 ».
 */
export function parseRoster(text: string, now = new Date()): ParsedLine[] {
  const all = text.split(/\r?\n/).map((raw, i) => ({ raw, line: i + 1 }));
  const rows = all.filter((r) => r.raw.trim());
  if (!rows.length) return [];
  const sep = detectSeparator(rows.map((r) => r.raw));
  const split = (s: string) => (sep ? s.split(sep) : [s]);

  let cols: (Col | null)[] | null = null;
  let body = rows;
  if (sep) {
    const head = split(rows[0].raw).map(headerCol);
    const known = head.filter(Boolean) as Col[];
    if (known.includes("first") || known.includes("last") || known.includes("full")) {
      cols = head;
      body = rows.slice(1);
    } else {
      cols = ["last", "first", "birth", "number", "position"];
    }
  }

  return body.map(({ raw, line }) => {
    const r = cols ? fromCells(split(raw), cols, now) : parseFreeLine(raw, now);
    return typeof r === "string" ? { line, raw, ok: false, error: r } : { line, raw, ok: true, player: r };
  });
}
