"use client";

import { useState } from "react";
import { SubmitButton } from "@/components/SubmitButton";

export type ConvocationRow = {
  id: string;
  name: string;
  shirt: number | null;
  position: string | null;
  /** Lignes d'alerte sous le nom (suspension, licence, absence) */
  notes: { text: string; tone: "red" | "amber" }[];
};

/**
 * Liste des joueurs à convoquer : raccourcis (tout cocher, reprendre la dernière convocation),
 * compteur en direct et boutons d'envoi qui rappellent le nombre de convoqués.
 */
export function ConvocationPlayers({ rows, initial, previous, published }: {
  rows: ConvocationRow[];
  initial: string[];
  /** Joueurs de la dernière convocation de l'équipe (vide s'il n'y en a pas) */
  previous: string[];
  published: boolean;
}) {
  const [checked, setChecked] = useState(() => new Set(initial));
  const toggle = (id: string, on: boolean) =>
    setChecked((s) => {
      const next = new Set(s);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });
  const inRoster = new Set(rows.map((r) => r.id));
  const fromPrevious = previous.filter((id) => inRoster.has(id));
  const n = checked.size;

  return (
    <>
      <div className="card space-y-2">
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="h2">Joueurs convoqués</h2>
          <span className="text-sm font-semibold tabular-nums" aria-live="polite">
            {n} / {rows.length}
          </span>
        </div>
        {rows.length > 0 && (
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn-ghost" onClick={() => setChecked(new Set(rows.map((r) => r.id)))}>
              Tout cocher
            </button>
            <button type="button" className="btn-ghost" onClick={() => setChecked(new Set())} disabled={!n}>
              Tout décocher
            </button>
            {fromPrevious.length > 0 && (
              <button type="button" className="btn-ghost" onClick={() => setChecked(new Set(fromPrevious))}>
                Reprendre la dernière ({fromPrevious.length})
              </button>
            )}
          </div>
        )}
        <ul className="divide-y divide-line">
          {rows.map((p) => (
            <li key={p.id}>
              <label className="flex min-h-11 items-center gap-3 py-2.5">
                <input
                  type="checkbox"
                  name="player_ids"
                  value={p.id}
                  checked={checked.has(p.id)}
                  onChange={(e) => toggle(p.id, e.target.checked)}
                  className="h-5 w-5 accent-[var(--club-primary)]"
                />
                <span className="w-6 text-right text-sm text-muted">{p.shirt ?? ""}</span>
                <span className="flex-1">
                  {p.name}
                  {p.notes.map((note) => (
                    <span
                      key={note.text}
                      className={`mt-0.5 block text-xs ${note.tone === "red" ? "font-semibold text-red-600" : "text-amber-700 dark:text-amber-400"}`}
                    >
                      {note.text}
                    </span>
                  ))}
                </span>
                <span className="text-xs text-muted">{p.position}</span>
              </label>
            </li>
          ))}
        </ul>
      </div>

      <div className="sticky bottom-24 grid grid-cols-2 gap-2">
        {!published && (
          <SubmitButton name="intent" value="draft" className="btn-ghost">
            Brouillon
          </SubmitButton>
        )}
        <SubmitButton name="intent" value="publish" className={`btn-primary ${published ? "col-span-2" : ""}`} disabled={!n}>
          {published ? `Enregistrer (${n})` : `Publier et prévenir (${n})`}
        </SubmitButton>
      </div>
    </>
  );
}
