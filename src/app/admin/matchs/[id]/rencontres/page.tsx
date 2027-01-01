import { notFound, redirect } from "next/navigation";
import { requireStaff, canManageTeam } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Header, Empty } from "@/components/ui";
import { ActionForm } from "@/components/ActionForm";
import { addPlateauGame, deletePlateauGame } from "@/actions/plateaux";
import { getClub } from "@/lib/club";
import { fmtDateTime } from "@/lib/dates";

export const metadata = { title: "Rencontres du plateau" };

type Rank = {
  club: string;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goals_for: number;
  goals_against: number;
  goal_diff: number;
  points: number;
};

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const club = await getClub();
  const { id } = await params;
  const v = await requireStaff();
  const supabase = await createClient();
  const { data: m } = await supabase
    .from("matches")
    .select("id, team_id, kind, is_home, opponent, kickoff, teams(name)")
    .eq("id", id)
    .maybeSingle();
  if (!m) notFound();
  if (!canManageTeam(v, m.team_id)) redirect("/admin/matchs");
  if (m.kind !== "plateau" || !m.is_home) redirect(`/admin/matchs/${id}`);

  const [{ data: games }, { data: ranking }] = await Promise.all([
    supabase
      .from("plateau_games")
      .select("id, home_club, away_club, home_goals, away_goals")
      .eq("match_id", id)
      .order("created_at", { ascending: false }),
    supabase.rpc("plateau_ranking", { p_match: id }),
  ]);
  const rows = (ranking ?? []) as Rank[];

  // Clubs proposés : le nôtre, ceux annoncés sur le plateau et ceux déjà saisis
  const clubs = [
    ...new Set(
      [club.shortName, ...m.opponent.split(","), ...(games ?? []).flatMap((g) => [g.home_club, g.away_club])]
        .map((c) => c.trim())
        .filter(Boolean),
    ),
  ];

  return (
    <main>
      <Header
        title="Rencontres du plateau"
        subtitle={`${(m.teams as unknown as { name: string } | null)?.name ?? ""} · ${fmtDateTime(m.kickoff)}`}
        back={`/admin/matchs/${id}`}
      />
      <div className="space-y-5 p-4">
        <p className="text-sm text-muted">
          Réservé à l&apos;encadrement, rien n&apos;est publié aux familles. Saisis toutes les rencontres, y compris
          entre clubs invités, pour obtenir le classement des prix. Victoire 3 points, nul 1 point.
        </p>

        <ActionForm action={addPlateauGame} className="card space-y-3">
          <input type="hidden" name="match_id" value={id} />
          <datalist id="plateau-clubs">
            {clubs.map((c) => <option key={c} value={c} />)}
          </datalist>
          <div className="grid grid-cols-[1fr_4.5rem] gap-2">
            <input className="input" name="home_club" list="plateau-clubs" placeholder="Club" required maxLength={60} autoComplete="off" />
            <input className="input text-center text-xl font-bold" name="home_goals" type="number" min={0} max={99} inputMode="numeric" required aria-label="Buts" />
          </div>
          <div className="grid grid-cols-[1fr_4.5rem] gap-2">
            <input className="input" name="away_club" list="plateau-clubs" placeholder="Club" required maxLength={60} autoComplete="off" />
            <input className="input text-center text-xl font-bold" name="away_goals" type="number" min={0} max={99} inputMode="numeric" required aria-label="Buts" />
          </div>
          <button className="btn-primary w-full">Ajouter la rencontre</button>
        </ActionForm>

        <section className="space-y-2">
          <h2 className="h2">Classement</h2>
          {!rows.length ? (
            <Empty>Le classement apparaît dès la première rencontre saisie.</Empty>
          ) : (
            <div className="card overflow-x-auto p-0">
              <table className="w-full text-sm tabular-nums">
                <thead className="text-xs text-muted">
                  <tr className="border-b border-line">
                    <th className="py-2 pl-3 text-left">#</th>
                    <th className="text-left">Club</th>
                    <th>J</th>
                    <th>G</th>
                    <th>N</th>
                    <th>P</th>
                    <th>Diff</th>
                    <th className="pr-3">Pts</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r, i) => {
                    const ours = r.club.toLocaleLowerCase("fr-FR").startsWith(club.shortName.toLocaleLowerCase("fr-FR"));
                    return (
                      <tr key={r.club} className={`border-b border-line last:border-0 ${ours ? "bg-accent/15 font-semibold" : ""}`}>
                        <td className="py-2 pl-3">{i + 1}</td>
                        <td>{r.club}</td>
                        <td className="text-center">{r.played}</td>
                        <td className="text-center">{r.won}</td>
                        <td className="text-center">{r.drawn}</td>
                        <td className="text-center">{r.lost}</td>
                        <td className="text-center">{r.goal_diff > 0 ? `+${r.goal_diff}` : r.goal_diff}</td>
                        <td className="pr-3 text-center font-bold">{r.points}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          {rows.length > 1 && rows[0].points === rows[1].points && rows[0].goal_diff === rows[1].goal_diff && rows[0].goals_for === rows[1].goals_for && (
            <p className="text-xs text-muted">Égalité parfaite en tête : à départager (tirs au but, fair-play…).</p>
          )}
        </section>

        <section className="space-y-2">
          <h2 className="h2">Rencontres saisies ({games?.length ?? 0})</h2>
          {games?.map((g) => (
            <ActionForm key={g.id} action={deletePlateauGame} className="card flex items-center justify-between gap-3 py-3">
              <input type="hidden" name="match_id" value={id} />
              <input type="hidden" name="id" value={g.id} />
              <span className="min-w-0">
                {g.home_club} <span className="font-bold tabular-nums">{g.home_goals} – {g.away_goals}</span> {g.away_club}
              </span>
              <button className="btn-ghost shrink-0 px-3 text-sm" aria-label="Supprimer la rencontre">
                Supprimer
              </button>
            </ActionForm>
          ))}
        </section>
      </div>
    </main>
  );
}
