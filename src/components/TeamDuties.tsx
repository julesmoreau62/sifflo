import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { ActionForm } from "@/components/ActionForm";
import { fmtDayShort, nowMs } from "@/lib/dates";
import { DUTY_SUGGESTIONS } from "@/lib/duties";
import { rotateTeamDuty } from "@/actions/duties";

type Row = { id: string; kickoff: string; opponent: string; match_duties: { id: string; label: string; player_id: string | null }[] };

/** « Gérer l'équipe » : répartir une tâche à tour de rôle et voir qui fait quoi aux prochains matchs. */
export async function TeamDuties({ teamId }: { teamId: string }) {
  const supabase = await createClient();
  const [{ data: matches }, { data: roster }] = await Promise.all([
    supabase
      .from("matches")
      .select("id, kickoff, opponent, match_duties(id, label, player_id)")
      .eq("team_id", teamId)
      .eq("status", "scheduled")
      .gt("kickoff", new Date(nowMs()).toISOString())
      .order("kickoff")
      .limit(8),
    supabase.rpc("team_roster", { p_team: teamId }),
  ]);
  const names = new Map(((roster ?? []) as { player_id: string; display_name: string }[]).map((r) => [r.player_id, r.display_name]));
  const withDuties = ((matches ?? []) as Row[]).filter((m) => m.match_duties.length);

  return (
    <section className="card space-y-3">
      <div>
        <h2 className="h2">Tours de rôle</h2>
        <p className="text-xs text-muted">
          Lavage des maillots, goûter… Chaque famille à son tour, dans l&apos;ordre de l&apos;effectif, en reprenant après la dernière. Les
          familles sont prévenues, puis rappelées la veille ; elles peuvent rendre la tâche depuis la fiche du match.
        </p>
      </div>
      <ActionForm action={rotateTeamDuty} className="grid grid-cols-[1fr_auto] gap-2">
        <input type="hidden" name="team_id" value={teamId} />
        <input className="input" name="label" list="team-duties" maxLength={60} placeholder="Tâche (ex. lavage des maillots)" required />
        <datalist id="team-duties">
          {DUTY_SUGGESTIONS.map((s) => (
            <option key={s} value={s} />
          ))}
        </datalist>
        <select name="count" className="input" defaultValue="6" aria-label="Nombre de matchs">
          {[3, 6, 10, 15].map((n) => (
            <option key={n} value={n}>
              {n} matchs
            </option>
          ))}
        </select>
        <button className="btn-primary col-span-2">Répartir sur les prochains matchs</button>
      </ActionForm>
      {withDuties.length > 0 && (
        <ul className="divide-y divide-line text-sm">
          {withDuties.map((m) => (
            <li key={m.id} className="py-2">
              <Link href={`/matchs/${m.id}#tours`} className="font-semibold">
                {fmtDayShort(m.kickoff)} · {m.opponent}
              </Link>
              <div className="text-muted">
                {m.match_duties.map((d) => `${d.label} : ${d.player_id ? (names.get(d.player_id) ?? "Joueur") : "à prendre"}`).join(" · ")}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
