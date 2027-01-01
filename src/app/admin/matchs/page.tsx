import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Header, Empty, StatusChip } from "@/components/ui";
import { fmtDateTime, nowMs } from "@/lib/dates";
import { MatchForm } from "./MatchForm";
import { isPlateau, plateauTitle } from "@/lib/matches";
import { getClub } from "@/lib/club";

export const metadata = { title: "Gérer les matchs" };

export default async function Page() {
  const club = await getClub();
  const v = await requireStaff();
  const supabase = await createClient();
  let tq = supabase.from("teams").select("id, name, category").order("sort_order").order("name");
  if (!v.profile.is_admin) tq = tq.in("id", v.staffTeamIds);
  const { data: teams } = await tq;
  const ids = (teams ?? []).map((t) => t.id);

  const since = new Date(nowMs() - 14 * 86400 * 1000).toISOString();
  const { data: matches } = ids.length
    ? await supabase
        .from("matches")
        .select("id, kind, opponent, is_home, kickoff, status, score_for, score_against, teams(short_name)")
        .in("team_id", ids)
        .gte("kickoff", since)
        .order("kickoff")
        .limit(80)
    : { data: [] };

  const now = nowMs();
  return (
    <main className="admin-wide">
      <Header title="Matchs et résultats" back="/admin" />
      {/* Grand écran : la liste à gauche, le formulaire d'ajout reste visible à droite */}
      <div className="space-y-4 p-4 sm:px-7 xl:grid xl:grid-cols-[minmax(0,1fr)_24rem] xl:items-start xl:gap-8 xl:space-y-0">
        <section className="space-y-2">
          <h2 className="h2">Deux dernières semaines et à venir</h2>
          {!matches?.length && <Empty>Aucun match.</Empty>}
          <div className="rows empty:hidden">
          {matches?.map((m) => {
            const toScore = !isPlateau(m) && m.status === "scheduled" && new Date(m.kickoff).getTime() < now;
            return (
              <Link key={m.id} href={`/admin/matchs/${m.id}`} className="card flex items-center justify-between gap-3 py-3 xl:py-2.5">
                {/* Grand écran : la date en première colonne, sur la même ligne que l'affiche */}
                <div className="min-w-0 xl:flex xl:flex-row-reverse xl:items-baseline xl:justify-end xl:gap-4">
                  <div className="truncate font-semibold">
                    {(m.teams as unknown as { short_name: string } | null)?.short_name} · {isPlateau(m) ? plateauTitle(m, club) : m.opponent}
                  </div>
                  <div className="text-sm text-muted tabular-nums xl:w-36 xl:shrink-0 xl:text-[13px]">{fmtDateTime(m.kickoff)}</div>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <StatusChip status={m.status} />
                  {m.status === "played" && (
                    <span className="font-bold tabular-nums">
                      {m.score_for}–{m.score_against}
                    </span>
                  )}
                  {toScore && <span className="chip bg-accent text-club">Score à saisir</span>}
                </div>
              </Link>
            );
          })}
          </div>
        </section>

        {teams?.length ? (
          <section className="space-y-2 xl:sticky xl:top-28">
            <h2 className="h2">Nouveau match ou plateau</h2>
            <MatchForm teams={teams} />
          </section>
        ) : (
          <Empty>Crée d&apos;abord une équipe.</Empty>
        )}
      </div>
    </main>
  );
}
