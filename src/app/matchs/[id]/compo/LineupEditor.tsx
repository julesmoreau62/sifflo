"use client";

import { useActionState, useState } from "react";
import { saveLineup } from "@/actions/lineup";
import { FormError, Notice } from "@/components/ui-base";
import { FORMATIONS, spots } from "@/lib/lineup";
import { SubmitButton } from "@/components/SubmitButton";

export type PoolPlayer = { id: string; name: string; number: number | null; note?: string };

const short = (p: PoolPlayer) => (p.number ? `${p.number} · ${p.name}` : p.name);

export function LineupEditor({
  matchId,
  pool,
  initialFormation,
  initialSlots,
  initialSubs,
}: {
  matchId: string;
  pool: PoolPlayer[];
  initialFormation: string;
  initialSlots: Record<number, string>;
  initialSubs: string[];
}) {
  const [state, action, pending] = useActionState(saveLineup, undefined);
  const [formation, setFormation] = useState(initialFormation);
  const [slots, setSlots] = useState<Record<number, string>>(initialSlots);
  const [subs, setSubs] = useState<Set<string>>(new Set(initialSubs));

  const places = spots(formation);
  const onPitch = new Set(places.map((s) => slots[s.slot]).filter(Boolean));
  const bench = pool.filter((p) => !onPitch.has(p.id));
  const byId = new Map(pool.map((p) => [p.id, p]));

  return (
    // Grand écran : le terrain à gauche, le système de jeu et les remplaçants à droite
    <form action={action} className="space-y-4 xl:grid xl:grid-cols-[minmax(0,28rem)_minmax(0,1fr)] xl:items-start xl:gap-x-10 xl:gap-y-4 xl:space-y-0">
      <input type="hidden" name="match_id" value={matchId} />

      <div className="xl:col-start-2">
        <label className="label" htmlFor="formation">Système de jeu</label>
        <select
          id="formation"
          name="formation"
          className="input"
          value={formation}
          onChange={(e) => setFormation(e.target.value)}
        >
          {Object.entries(FORMATIONS)
            .sort(([a], [b]) => Number(b) - Number(a))
            .map(([n, list]) => (
              <optgroup key={n} label={`Football à ${n}`}>
                {list.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </optgroup>
            ))}
        </select>
      </div>

      <div className="space-y-4 xl:col-start-1 xl:row-span-5 xl:row-start-1">
        {/* Terrain : le but adverse en haut, notre gardien en bas */}
        <div
          className="relative mx-auto aspect-[3/4] w-full max-w-md overflow-hidden rounded-2xl border-2 border-white/70 bg-emerald-700"
          role="group"
          aria-label={`Terrain en ${formation}`}
        >
          <div className="absolute inset-x-0 top-1/2 h-px bg-white/60" />
          <div className="absolute top-1/2 left-1/2 h-20 w-20 -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/60" />
          <div className="absolute bottom-0 left-1/2 h-[14%] w-[44%] -translate-x-1/2 border border-b-0 border-white/60" />
          <div className="absolute top-0 left-1/2 h-[14%] w-[44%] -translate-x-1/2 border border-t-0 border-white/60" />
          {places.map((s) => {
            const value = slots[s.slot] ?? "";
            const p = byId.get(value);
            // Largeur d'une place : l'écart entre deux joueurs de la même ligne, pour que les noms ne se chevauchent pas
            const inLine = places.filter((o) => o.y === s.y).length;
            return (
              <div
                key={`${formation}-${s.slot}`}
                className="absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-1 rounded-xl focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-white"
                style={{ left: `${s.x}%`, top: `${s.y}%`, width: `${Math.min(30, 100 / (inLine + 1) - 1)}%` }}
              >
                <span
                  aria-hidden="true"
                  className={`flex h-11 w-11 items-center justify-center rounded-full text-sm font-bold ${
                    p
                      ? `bg-accent shadow-md ${p.note ? "ring-2 ring-amber-500" : ""}`
                      : "border-2 border-dashed border-white/80 bg-white/10 text-white"
                  }`}
                  style={p ? { color: "var(--club-deep)" } : undefined}
                >
                  {p ? p.number ?? s.label : "+"}
                </span>
                <span
                  aria-hidden="true"
                  className={`max-w-full truncate rounded-full px-1.5 py-0.5 text-[10px] leading-tight font-semibold text-white ${p ? "bg-black/45" : "text-white/85"}`}
                >
                  {p ? p.name : s.slot === 0 ? "Gardien" : s.label}
                </span>
                {/* Liste native posée, invisible, sur toute la place : toucher la pastille ouvre le choix du joueur */}
                <select
                  name={`slot_${s.slot}`}
                  value={value}
                  onChange={(e) => {
                    const id = e.target.value;
                    setSlots((cur) => {
                      const next = { ...cur };
                      for (const k of Object.keys(next)) if (next[Number(k)] === id) delete next[Number(k)];
                      if (id) next[s.slot] = id;
                      else delete next[s.slot];
                      return next;
                    });
                  }}
                  aria-label={`Place ${s.label} ${s.slot}`}
                  className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                >
                  <option value="">{s.slot === 0 ? "Gardien : personne" : "Personne"}</option>
                  {pool.map((pl) => (
                    <option key={pl.id} value={pl.id}>
                      {short(pl)}
                      {onPitch.has(pl.id) && pl.id !== value ? " (placé)" : ""}
                      {pl.note ? ` ⚠ ${pl.note}` : ""}
                    </option>
                  ))}
                </select>
              </div>
            );
          })}
        </div>
        <p className="text-center text-xs text-muted">Touche une place pour choisir le joueur.</p>
      </div>

      <fieldset className="card space-y-1 xl:col-start-2">
        <legend className="h2">Remplaçants</legend>
        {!bench.length && <p className="text-sm text-muted">Tous les joueurs sont sur le terrain.</p>}
        {bench.map((p) => (
          <label key={p.id} className="flex items-center gap-3 py-1.5 text-sm">
            <input
              type="checkbox"
              name="subs"
              value={p.id}
              checked={subs.has(p.id)}
              onChange={(e) =>
                setSubs((cur) => {
                  const next = new Set(cur);
                  if (e.target.checked) next.add(p.id);
                  else next.delete(p.id);
                  return next;
                })
              }
              className="h-5 w-5 accent-[var(--club-primary)]"
            />
            <span className="flex-1">{short(p)}</span>
            {p.note && <span className="text-xs text-amber-700 dark:text-amber-400">{p.note}</span>}
          </label>
        ))}
      </fieldset>

      <div className="space-y-4 empty:hidden xl:col-start-2">
        <FormError error={state?.error} />
        {state?.ok && <Notice>{state.ok}</Notice>}
      </div>
      <SubmitButton className="btn-primary w-full xl:col-start-2" disabled={pending}>
        {pending ? "Enregistrement…" : "Enregistrer la composition"}
      </SubmitButton>
    </form>
  );
}
