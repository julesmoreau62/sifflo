"use client";

import { useCallback, useMemo, useSyncExternalStore } from "react";

/** Ce que les outils savent du club : reçu de la page, aucune lecture de la base ensuite. */
export type ToolsClub = {
  name: string;
  shortName: string;
  season: string;
  stadium: string;
  stadiumAddress: string;
  legalForm: string;
  address: string;
  rna: string;
  feePaymentUrl: string;
};

const EVENT = "sifflo-outils";

function subscribe(cb: () => void) {
  window.addEventListener("storage", cb);
  window.addEventListener(EVENT, cb);
  return () => {
    window.removeEventListener("storage", cb);
    window.removeEventListener(EVENT, cb);
  };
}

/** Repli quand le navigateur refuse le stockage : gardé le temps de la page. */
const memory = new Map<string, string>();

function read(key: string) {
  try {
    return window.localStorage.getItem(key) ?? memory.get(key) ?? null;
  } catch {
    return memory.get(key) ?? null;
  }
}

function parse<T>(raw: string | null, initial: T): T {
  if (raw == null) return initial;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return initial;
  }
}

/**
 * Valeur gardée sur cet appareil seulement (localStorage) : cases cochées, brouillons.
 * Navigation privée ou stockage bloqué : l'outil marche, il oublie simplement à la fermeture.
 */
export function useStored<T>(key: string, initial: T): [T, (v: T | ((prev: T) => T)) => void] {
  const fullKey = `sifflo:outils:${key}`;
  const raw = useSyncExternalStore(subscribe, () => read(fullKey), () => null);
  // `initial` est une valeur littérale du composant : seule la valeur enregistrée compte
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const value = useMemo(() => parse(raw, initial), [raw]);
  const set = useCallback(
    (v: T | ((prev: T) => T)) => {
      const next = typeof v === "function" ? (v as (p: T) => T)(parse(read(fullKey), initial)) : v;
      const json = JSON.stringify(next);
      try {
        window.localStorage.setItem(fullKey, json);
        memory.delete(fullKey);
      } catch {
        memory.set(fullKey, json);
      }
      window.dispatchEvent(new Event(EVENT));
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [fullKey],
  );
  return [value, set];
}

/** Adresse du site du club lue dans le navigateur. */
export function useOrigin() {
  return useSyncExternalStore(
    () => () => {},
    () => window.location.origin,
    () => "",
  );
}

export const eur = (n: number) => n.toLocaleString("fr-FR", { style: "currency", currency: "EUR" });

/** Nombre saisi en français (virgule acceptée) ; vide ou illisible : 0. */
export function num(raw: string) {
  const n = Number(raw.replace(/\s|€/g, "").replace(",", "."));
  return Number.isFinite(n) ? n : 0;
}

export function Field({ label, children, className = "" }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <label className={`block ${className}`}>
      <span className="label">{label}</span>
      {children}
    </label>
  );
}

export function Stat({ label, value, strong = false }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-2">
      <span className="text-sm text-muted">{label}</span>
      <span className={strong ? "font-sport text-2xl font-bold tabular-nums" : "font-semibold tabular-nums"}>{value}</span>
    </div>
  );
}

export function PrintBtn({ label = "Imprimer ou enregistrer en PDF" }: { label?: string }) {
  return (
    <button type="button" onClick={() => window.print()} className="btn-primary no-print">
      {label}
    </button>
  );
}

/** Feuille imprimable : seule partie de la page qui sort à l'impression. */
export function Sheet({ children }: { children: React.ReactNode }) {
  return <div className="tool-sheet card !p-6 sm:!p-10">{children}</div>;
}
