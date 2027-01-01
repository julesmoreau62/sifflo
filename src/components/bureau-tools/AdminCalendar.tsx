"use client";

import { DEADLINES, MONTH_NAMES, SEASON_MONTHS } from "@/lib/bureau-tools";
import { useStored, type ToolsClub } from "./shared";

/** Calendrier administratif de la saison : cases « fait » gardées sur l'appareil, par saison. */
export function AdminCalendar({ club }: { club: ToolsClub }) {
  const [done, setDone] = useStored<string[]>(`calendrier:${club.season}`, []);
  const month = new Date().getMonth() + 1;
  const total = DEADLINES.length;
  const count = DEADLINES.filter((d) => done.includes(d.id)).length;

  const toggle = (id: string) => setDone((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  return (
    <div className="space-y-5">
      <p className="text-sm text-muted">
        Les échéances qui reviennent chaque saison. Dates indicatives : le district, la mairie et vos statuts font foi.
        Les cases cochées restent sur cet appareil ({count}/{total} pour la saison {club.season}).
      </p>
      {SEASON_MONTHS.map((m) => {
        const items = DEADLINES.filter((d) => d.month === m);
        if (!items.length) return null;
        return (
          <section key={m}>
            <h3 className="h2">
              {MONTH_NAMES[m]}
              {m === month && <span className="chip pill-on">Ce mois-ci</span>}
            </h3>
            <ul className="card divide-y divide-line !py-1">
              {items.map((d) => {
                const ok = done.includes(d.id);
                return (
                  <li key={d.id}>
                    <label className="flex cursor-pointer items-start gap-3 py-3">
                      <input type="checkbox" checked={ok} onChange={() => toggle(d.id)} className="mt-1 h-5 w-5 shrink-0 accent-(--club-readable)" />
                      <span className="min-w-0 flex-1">
                        <span className={ok ? "block font-semibold text-muted line-through" : "block font-semibold"}>{d.title}</span>
                        <span className="block text-sm leading-snug text-muted">{d.detail}</span>
                      </span>
                      <span className="chip shrink-0 border border-line text-muted">{d.who}</span>
                    </label>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
      {count > 0 && (
        <button type="button" className="btn-ghost" onClick={() => setDone([])}>
          Tout décocher
        </button>
      )}
    </div>
  );
}
