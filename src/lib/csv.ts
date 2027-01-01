// Fichiers CSV pour Excel ou LibreOffice en français : point-virgule, BOM UTF-8, fins de ligne Windows.

type Cell = string | number | boolean | null | undefined;

const cell = (v: Cell) => {
  if (v == null) return "";
  if (typeof v === "boolean") return v ? "oui" : "non";
  const s = typeof v === "number" ? String(v).replace(".", ",") : v;
  // Une cellule qui commence par = + - @ serait lue comme une formule par le tableur
  const safe = /^[=+\-@]/.test(s) ? `'${s}` : s;
  return /[;"\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};

export function toCsv(header: string[], rows: Cell[][]) {
  return "﻿" + [header, ...rows].map((r) => r.map(cell).join(";")).join("\r\n") + "\r\n";
}
