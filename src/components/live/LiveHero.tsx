import Link from "next/link";
import { getClub } from "@/lib/club";
import { TeamBadge } from "@/components/ui";
import { Icon } from "@/components/Icon";
import { LiveClock } from "@/components/live/LiveClock";
import { liveLabel, type LiveState } from "@/lib/live";
import type { LiveMatch } from "@/lib/home";
import { PartnerMark, type Partner } from "@/components/PartnerCard";

/** Direct d'une de mes équipes, en tête de l'accueil : score et minute de jeu. */
export async function LiveHero({ m, now, sponsor }: { m: LiveMatch; now: number; sponsor?: Partner }) {
  const club = await getClub();
  const state: LiveState = {
    status: m.status,
    period: m.period,
    live_started_at: m.live_started_at,
    second_half_at: m.second_half_at,
    half_minutes: m.teams?.half_minutes ?? 45,
  };
  const sides = [
    { name: m.is_home ? club.name : m.opponent, score: m.is_home ? m.score_for : m.score_against, ours: m.is_home },
    { name: m.is_home ? m.opponent : club.name, score: m.is_home ? m.score_against : m.score_for, ours: !m.is_home },
  ];
  return (
    <Link href={`/matchs/${m.id}`} className="card block space-y-4 border-l-[3px] border-l-red-600 transition-colors hover:border-club/40">
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="chip gap-1.5 bg-red-600 text-white">
          <span aria-hidden="true" className="live-dot" />En direct · <LiveClock state={state} initial={liveLabel(state, now)} />
        </span>
        <span className="truncate font-bold tracking-wide uppercase">
          {m.teams?.short_name ?? ""}{m.competition ? ` · ${m.competition}` : ""}
        </span>
      </div>
      <div className="space-y-2.5">
        {sides.map((s) => (
          <div key={s.name} className="flex items-center gap-3">
            <TeamBadge name={s.name} ours={s.ours} size={28} />
            <span className="min-w-0 flex-1 truncate font-semibold">{s.name}</span>
            <span className="font-sport text-3xl font-bold tabular-nums">{s.score ?? 0}</span>
          </div>
        ))}
      </div>
      <div className="flex items-center justify-between gap-3 border-t border-line pt-3 text-xs text-muted">
        {sponsor ? (
          <span className="flex min-w-0 items-center gap-2">
            <span className="shrink-0">Présenté par</span>
            <span className="flex shrink-0 items-center justify-center rounded-lg bg-white px-1.5 py-1" style={{ width: 80, height: 28 }}>
              <PartnerMark p={sponsor} />
            </span>
          </span>
        ) : <span />}
        <span className="flex shrink-0 items-center gap-1 font-semibold">
          Suivre le match <Icon name="arrow" className="h-3.5 w-3.5" />
        </span>
      </div>
    </Link>
  );
}
