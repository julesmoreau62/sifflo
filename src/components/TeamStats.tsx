import { createClient } from "@/lib/supabase/server";
import { getClub } from "@/lib/club";
import { seasonStart } from "@/lib/sport-data";

/** Classement (montée/relégation en couleur, club surligné), forme et stats de la saison (classements des joueurs : TeamLeaders). */
export async function TeamStats({ teamId, up, down }: { teamId: string; up: number; down: number }) {
  const [supabase, club] = await Promise.all([createClient(), getClub()]);
  const [{ data: table }, { data: played }] = await Promise.all([
    supabase.from("standings").select("*").eq("team_id", teamId).order("position"),
    supabase
      .from("matches")
      .select("id, is_home, score_for, score_against, kickoff")
      .eq("team_id", teamId)
      .eq("status", "played")
      .gte("kickoff", seasonStart(club.season))
      .order("kickoff", { ascending: false }),
  ]);

  const ms = (played ?? []).filter((m) => m.score_for != null && m.score_against != null);
  const res = (m: (typeof ms)[number]) => (m.score_for! > m.score_against! ? "V" : m.score_for! < m.score_against! ? "D" : "N");
  const form = ms.slice(0, 5).map(res);
  const stats = {
    v: ms.filter((m) => res(m) === "V").length,
    n: ms.filter((m) => res(m) === "N").length,
    d: ms.filter((m) => res(m) === "D").length,
    bp: ms.reduce((s, m) => s + m.score_for!, 0),
    bc: ms.reduce((s, m) => s + m.score_against!, 0),
    cs: ms.filter((m) => m.score_against === 0).length,
    homeV: ms.filter((m) => m.is_home && res(m) === "V").length,
    awayV: ms.filter((m) => !m.is_home && res(m) === "V").length,
  };
  const rows = table ?? [];
  const n = rows.length;

  if (!rows.length && !ms.length) return null;

  const formColor = { V: "bg-emerald-600", N: "bg-zinc-400", D: "bg-red-600" } as const;

  return (
    <>
      {!!rows.length && (
        <section className="space-y-2">
          <h2 className="h2">Classement</h2>
          <div className="card overflow-x-auto p-0">
            <table className="w-full text-sm tabular-nums">
              <thead className="text-xs text-muted">
                <tr className="border-b border-line">
                  <th className="py-2 pl-3 text-left">#</th>
                  <th className="text-left">Équipe</th>
                  <th>J</th>
                  <th className="hidden sm:table-cell">G</th>
                  <th className="hidden sm:table-cell">N</th>
                  <th className="hidden sm:table-cell">P</th>
                  <th>Diff</th>
                  <th className="pr-3">Pts</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => {
                  const zone = r.position <= up ? "border-l-emerald-500" : r.position > n - down ? "border-l-red-500" : "border-l-transparent";
                  return (
                    <tr key={r.id} className={`border-b border-l-4 border-line last:border-b-0 ${zone} ${r.is_club ? "bg-accent/15 font-bold" : ""}`}>
                      <td className="py-2 pl-2">{r.position}</td>
                      <td className="max-w-[140px] truncate">{r.team_name}</td>
                      <td className="text-center">{r.played}</td>
                      <td className="hidden text-center sm:table-cell">{r.won}</td>
                      <td className="hidden text-center sm:table-cell">{r.drawn}</td>
                      <td className="hidden text-center sm:table-cell">{r.lost}</td>
                      <td className="text-center">{r.goals_for - r.goals_against > 0 ? "+" : ""}{r.goals_for - r.goals_against}</td>
                      <td className="pr-3 text-center font-bold">{r.points}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {(up > 0 || down > 0) && (
            <p className="text-xs text-muted">
              {up > 0 && (
                <span className="mr-3">
                  <span className="mr-1 inline-block h-2.5 w-2.5 rounded-lg bg-emerald-500" />
                  montée
                </span>
              )}
              {down > 0 && (
                <span>
                  <span className="mr-1 inline-block h-2.5 w-2.5 rounded-lg bg-red-500" />
                  relégation
                </span>
              )}
            </p>
          )}
        </section>
      )}

      {!!ms.length && (
        <section className="space-y-2">
          <h2 className="h2">Saison</h2>
          <div className="card space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted">Forme</span>
              <span className="flex gap-1">
                {form.map((f, i) => (
                  <span key={i} className={`inline-flex h-6 w-6 items-center justify-center rounded-xl text-xs font-bold text-white ${formColor[f]}`}>
                    {f}
                  </span>
                ))}
              </span>
            </div>
            <div className="grid grid-cols-4 gap-2 text-center">
              {[
                ["Victoires", stats.v],
                ["Nuls", stats.n],
                ["Défaites", stats.d],
                ["Clean sheets", stats.cs],
                ["Buts pour", stats.bp],
                ["Buts contre", stats.bc],
                ["V. domicile", stats.homeV],
                ["V. extérieur", stats.awayV],
              ].map(([l, n]) => (
                <div key={l} className="rounded-xl bg-surface p-2">
                  <div className="text-lg font-bold">{n}</div>
                  <div className="text-[11px] text-muted">{l}</div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}
    </>
  );
}
