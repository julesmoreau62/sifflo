"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

/** Masquée sur l'accueil (le banc de touche y est déjà) et sur la page du match lui-même. */
export function BenchPillLink({ matches }: { matches: { id: string; team: string; score: string }[] }) {
  const path = usePathname();
  const shown = path === "/" ? [] : matches.filter((m) => !path.startsWith(`/matchs/${m.id}`));
  if (!shown.length) return null;
  return (
    <div className="bench-pill">
      {shown.map((m) => (
        <Link key={m.id} href={`/matchs/${m.id}#saisie`} aria-label={`Direct ${m.team}, ${m.score} : ouvrir la saisie`}>
          <span aria-hidden="true" className="live-dot shrink-0 text-red-600" />
          <span className="min-w-0 truncate font-semibold">{m.team} <span className="font-sport tabular-nums">{m.score}</span></span>
          <span className="ml-auto shrink-0 text-xs font-bold" style={{ color: "var(--club-readable)" }}>Saisie →</span>
        </Link>
      ))}
    </div>
  );
}
