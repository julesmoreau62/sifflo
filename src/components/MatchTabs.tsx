"use client";

import { useEffect, useRef, useState } from "react";

export type MatchTab = { id: string; label: string; content: React.ReactNode };

/**
 * Onglets de la fiche d'un match (Infos / Pronos et vote / Entre familles), comme les applis de score :
 * la barre reste collée en haut avec le score en miniature. Tous les panneaux restent dans la page :
 * un lien vers #homme-du-match ou #covoiturage ouvre le bon onglet puis y descend.
 */
export function MatchTabs({ tabs, mini }: { tabs: MatchTab[]; mini: string }) {
  const [active, setActive] = useState<string | undefined>(tabs[0]?.id);
  const [stuck, setStuck] = useState(false);
  // Onglets sans contenu (pas de prono ni de vote sur ce match) : retirés après le premier affichage
  const [empty, setEmpty] = useState<string[]>([]);
  const root = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const panels = root.current?.querySelectorAll<HTMLElement>("[data-panel]") ?? [];
    const none = [...panels].filter((p) => p.children.length <= 1).map((p) => p.dataset.panel!);
    // Toujours au moins un onglet
    if (none.length && none.length < panels.length) setEmpty(none);
  }, [tabs.length]);

  // Barre collée sous l'en-tête : le score en miniature s'affiche
  useEffect(() => {
    let frame = 0;
    const check = () => {
      frame = 0;
      const el = bar.current;
      const holder = root.current;
      if (!el || !holder) return;
      setStuck(holder.getBoundingClientRect().top < el.getBoundingClientRect().top - 1);
    };
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(check); };
    check();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => { window.removeEventListener("scroll", onScroll); if (frame) cancelAnimationFrame(frame); };
  }, []);

  // Ancre dans un panneau : on ouvre son onglet, puis on y descend
  useEffect(() => {
    const open = () => {
      const hash = decodeURIComponent(location.hash.slice(1));
      if (!hash) return;
      const target = document.getElementById(hash);
      const panel = target?.closest<HTMLElement>("[data-panel]");
      if (!target || !panel || !root.current?.contains(panel)) return;
      setActive(panel.dataset.panel);
      requestAnimationFrame(() => requestAnimationFrame(() => target.scrollIntoView({ block: "start" })));
    };
    open();
    window.addEventListener("hashchange", open);
    return () => window.removeEventListener("hashchange", open);
  }, []);

  if (!tabs.length) return null;
  if (tabs.length === 1) return <div className="space-y-4">{tabs[0].content}</div>;

  const shown = tabs.filter((t) => !empty.includes(t.id));
  const index = Math.max(0, tabs.findIndex((t) => t.id === active && !empty.includes(t.id)));
  const select = (id: string) => {
    setActive(id);
    // La barre est collée : on remonte juste au début des onglets si on était plus bas
    const top = root.current?.getBoundingClientRect().top ?? 0;
    if (top < 0) root.current?.scrollIntoView({ block: "start" });
  };

  return (
    <div ref={root} className="match-tabs scroll-mt-2">
      <div ref={bar} className="match-tabs-bar" data-stuck={stuck || undefined} hidden={shown.length < 2 || undefined}>
        <span className="match-tabs-mini" aria-hidden="true">{mini}</span>
        <div role="tablist" aria-label="Rubriques du match" className="match-tabs-list" style={{ "--tabs": shown.length, "--tab": Math.max(0, shown.findIndex((t) => t.id === tabs[index].id)) } as React.CSSProperties}>
          {shown.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              id={`onglet-${t.id}`}
              aria-selected={t.id === tabs[index].id}
              aria-controls={`panneau-${t.id}`}
              tabIndex={t.id === tabs[index].id ? 0 : -1}
              onClick={() => select(t.id)}
              onKeyDown={(e) => {
                if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
                const at = shown.findIndex((x) => x.id === t.id);
                const next = shown[(at + (e.key === "ArrowRight" ? 1 : shown.length - 1)) % shown.length];
                select(next.id);
                document.getElementById(`onglet-${next.id}`)?.focus();
              }}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>
      {tabs.map((t) => (
        <div
          key={t.id}
          role="tabpanel"
          id={`panneau-${t.id}`}
          aria-labelledby={`onglet-${t.id}`}
          data-panel={t.id}
          hidden={t.id !== tabs[index].id}
          className="match-panel space-y-4"
        >
          {t.content}
          <p className="panel-empty text-center text-sm text-muted">Rien pour l&apos;instant sur ce match.</p>
        </div>
      ))}
    </div>
  );
}
