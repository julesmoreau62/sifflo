import Link from "next/link";
import { Icon } from "@/components/Icon";
import { LiveClock } from "@/components/live/LiveClock";
import { liveLabel, type LiveState } from "@/lib/live";
import { fmtTime } from "@/lib/dates";
import type { BenchMatch } from "@/lib/bench";

/** « Banc de touche » : raccourci de l'encadrement vers la saisie du match, en tête de l'accueil. */
export function BenchCard({ m, now }: { m: BenchMatch; now: number }) {
  const href = `/matchs/${m.id}`;
  const score = `${m.score_for ?? 0} – ${m.score_against ?? 0}`;
  // Les changements se saisissent sur la page du match une fois la compo faite
  const subs = m.lineup ? `${href}#changements` : `${href}/compo`;

  if (m.status === "live") {
    const state: LiveState = {
      status: m.status, period: m.period, live_started_at: m.live_started_at,
      second_half_at: m.second_half_at, half_minutes: m.half_minutes,
    };
    return (
      <div className="card space-y-3 border-l-[3px] border-l-red-600">
        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="chip gap-1.5 bg-red-600 text-white"><span aria-hidden="true" className="live-dot" />En direct · <LiveClock state={state} initial={liveLabel(state, now)} /></span>
          <span className="eyebrow truncate text-muted">Banc de touche · {m.team}</span>
        </div>
        <div className="space-y-1.5">
          <p className="flex items-center justify-between gap-3 font-semibold"><span className="truncate">{m.team}</span><span className="font-sport text-3xl font-bold tabular-nums">{m.score_for ?? 0}</span></p>
          <p className="flex items-center justify-between gap-3 text-muted"><span className="truncate">{m.opponent}</span><span className="font-sport text-3xl font-bold tabular-nums text-ink">{m.score_against ?? 0}</span></p>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Link href={`${href}#saisie`} className="btn-ghost">+ But, carton</Link>
          <Link href={subs} className="btn-ghost">{m.lineup ? "Changement" : "Faire la compo"}</Link>
        </div>
        <Link href={`${href}#saisie`} className="btn-primary w-full">Ouvrir la saisie <Icon name="arrow" className="ml-auto h-4 w-4" /></Link>
      </div>
    );
  }

  if (m.status === "played") {
    return (
      <div className="card space-y-3 border-l-[3px] border-l-green-600">
        <div className="flex items-center justify-between gap-2">
          <p className="eyebrow text-muted">Banc de touche · Terminé</p>
          <span className="font-sport text-xl font-bold tabular-nums">{score}</span>
        </div>
        <p className="font-bold">{m.team} · {m.opponent}</p>
        <ul className="space-y-1.5 text-sm">
          {m.lineup && <li><Link href={`${href}#changements`} className="text-link">Vérifier les changements et le temps de jeu <Icon name="arrow" className="h-3.5 w-3.5" /></Link></li>}
          <li><Link href={`${href}#homme-du-match`} className="text-link">Voir le vote de l&apos;homme du match <Icon name="arrow" className="h-3.5 w-3.5" /></Link></li>
        </ul>
      </div>
    );
  }

  const minutes = Math.round((Date.parse(m.kickoff) - now) / 60e3);
  const when = minutes > 0 ? `Coup d’envoi à ${fmtTime(m.kickoff)} · dans ${minutes >= 60 ? `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, "0")}` : `${minutes} min`}` : `Coup d’envoi prévu à ${fmtTime(m.kickoff)}`;
  return (
    <div className="card space-y-3 border-l-[3px] border-l-accent">
      <div>
        <p className="eyebrow text-muted">Banc de touche · {m.team}</p>
        <p className="mt-2 font-bold">{m.is_home ? "Contre" : "Chez"} {m.opponent}</p>
        <p className="mt-1 text-sm text-muted">{when}{m.present !== null ? ` · ${m.present} présent${m.present > 1 ? "s" : ""}` : ""}</p>
      </div>
      <Link href={`${href}#saisie`} className="btn w-full bg-red-600 text-white">● Lancer le direct</Link>
      <p className="flex flex-wrap gap-x-4 text-sm">
        <Link href={`${href}/compo`} className="text-link">Compo</Link>
        <Link href={`${href}#convocation`} className="text-link">Convocation</Link>
      </p>
    </div>
  );
}
