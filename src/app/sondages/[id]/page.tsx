import { notFound } from "next/navigation";
import { requireActive, canManageTeam } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Header } from "@/components/ui";
import { fmtDateTime, nowMs } from "@/lib/dates";
import { ConfirmButton } from "@/components/ConfirmButton";
import { StateForm } from "@/components/StateForm";
import { closePoll, deletePoll, remindPoll } from "@/actions/polls";
import { VoteForm } from "./VoteForm";

export const metadata = { title: "Sondage" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const v = await requireActive();
  const supabase = await createClient();
  const { data: poll } = await supabase
    .from("polls")
    .select("id, team_id, audience, question, details, multiple, allow_comment, closes_at, reminded_at, created_at, teams(short_name)")
    .eq("id", id)
    .maybeSingle();
  if (!poll) notFound();

  const manager = poll.team_id ? canManageTeam(v, poll.team_id) : v.profile.is_admin;
  const [{ data: results }, { data: mine }, { data: responses }] = await Promise.all([
    supabase.rpc("poll_results", { p_poll: id }),
    supabase.from("poll_answers").select("comment").eq("poll_id", id).eq("user_id", v.profile.id).maybeSingle(),
    manager ? supabase.rpc("poll_responses", { p_poll: id }) : Promise.resolve({ data: [] }),
  ]);
  const options = ((results ?? []) as { option_id: string; label: string; votes: number; mine: boolean }[]).map((r) => ({
    id: r.option_id,
    label: r.label,
    votes: Number(r.votes),
    mine: r.mine,
  }));
  const open = !poll.closes_at || Date.parse(poll.closes_at) > nowMs();
  const rows = (responses ?? []) as { user_id: string; display_name: string; choices: string | null; comment: string | null; answered_at: string | null }[];
  const waiting = rows.filter((r) => !r.answered_at);
  const done = rows.filter((r) => r.answered_at);
  const respondents = manager ? done.length : null;
  const max = Math.max(1, ...options.map((o) => o.votes));
  const from = (poll.teams as unknown as { short_name: string } | null)?.short_name ?? "Tout le club";

  return (
    <main>
      <Header title="Sondage" subtitle={from} back="/sondages" />
      <div className="space-y-4 p-4">
        <section className="space-y-1">
          <h2 className="text-xl font-bold">{poll.question}</h2>
          {poll.details && <p className="whitespace-pre-line text-sm text-muted">{poll.details}</p>}
          <p className="text-xs text-muted">
            {open ? (poll.closes_at ? `Ouvert jusqu'au ${fmtDateTime(poll.closes_at)}` : "Ouvert") : `Clos le ${fmtDateTime(poll.closes_at!)}`}
          </p>
        </section>

        {open && (
          <VoteForm
            pollId={id}
            options={options}
            multiple={poll.multiple}
            allowComment={poll.allow_comment}
            myComment={mine?.comment ?? null}
            answered={!!mine}
          />
        )}

        <section className="space-y-2">
          <h2 className="h2">Résultats{respondents != null ? ` · ${respondents} réponse${respondents > 1 ? "s" : ""} sur ${rows.length}` : ""}</h2>
          <ul className="card space-y-2 py-3 text-sm">
            {options.map((o) => (
              <li key={o.id} className="space-y-1">
                <div className="flex justify-between">
                  <span className={o.mine ? "font-semibold" : ""}>
                    {o.mine ? "✓ " : ""}
                    {o.label}
                  </span>
                  <span className="tabular-nums text-muted">{o.votes}</span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-line">
                  <div className="h-full bg-club dark:bg-accent" style={{ width: `${(100 * o.votes) / max}%` }} />
                </div>
              </li>
            ))}
          </ul>
        </section>

        {manager && (
          <>
            {open && waiting.length > 0 && (
              <StateForm action={remindPoll} className="space-y-2" confirmMessage={`Envoyer un rappel aux ${waiting.length} personne(s) sans réponse ?`}>
                <input type="hidden" name="poll_id" value={id} />
                <button className="btn-accent w-full">Relancer les {waiting.length} sans réponse</button>
                <p className="text-xs text-muted">
                  Seules ces personnes reçoivent une notification. Une relance toutes les 12 h au plus
                  {poll.reminded_at ? ` (dernière le ${fmtDateTime(poll.reminded_at)})` : ""}.
                </p>
              </StateForm>
            )}

            <section className="space-y-2">
              <h2 className="h2">Réponses (encadrement)</h2>
              <ul className="card divide-y divide-line py-1 text-sm">
                {done.map((r) => (
                  <li key={r.user_id} className="py-2">
                    <div className="flex justify-between gap-2">
                      <span>{r.display_name}</span>
                      <span className="text-right font-semibold">{r.choices}</span>
                    </div>
                    {r.comment && <p className="text-xs text-muted">{r.comment}</p>}
                  </li>
                ))}
                {!done.length && <li className="py-2 text-muted">Aucune réponse pour l&apos;instant.</li>}
              </ul>
            </section>
            {waiting.length > 0 && (
              <section className="space-y-2">
                <h2 className="h2">Sans réponse ({waiting.length})</h2>
                <p className="card text-sm">{waiting.map((r) => r.display_name).join(", ")}</p>
              </section>
            )}

            <div className="grid grid-cols-2 gap-2">
              {open ? (
                <form action={closePoll}>
                  <input type="hidden" name="poll_id" value={id} />
                  <ConfirmButton className="btn-ghost w-full" message="Clore le sondage maintenant ? Plus personne ne pourra répondre.">
                    Clore
                  </ConfirmButton>
                </form>
              ) : (
                <span />
              )}
              <form action={deletePoll}>
                <input type="hidden" name="poll_id" value={id} />
                <ConfirmButton className="btn-danger w-full" message="Supprimer définitivement ce sondage et ses réponses ?">
                  Supprimer
                </ConfirmButton>
              </form>
            </div>
          </>
        )}
      </div>
    </main>
  );
}
