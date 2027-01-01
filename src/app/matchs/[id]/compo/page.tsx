import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { requireStaff, canManageTeam } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Header } from "@/components/ui";
import { fmtDateTime } from "@/lib/dates";
import { fixtureLabel, isPlateau } from "@/lib/matches";
import { defaultFormation, FORMATIONS } from "@/lib/lineup";
import { loadDiscipline } from "@/lib/sport-data";
import { LineupEditor, type PoolPlayer } from "./LineupEditor";
import { getClub } from "@/lib/club";

export const metadata = { title: "Composition" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const club = await getClub();
  const { id } = await params;
  const v = await requireStaff();
  const supabase = await createClient();
  const { data: m } = await supabase
    .from("matches")
    .select("id, team_id, kind, opponent, is_home, kickoff, formation, teams(name, short_name, category)")
    .eq("id", id)
    .maybeSingle();
  if (!m) notFound();
  if (!canManageTeam(v, m.team_id)) redirect(`/matchs/${id}`);
  if (isPlateau(m)) redirect(`/matchs/${id}`);
  const team = m.teams as unknown as { name: string; short_name: string; category: string | null } | null;

  const [{ data: roster }, { data: conv }, { data: lineup }] = await Promise.all([
    supabase.rpc("team_roster", { p_team: m.team_id }),
    supabase.from("convocations").select("convocation_players(player_id, response)").eq("match_id", id).maybeSingle(),
    supabase.from("match_lineups").select("player_id, role, slot").eq("match_id", id),
  ]);
  const all = (roster ?? []) as { player_id: string; display_name: string; shirt_number: number | null }[];

  // Vivier : les convoqués qui n'ont pas répondu « absent », sinon tout l'effectif
  const convoked = ((conv?.convocation_players ?? []) as { player_id: string; response: string }[]).filter((c) => c.response !== "absent");
  const inLineup = new Set((lineup ?? []).map((l) => l.player_id));
  const poolIds = new Set(convoked.length ? convoked.map((c) => c.player_id) : all.map((p) => p.player_id));
  for (const pid of inLineup) poolIds.add(pid);

  const discipline = await loadDiscipline(supabase, [...poolIds]);
  const pool: PoolPlayer[] = all
    .filter((p) => poolIds.has(p.player_id))
    .map((p) => ({
      id: p.player_id,
      name: p.display_name,
      number: p.shirt_number,
      note: discipline.get(p.player_id)?.suspended ? "suspendu" : undefined,
    }));

  const formations = Object.values(FORMATIONS).flat();
  const formation = m.formation && formations.includes(m.formation) ? m.formation : defaultFormation(team ?? {});
  const slots: Record<number, string> = {};
  for (const l of lineup ?? []) if (l.role === "starter" && l.slot != null) slots[l.slot] = l.player_id;

  return (
    <main className="admin-wide">
      <Header title="Composition" subtitle={`${team?.name ?? ""} · ${fixtureLabel(m, club)} · ${fmtDateTime(m.kickoff)}`} back={`/matchs/${id}`} />
      <div className="space-y-4 p-4 sm:px-7">
        <p className="text-xs text-muted">
          Visible de l&apos;encadrement uniquement.{" "}
          {convoked.length
            ? "Joueurs proposés : les convoqués qui n'ont pas répondu « absent »."
            : <>Pas encore de convocation : tout l&apos;effectif est proposé. <Link href={`/matchs/${id}/convocation`} className="underline">Convoquer</Link></>}{" "}
          Les changements se saisissent ensuite pendant le direct, et le temps de jeu de chacun est calculé pour la saison.
        </p>
        <LineupEditor
          matchId={id}
          pool={pool}
          initialFormation={formation}
          initialSlots={slots}
          initialSubs={(lineup ?? []).filter((l) => l.role === "sub").map((l) => l.player_id)}
        />
      </div>
    </main>
  );
}
