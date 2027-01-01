import Link from "next/link";
import { notFound } from "next/navigation";
import { getViewer, canManageTeam } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Header, Empty } from "@/components/ui";
import { ActionForm } from "@/components/ActionForm";
import { fmtDay, fmtTime, isoToParisLocal, nowMs } from "@/lib/dates";
import { respondTraining, saveTrainingRollCall } from "@/actions/trainings";
import { responseCheer } from "@/lib/celebrate";

export const metadata = { title: "Entraînement" };

type Row = { player_id: string; response: "pending" | "present" | "absent" };
type RosterRow = { player_id: string; display_name: string; shirt_number: number | null; is_mine: boolean };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const v = await getViewer();
  const { data: t } = await supabase
    .from("trainings")
    .select("id, team_id, starts_at, ends_at, place, cancelled, cancel_reason, teams(name, short_name)")
    .eq("id", id)
    .maybeSingle();
  if (!t) notFound();
  const team = t.teams as unknown as { name: string; short_name: string } | null;

  const staff = canManageTeam(v, t.team_id);
  const member = v?.profile.status === "active" && (staff || v.memberTeamIds.includes(t.team_id));
  const day = isoToParisLocal(t.starts_at).slice(0, 10);

  const none = Promise.resolve({ data: [] });
  const [{ data: rosterData }, { data: rowsData }, { data: absData }, { data: callData }] = await Promise.all([
    member ? supabase.rpc("team_roster", { p_team: t.team_id }) : none,
    member ? supabase.from("training_players").select("player_id, response").eq("training_id", id) : none,
    // RLS : l'encadrement voit toute l'équipe, le parent seulement ses enfants
    member ? supabase.from("player_absences").select("player_id").lte("starts_on", day).gte("ends_on", day) : none,
    // L'appel n'est lisible que de l'encadrement
    staff ? supabase.from("training_attendance").select("player_id, attended").eq("training_id", id) : none,
  ]);
  const calls = (callData ?? []) as { player_id: string; attended: boolean }[];
  const roster = (rosterData ?? []) as RosterRow[];
  const rows = (rowsData ?? []) as Row[];
  const away = new Set((absData ?? []).map((a) => a.player_id));

  const stateOf = (pid: string) => {
    const r = rows.find((x) => x.player_id === pid);
    // Une réponse donnée l'emporte ; sinon l'absence déclarée à l'avance compte
    const response = r && r.response !== "pending" ? r.response : away.has(pid) ? "absent" : "pending";
    return { response, attended: calls.find((c) => c.player_id === pid)?.attended ?? null };
  };
  const list = roster.map((p) => ({ ...p, ...stateOf(p.player_id) }));
  const counts = {
    present: list.filter((p) => p.response === "present").length,
    absent: list.filter((p) => p.response === "absent").length,
    pending: list.filter((p) => p.response === "pending").length,
  };
  const pointed = list.some((p) => p.attended !== null);
  const started = nowMs() >= new Date(t.starts_at).getTime();
  const canRollCall = staff && !t.cancelled && nowMs() >= new Date(t.starts_at).getTime() - 30 * 60e3;
  const mine = list.filter((p) => p.is_mine);

  return (
    <main>
      <Header title={`Entraînement ${team?.short_name ?? ""}`} subtitle={team?.name} back={`/equipes/${t.team_id}`} />
      <div className="space-y-4 p-4">
        <section className="card space-y-1">
          <div className={`font-semibold first-letter:uppercase ${t.cancelled ? "line-through" : ""}`}>
            {fmtDay(t.starts_at)} · {fmtTime(t.starts_at)}–{fmtTime(t.ends_at)}
          </div>
          {t.place && <div className="text-sm text-muted">{t.place}</div>}
          {t.cancelled && (
            <p className="font-semibold text-red-600">Séance annulée{t.cancel_reason ? ` · ${t.cancel_reason}` : ""}</p>
          )}
        </section>

        {!member && <Empty>Les présences sont visibles des membres de l&apos;équipe.</Empty>}

        {member && mine.length > 0 && !t.cancelled && (
          <section className="space-y-2">
            {mine.map((p) => (
              <div key={p.player_id} className="card space-y-2">
                <div className="text-sm font-semibold">{p.display_name}</div>
                {started && !staff ? (
                  <p className="text-sm text-muted">
                    Séance commencée ·{" "}
                    {p.response === "present" ? "Présent" : p.response === "absent" ? "Absent" : "Sans réponse"}
                  </p>
                ) : (
                  <ActionForm action={respondTraining} done={responseCheer(p.response === "pending" ? 5 : undefined)} className="grid grid-cols-2 gap-2">
                    <input type="hidden" name="training_id" value={t.id} />
                    <input type="hidden" name="player_id" value={p.player_id} />
                    <button
                      name="response"
                      value="present"
                      className={p.response === "present" ? "btn bg-emerald-600 text-white" : "btn-ghost"}
                    >
                      ✓ Présent
                    </button>
                    <button
                      name="response"
                      value="absent"
                      className={p.response === "absent" ? "btn bg-red-600 text-white" : "btn-ghost"}
                    >
                      ✗ Absent
                    </button>
                  </ActionForm>
                )}
                {away.has(p.player_id) && (
                  <p className="text-xs text-muted">
                    Absence déclarée ce jour-là (<Link href="/absences" className="underline">voir</Link>).
                  </p>
                )}
              </div>
            ))}
          </section>
        )}

        {member && (
          <section className="card space-y-3">
            <h2 className="h2">Qui vient ?</h2>
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded-xl bg-emerald-50 p-2 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300">
                <div className="text-xl font-bold">{counts.present}</div>
                <div className="text-xs">présents</div>
              </div>
              <div className="rounded-xl bg-red-50 p-2 text-red-700 dark:bg-red-950/50 dark:text-red-300">
                <div className="text-xl font-bold">{counts.absent}</div>
                <div className="text-xs">absents</div>
              </div>
              <div className="rounded-xl bg-line/60 p-2">
                <div className="text-xl font-bold">{counts.pending}</div>
                <div className="text-xs text-muted">sans réponse</div>
              </div>
            </div>
            {!list.length && <Empty>Effectif non renseigné.</Empty>}
            {!canRollCall && (
              <ul className="divide-y divide-line text-sm">
                {list.map((p) => (
                  <li key={p.player_id} className="flex justify-between py-2">
                    <span>{p.display_name}</span>
                    <span className={p.response === "present" ? "text-emerald-600" : p.response === "absent" ? "text-red-600" : "text-muted"}>
                      {p.response === "present" ? "Présent" : p.response === "absent" ? "Absent" : "…"}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}

        {canRollCall && list.length > 0 && (
          <section className="card space-y-3">
            <div>
              <h2 className="h2">Faire l&apos;appel</h2>
              <p className="text-xs text-muted">
                {pointed
                  ? `Appel enregistré : ${list.filter((p) => p.attended).length} présent(s) sur ${list.length}. Tu peux le corriger.`
                  : "Coche les joueurs présents. Ceux qui ont répondu « présent » sont pré-cochés, les autres non. L'appel sert au suivi de l'assiduité."}
              </p>
            </div>
            <ActionForm action={saveTrainingRollCall} className="space-y-2">
              <input type="hidden" name="training_id" value={t.id} />
              <ul className="divide-y divide-line text-sm">
                {list.map((p) => (
                  <li key={p.player_id}>
                    <label className="flex items-center justify-between gap-2 py-2">
                      <span className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          name="attended"
                          value={p.player_id}
                          defaultChecked={p.attended ?? p.response === "present"}
                          className="h-5 w-5"
                        />
                        {p.display_name}
                      </span>
                      <span className="text-xs text-muted">
                        {p.response === "present" ? "a dit présent" : p.response === "absent" ? "a prévenu : absent" : ""}
                      </span>
                    </label>
                  </li>
                ))}
              </ul>
              <button className="btn-primary w-full">{pointed ? "Corriger l'appel" : "Enregistrer l'appel"}</button>
            </ActionForm>
          </section>
        )}
      </div>
    </main>
  );
}
