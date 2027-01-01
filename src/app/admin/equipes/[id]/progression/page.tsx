import { notFound, redirect } from "next/navigation";
import { requireStaff, canManageTeam } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Header } from "@/components/ui";
import { Empty } from "@/components/ui-base";
import { ActionForm } from "@/components/ActionForm";
import { SubmitButton } from "@/components/SubmitButton";
import { GoalList, SkillsBook } from "@/components/Progression";
import { addGoal } from "@/actions/progression";
import { fmtDayShort } from "@/lib/dates";
import { FATIGUES, FEELINGS, feedbackSummary, ALL_SKILLS } from "@/lib/progression";
import { loadFeedback, loadGoals, loadPositions, loadSkills } from "@/lib/progression-data";

export const metadata = { title: "Progression des joueurs" };

/** Encadrement : pour chaque joueur ressenti, objectifs, compétences et postes préférés. */
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const v = await requireStaff();
  if (!canManageTeam(v, id)) redirect("/admin/equipes");
  const supabase = await createClient();

  const [{ data: team }, { data: tp }] = await Promise.all([
    supabase.from("teams").select("id, name").eq("id", id).single(),
    supabase.from("team_players").select("players(id, first_name, last_name, shirt_number)").eq("team_id", id),
  ]);
  if (!team) notFound();
  type Pl = { id: string; first_name: string; last_name: string; shirt_number: number | null };
  const players = ((tp ?? []).map((r) => r.players) as unknown as Pl[]).filter(Boolean).sort((a, b) => a.first_name.localeCompare(b.first_name));
  const ids = players.map((p) => p.id);

  const [goals, feedback, skills, positions, { data: matches }] = await Promise.all([
    loadGoals(supabase, ids),
    loadFeedback(supabase, ids),
    loadSkills(supabase, ids),
    loadPositions(supabase, ids),
    supabase.from("matches").select("id, opponent, kickoff").eq("team_id", id).eq("status", "played").order("kickoff", { ascending: false }).limit(20),
  ]);
  const matchName = new Map((matches ?? []).map((m) => [m.id, `${m.opponent} (${fmtDayShort(m.kickoff)})`]));
  const summaries = new Map(players.map((p) => [p.id, feedbackSummary(feedback.filter((f) => f.player_id === p.id))]));
  const alerts = players.filter((p) => summaries.get(p.id)?.alerts.length);

  return (
    <main>
      <Header title="Progression des joueurs" subtitle={team.name} back={`/admin/equipes/${id}`} />
      <div className="space-y-6 p-4">
        {alerts.length > 0 && (
          <section className="card space-y-2 border-amber-300 bg-amber-50 dark:bg-amber-950/30">
            <h2 className="h2">À surveiller</h2>
            <ul className="space-y-1 text-sm">
              {alerts.map((p) => (
                <li key={p.id}>
                  <b>{p.first_name} {p.last_name}</b> : {summaries.get(p.id)!.alerts.join(" · ")}
                </li>
              ))}
            </ul>
          </section>
        )}

        <section className="space-y-2">
          <h2 className="h2">Joueurs ({players.length})</h2>
          <p className="text-xs text-muted">Ressenti, objectifs, compétences et postes : visibles du joueur, de ses parents et de l&apos;encadrement uniquement.</p>
          {!players.length && <Empty>Aucun joueur dans l&apos;équipe.</Empty>}
          {players.map((p) => {
            const sum = summaries.get(p.id);
            const fb = feedback.filter((f) => f.player_id === p.id).slice(0, 5);
            const g = goals.get(p.id) ?? [];
            const sk = skills.get(p.id) ?? new Set<string>();
            const pos = positions.get(p.id);
            return (
              <details key={p.id} className="card py-3">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-2">
                  <span className="min-w-0">
                    {p.first_name} {p.last_name}
                    <span className="block text-xs text-muted">
                      {[pos?.length && pos.join(", "), g.filter((x) => !x.achieved_at).length && `${g.filter((x) => !x.achieved_at).length} objectif(s)`, `${sk.size}/${ALL_SKILLS.length} compétences`]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
                  </span>
                  {sum?.alerts.length ? <span className="chip bg-amber-100 text-amber-800">⚠︎</span> : sum ? <span className="chip bg-line text-muted">forme {sum.feeling}/5</span> : null}
                </summary>
                <div className="mt-3 space-y-4 border-t border-line pt-3">
                  <div className="space-y-1">
                    <div className="text-sm font-semibold">Ressenti après match</div>
                    {sum ? (
                      <>
                        <p className="text-xs text-muted">
                          Moyenne sur {sum.count} match{sum.count > 1 ? "s" : ""} : ressenti {sum.feeling}/5, fatigue {sum.fatigue}/5
                        </p>
                        <ul className="space-y-1 text-sm">
                          {fb.map((f) => (
                            <li key={f.match_id} className="rounded-xl bg-surface px-3 py-1.5">
                              <span className="text-xs text-muted">{matchName.get(f.match_id) ?? "Match"} · </span>
                              {FEELINGS[f.feeling]}, {FATIGUES[f.fatigue].toLowerCase()}
                              {f.pain && <b className="text-red-700"> · douleur</b>}
                              {f.comment && <span className="block text-xs">« {f.comment} »</span>}
                            </li>
                          ))}
                        </ul>
                      </>
                    ) : (
                      <p className="text-xs text-muted">Pas encore de ressenti (la famille le donne dans les 7 jours après un match).</p>
                    )}
                  </div>
                  <div className="space-y-2">
                    <div className="text-sm font-semibold">Objectifs</div>
                    <GoalList goals={g} teamId={id} staff />
                    {g.filter((x) => !x.achieved_at).length < 3 && (
                      <ActionForm action={addGoal} className="flex gap-2">
                        <input type="hidden" name="player_id" value={p.id} />
                        <input type="hidden" name="team_id" value={id} />
                        <input className="input flex-1" name="title" maxLength={120} required placeholder="Nouvel objectif" aria-label={`Objectif pour ${p.first_name}`} />
                        <SubmitButton className="btn-ghost text-sm">Ajouter</SubmitButton>
                      </ActionForm>
                    )}
                  </div>
                  <div className="space-y-2">
                    <div className="text-sm font-semibold">Carnet de compétences</div>
                    <SkillsBook acquired={sk} playerId={p.id} teamId={id} />
                  </div>
                  <p className="text-xs text-muted">Postes préférés : {pos?.length ? pos.join(" › ") : "pas encore donnés"}</p>
                </div>
              </details>
            );
          })}
        </section>
      </div>
    </main>
  );
}
