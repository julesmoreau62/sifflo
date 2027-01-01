import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { getClub } from "@/lib/club";
import { seasonStart } from "@/lib/sport-data";
import { BADGE_ICONS, TIERS, type BadgeIcon, type Tier } from "@/lib/badge-icons";
import { topBy, type LeaderKey, type LeaderRow, type Ranked } from "@/lib/team-leaders";

const BOARDS: { key: LeaderKey; title: string; icon: BadgeIcon }[] = [
  { key: "goals", title: "Buteurs", icon: "ball" },
  { key: "assists", title: "Passeurs", icon: "shoe" },
  { key: "motm", title: "Hommes du match", icon: "star" },
];

const COLS: Record<number, string> = { 1: "", 2: "sm:grid-cols-2", 3: "sm:grid-cols-3" };

/** Podium : or, argent, bronze. */
const PODIUM: Record<number, Tier> = { 1: 3, 2: 2, 3: 1 };

function Rank({ rank }: { rank: number }) {
  const tier = PODIUM[rank];
  if (!tier) return <span className="flex h-6 w-6 shrink-0 items-center justify-center text-xs text-muted">{rank}</span>;
  const t = TIERS[tier];
  return (
    <span
      className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold shadow-sm"
      style={{ background: `radial-gradient(circle at 30% 25%, ${t.light}, ${t.dark} 80%)`, color: t.ink }}
    >
      {rank}
    </span>
  );
}

function Board({ title, icon, rows }: { title: string; icon: BadgeIcon; rows: Ranked[] }) {
  return (
    <div className="card space-y-2">
      <div className="flex items-center gap-2 text-sm font-semibold">
        <svg aria-hidden viewBox="0 0 24 24" className="h-5 w-5 text-club" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
          <path d={BADGE_ICONS[icon]} />
        </svg>
        {title}
      </div>
      <ol className="space-y-1.5 text-sm">
        {rows.map((r, i) => (
          <li key={`${i}-${r.player_name}`} className="flex items-center gap-2">
            <Rank rank={r.rank} />
            {r.player_id ? (
              <Link href={`/joueurs/${r.player_id}`} className="min-w-0 flex-1 truncate underline decoration-line underline-offset-2">
                {r.player_name}
              </Link>
            ) : (
              <span className="min-w-0 flex-1 truncate">{r.player_name}</span>
            )}
            <span className="font-bold tabular-nums">{r.value}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

/** Classements de la saison dans l'équipe : buteurs, passeurs, hommes du match (noms abrégés). */
export async function TeamLeaders({ teamId }: { teamId: string }) {
  const [club, supabase] = await Promise.all([getClub(), createClient()]);
  const { data } = await supabase.rpc("team_leaders", { p_team: teamId, p_since: seasonStart(club.season) });
  const rows = (data ?? []) as LeaderRow[];
  const boards = BOARDS.map((b) => ({ ...b, top: topBy(rows, b.key) })).filter((b) => b.top.length);
  if (!boards.length) return null;
  return (
    <section className="space-y-2">
      <h2 className="h2">Classements de la saison</h2>
      <div className={`grid gap-3 ${COLS[boards.length]}`}>
        {boards.map((b) => (
          <Board key={b.key} title={b.title} icon={b.icon} rows={b.top} />
        ))}
      </div>
    </section>
  );
}
