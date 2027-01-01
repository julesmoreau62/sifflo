// Blocs de la progression des joueurs, partagés entre « Ma progression » (famille) et l'encadrement.
import { ActionForm } from "@/components/ActionForm";
import { SubmitButton } from "@/components/SubmitButton";
import { savePositions, toggleSkill } from "@/actions/progression";
import { GoalActions } from "@/components/GoalActions";
export { RatingInput } from "@/components/GoalActions";
import { fmtDayShort } from "@/lib/dates";
import { goalTrend, POSITIONS, SKILL_GROUPS, skillLevel, ALL_SKILLS } from "@/lib/progression";
import type { Goal } from "@/lib/progression-data";

const Dots = ({ points }: { points: number[] }) => (
  <span className="flex items-end gap-0.5" aria-label={`Notes : ${points.join(", ")}`}>
    {points.slice(-8).map((p, i) => (
      <span key={i} className="w-1.5 rounded-sm bg-club dark:bg-accent" style={{ height: `${4 + p * 3}px`, opacity: 0.4 + p * 0.12 }} />
    ))}
  </span>
);

/** Objectifs d'un joueur : note de 1 à 5 à chaque point d'étape, courbe des notes, « atteint ». */
export function GoalList({ goals, teamId }: { goals: Goal[]; teamId?: string; staff?: boolean }) {
  if (!goals.length) return <p className="text-sm text-muted">Aucun objectif pour l&apos;instant.</p>;
  return (
    <ul className="space-y-2">
      {goals.map((g) => {
        const t = goalTrend(g.checkins);
        const recent = [...g.checkins].sort((a, b) => b.created_at.localeCompare(a.created_at));
        const coach = recent.find((c) => c.by_staff);
        return (
          <li key={g.id} className={`rounded-xl border border-line p-3 ${g.achieved_at ? "opacity-70" : ""}`}>
            <div className="flex items-start justify-between gap-2">
              <span className="text-sm font-semibold">
                {g.achieved_at ? "✓ " : ""}
                {g.title}
              </span>
              {t.points.length > 0 && <Dots points={t.points} />}
            </div>
            <div className="mt-1 text-xs text-muted">
              {t.last != null ? (
                <>
                  Dernière note {t.last}/5
                  {t.delta ? ` (${t.delta > 0 ? "+" : ""}${t.delta})` : ""}
                  {coach && (coach === recent[0] ? " (éducateur)" : ` · éducateur : ${coach.rating}/5`)}
                </>
              ) : (
                "Pas encore de point d'étape"
              )}
              {g.achieved_at && ` · atteint le ${fmtDayShort(g.achieved_at)}`}
            </div>
            {/* key : un nouveau point d'étape recrée le pied de carte, donc referme le formulaire */}
            <GoalActions key={g.checkins.length} goalId={g.id} achieved={!!g.achieved_at} teamId={teamId} />
          </li>
        );
      })}
    </ul>
  );
}

/** Carnet de compétences : lecture pour la famille, cases à cocher pour l'encadrement. */
export function SkillsBook({ acquired, playerId, teamId }: { acquired: Set<string>; playerId: string; teamId?: string }) {
  const level = skillLevel([...acquired].filter((s) => ALL_SKILLS.some((x) => x.id === s)).length);
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-3">
        <span className="h-2 flex-1 overflow-hidden rounded-full bg-line">
          <span className="block h-full bg-club dark:bg-accent" style={{ width: `${level.pct}%` }} />
        </span>
        <span className="text-sm tabular-nums text-muted">
          {acquired.size}/{ALL_SKILLS.length} · {level.label}
        </span>
      </div>
      {SKILL_GROUPS.map((g) => (
        <div key={g.title}>
          <div className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted">{g.title}</div>
          <ul className="space-y-1">
            {g.skills.map((s) => {
              const has = acquired.has(s.id);
              return (
                <li key={s.id} className="flex items-center justify-between gap-2 text-sm">
                  <span className={has ? "" : "text-muted"}>
                    {has ? "✅" : "⬜️"} {s.label}
                  </span>
                  {teamId && (
                    <form action={toggleSkill}>
                      <input type="hidden" name="player_id" value={playerId} />
                      <input type="hidden" name="team_id" value={teamId} />
                      <input type="hidden" name="skill" value={s.id} />
                      <input type="hidden" name="acquired" value={has ? "1" : "0"} />
                      <SubmitButton className="text-link text-xs">{has ? "Retirer" : "Acquis"}</SubmitButton>
                    </form>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </div>
  );
}

/** Postes préférés (trois au plus, dans l'ordre). */
export function PositionsForm({ playerId, positions, teamId }: { playerId: string; positions: string[]; teamId?: string }) {
  return (
    // key : l'envoi remet le formulaire à zéro ; le recréer après l'enregistrement affiche les postes enregistrés
    <ActionForm key={positions.join("|")} action={savePositions} className="space-y-2">
      <input type="hidden" name="player_id" value={playerId} />
      {teamId && <input type="hidden" name="team_id" value={teamId} />}
      <div className="grid grid-cols-3 gap-2">
        {["pos1", "pos2", "pos3"].map((k, i) => (
          <select key={k} name={k} className="input text-sm" defaultValue={positions[i] ?? ""} aria-label={`Poste préféré n° ${i + 1}`}>
            <option value="">{i === 0 ? "1er choix" : i === 1 ? "2e choix" : "3e choix"}</option>
            {POSITIONS.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        ))}
      </div>
      <SubmitButton className="btn-ghost w-full text-sm">Enregistrer les postes</SubmitButton>
    </ActionForm>
  );
}
