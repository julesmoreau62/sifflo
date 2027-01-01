"use client";

import { useState } from "react";
import { CHECKLIST } from "@/lib/bureau-tools";
import { useStored } from "./shared";

/** Checklist du match à domicile : cochée sur l'appareil, marche sans réseau une fois la page ouverte. */
export function HomeChecklist() {
  const [done, setDone] = useStored<string[]>("checklist", []);
  const [extra, setExtra] = useStored<{ id: string; label: string }[]>("checklist:perso", []);
  const [draft, setDraft] = useState("");

  const groups = [...CHECKLIST, ...(extra.length ? [{ title: "Mes ajouts", items: extra }] : [])];
  const all = groups.flatMap((g) => g.items);
  const count = all.filter((i) => done.includes(i.id)).length;
  const toggle = (id: string) => setDone((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  const add = (e: React.FormEvent) => {
    e.preventDefault();
    const label = draft.trim();
    if (!label) return;
    setExtra((prev) => [...prev, { id: `perso-${Date.now()}`, label }]);
    setDraft("");
  };

  return (
    <div className="space-y-5">
      <div className="card flex items-center justify-between gap-3">
        <div>
          <div className="font-sport text-3xl font-bold tabular-nums">
            {count}/{all.length}
          </div>
          <div className="text-sm text-muted">{count === all.length ? "Tout est prêt 👌" : "points vérifiés"}</div>
        </div>
        <button type="button" className="btn-ghost" onClick={() => setDone([])} disabled={!count}>
          Nouveau match
        </button>
      </div>
      {groups.map((g) => (
        <section key={g.title}>
          <h3 className="h2">{g.title}</h3>
          <ul className="card divide-y divide-line !py-1">
            {g.items.map((i) => {
              const ok = done.includes(i.id);
              const mine = i.id.startsWith("perso-");
              return (
                <li key={i.id} className="flex items-center gap-3">
                  <label className="flex min-h-12 flex-1 cursor-pointer items-center gap-3 py-2">
                    <input type="checkbox" checked={ok} onChange={() => toggle(i.id)} className="h-5 w-5 shrink-0 accent-(--club-readable)" />
                    <span className={ok ? "text-muted line-through" : ""}>{i.label}</span>
                  </label>
                  {mine && (
                    <button type="button" className="text-xs text-muted underline" onClick={() => setExtra((prev) => prev.filter((x) => x.id !== i.id))}>
                      Retirer
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      ))}
      <form onSubmit={add} className="flex gap-2">
        <input className="input" value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Ajouter un point à ma liste" maxLength={120} />
        <button className="btn-ghost shrink-0">Ajouter</button>
      </form>
    </div>
  );
}
