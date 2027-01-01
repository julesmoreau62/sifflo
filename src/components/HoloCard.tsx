"use client";

import { useRef } from "react";

export type HoloStat = { value: string | number; label: string };

/**
 * Carte de joueur à collectionner, privée (le joueur, ses parents, l'encadrement) : elle s'incline sous
 * le doigt ou la souris et un reflet arc-en-ciel suit le mouvement. Sans geste, le reflet balaie
 * doucement la carte. Couleur du cadre d'après le plus beau badge : bronze, argent ou or.
 */
export function HoloCard({ firstName, lastName, number, position, team, season, tier, avatar, crest, stats }: {
  firstName: string;
  lastName: string;
  number: number | null;
  position: string | null;
  team: string;
  season: string;
  tier: "bronze" | "argent" | "or";
  avatar: React.ReactNode;
  crest: React.ReactNode;
  stats: HoloStat[];
}) {
  const ref = useRef<HTMLDivElement>(null);

  const move = (x: number, y: number) => {
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const px = Math.min(1, Math.max(0, (x - r.left) / r.width));
    const py = Math.min(1, Math.max(0, (y - r.top) / r.height));
    el.style.setProperty("--mx", `${px * 100}%`);
    el.style.setProperty("--my", `${py * 100}%`);
    el.style.setProperty("--rx", `${(0.5 - py) * 18}deg`);
    el.style.setProperty("--ry", `${(px - 0.5) * 22}deg`);
    el.dataset.active = "";
  };
  const reset = () => {
    const el = ref.current;
    if (!el) return;
    delete el.dataset.active;
    el.style.setProperty("--rx", "0deg");
    el.style.setProperty("--ry", "0deg");
  };

  return (
    <div className="holo-stage">
      <div
        ref={ref}
        className="holo-card"
        data-tier={tier}
        onPointerMove={(e) => (e.pointerType === "mouse" || e.buttons ? move(e.clientX, e.clientY) : undefined)}
        onPointerDown={(e) => move(e.clientX, e.clientY)}
        onPointerLeave={reset}
        onPointerUp={reset}
        onPointerCancel={reset}
        role="img"
        aria-label={`Carte de ${firstName} ${lastName} : ${stats.map((s) => `${s.value} ${s.label}`).join(", ")}`}
      >
        <div className="holo-inner">
          <div className="holo-top">
            <div className="holo-id">
              <span className="holo-number">{number ?? "–"}</span>
              {position && <span className="holo-position">{position}</span>}
              <span className="holo-crest">{crest}</span>
            </div>
            <div className="holo-avatar">{avatar}</div>
          </div>
          <p className="holo-first">{firstName}</p>
          <p className="holo-last">{lastName}</p>
          <div className="holo-stats">
            {stats.map((s) => (
              <div key={s.label}>
                <b>{s.value}</b>
                <span>{s.label}</span>
              </div>
            ))}
          </div>
          <p className="holo-foot">{team} · {season}</p>
        </div>
        <span aria-hidden="true" className="holo-shine" />
        <span aria-hidden="true" className="holo-glare" />
      </div>
    </div>
  );
}
