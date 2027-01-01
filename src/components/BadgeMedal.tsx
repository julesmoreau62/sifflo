import { BADGE_ICONS, TIERS } from "@/lib/badge-icons";
import type { Badge } from "@/lib/player-card";

/** Médaille d'un badge : disque au dégradé du niveau (bronze, argent, or), icône Tabler, compteur « ×N ». */
export function BadgeMedal({ badge }: { badge: Badge }) {
  const t = TIERS[badge.tier];
  return (
    <li className="flex flex-col items-center text-center" title={`${badge.label} · ${t.name} · ${badge.detail}`}>
      <span
        className="relative flex h-16 w-16 items-center justify-center rounded-full shadow-md ring-4 ring-white/70"
        style={{ background: `radial-gradient(circle at 30% 25%, ${t.light}, ${t.dark} 75%)` }}
      >
        <span className="absolute inset-1.5 rounded-full border-2 border-dashed opacity-40" style={{ borderColor: t.ink }} />
        <svg aria-hidden viewBox="0 0 24 24" className="relative h-8 w-8" fill="none" stroke={t.ink} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
          <path d={BADGE_ICONS[badge.icon]} />
        </svg>
        {badge.count != null && badge.count > 1 && (
          <span className="absolute -bottom-1 -right-1 rounded-full bg-club px-1.5 text-xs font-bold text-white ring-2 ring-white">×{badge.count}</span>
        )}
      </span>
      <span className="mt-2 text-xs font-semibold leading-tight">{badge.label}</span>
      <span className="text-[11px] leading-tight text-muted">{badge.detail}</span>
    </li>
  );
}
