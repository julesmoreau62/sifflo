import { createClient } from "@/lib/supabase/server";
import { ActionForm } from "@/components/ActionForm";
import { nowMs } from "@/lib/dates";
import { DUTY_SUGGESTIONS } from "@/lib/duties";
import { addDuty, assignDuty, deleteDuty, releaseDuty, takeDuty } from "@/actions/duties";

type Duty = { id: string; label: string; player_id: string | null };
type RosterRow = { player_id: string; display_name: string; is_mine: boolean };

/** Tours de rôle d'un match (maillots, goûter…), réservés aux membres de l'équipe (la RLS ne renvoie rien aux autres). */
export async function MatchDuties({
  match,
  staff,
}: {
  match: { id: string; team_id: string; kickoff: string; status: string };
  staff: boolean;
}) {
  const supabase = await createClient();
  const [{ data: dutiesData }, { data: rosterData }] = await Promise.all([
    supabase.from("match_duties").select("id, label, player_id").eq("match_id", match.id).order("created_at"),
    supabase.rpc("team_roster", { p_team: match.team_id }),
  ]);
  const duties = (dutiesData ?? []) as Duty[];
  const roster = (rosterData ?? []) as RosterRow[];
  const open = match.status === "scheduled" && new Date(match.kickoff).getTime() > nowMs();
  if (!duties.length && !(staff && open)) return null;

  const mine = roster.filter((r) => r.is_mine);
  const nameOf = (id: string) => roster.find((r) => r.player_id === id)?.display_name ?? "Joueur";
  const first = (r: RosterRow) => r.display_name.split(" ")[0];
  const options = roster.map((r) => (
    <option key={r.player_id} value={r.player_id}>
      {r.display_name}
    </option>
  ));

  return (
    <section id="tours" className="card scroll-mt-4 space-y-3">
      <div>
        <h2 className="h2">Tours de rôle</h2>
        <p className="text-sm text-muted">Maillots, goûter… chaque famille à son tour.</p>
      </div>

      {!duties.length && <p className="text-sm text-muted">Aucune tâche pour ce match.</p>}

      <ul className="divide-y divide-line text-sm">
        {duties.map((d) => {
          const isMine = !!d.player_id && mine.some((m) => m.player_id === d.player_id);
          return (
            <li key={d.id} className="space-y-2 py-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold">{d.label}</span>
                <span className={d.player_id ? (isMine ? "font-semibold text-club dark:text-accent" : "") : "text-amber-800"}>
                  {d.player_id ? nameOf(d.player_id) : "À prendre"}
                </span>
              </div>
              {open && !staff && !d.player_id && mine.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {mine.map((p) => (
                    <ActionForm key={p.player_id} action={takeDuty}>
                      <input type="hidden" name="duty_id" value={d.id} />
                      <input type="hidden" name="player_id" value={p.player_id} />
                      <button className="btn-primary text-sm">Je m&apos;en charge{mine.length > 1 ? ` (${first(p)})` : ""}</button>
                    </ActionForm>
                  ))}
                </div>
              )}
              {open && !staff && isMine && (
                <ActionForm action={releaseDuty}>
                  <input type="hidden" name="duty_id" value={d.id} />
                  <button className="text-xs text-red-600 underline">Je ne peux plus (l&apos;éducateur sera prévenu)</button>
                </ActionForm>
              )}
              {open && staff && (
                <div className="flex flex-wrap items-center gap-2">
                  <ActionForm action={assignDuty} className="flex flex-1 gap-2">
                    <input type="hidden" name="duty_id" value={d.id} />
                    <select name="player_id" defaultValue={d.player_id ?? ""} className="input flex-1 py-1.5 text-sm" aria-label={`Famille chargée : ${d.label}`}>
                      <option value="">À prendre</option>
                      {options}
                    </select>
                    <button className="btn-ghost text-sm">OK</button>
                  </ActionForm>
                  <ActionForm action={deleteDuty}>
                    <input type="hidden" name="duty_id" value={d.id} />
                    <button className="text-xs text-red-600 underline">Supprimer</button>
                  </ActionForm>
                </div>
              )}
            </li>
          );
        })}
      </ul>

      {open && staff && (
        <ActionForm action={addDuty} className="space-y-2 rounded-xl bg-surface p-3">
          <input type="hidden" name="match_id" value={match.id} />
          <input className="input" name="label" list={`duties-${match.id}`} maxLength={60} placeholder="Tâche (ex. lavage des maillots)" required />
          <datalist id={`duties-${match.id}`}>
            {DUTY_SUGGESTIONS.map((s) => (
              <option key={s} value={s} />
            ))}
          </datalist>
          <select name="player_id" className="input" defaultValue="" aria-label="Famille chargée">
            <option value="">À prendre (une famille se propose)</option>
            {options}
          </select>
          <button className="btn-primary w-full">Ajouter la tâche</button>
        </ActionForm>
      )}
    </section>
  );
}
