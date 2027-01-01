import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { voteMotm } from "@/actions/motm";
import { fmtDateTime } from "@/lib/dates";
import { SubmitButton } from "@/components/SubmitButton";
import { ActionForm } from "@/components/ActionForm";

/** Homme du match : vote 24 h après la fin, puis « élu par les supporters ». */
export async function Motm({
  matchId,
  endedAt,
  viewerId,
  active,
}: {
  matchId: string;
  endedAt: string;
  viewerId: string | null;
  active: boolean;
}) {
  const supabase = await createClient();
  const closesAt = new Date(new Date(endedAt).getTime() + 24 * 3600 * 1000);
  const [{ data: open }, { data: results }, candidates, mine] = await Promise.all([
    supabase.rpc("motm_open", { p_match: matchId }),
    supabase.rpc("motm_results", { p_match: matchId }),
    active ? supabase.rpc("motm_candidates", { p_match: matchId }) : Promise.resolve({ data: [] }),
    viewerId
      ? supabase.from("motm_votes").select("player_id").eq("match_id", matchId).eq("voter_id", viewerId).maybeSingle()
      : Promise.resolve({ data: null }),
  ]);

  const res = (results ?? []) as { player_id: string; player_name: string; votes: number }[];
  const total = res.reduce((n, r) => n + Number(r.votes), 0);
  const cands = (candidates.data ?? []) as { player_id: string; player_name: string }[];
  const myVote = (mine.data as { player_id: string } | null)?.player_id;

  if (!open) {
    if (!res.length) return null;
    const w = res[0];
    return (
      <section className="card flex items-center gap-3 border-accent">
        <span className="text-3xl">🏅</span>
        <div>
          <div className="text-xs font-bold tracking-wide text-accent uppercase">Homme du match</div>
          <div className="text-lg font-bold">{w.player_name}</div>
          <div className="text-xs text-muted">
            Élu par les supporters · {w.votes} vote{Number(w.votes) > 1 ? "s" : ""} sur {total}
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="card space-y-3 border-accent">
      <div>
        <h2 className="h2">🏅 Homme du match</h2>
        <p className="text-xs text-muted">Vote ouvert jusqu&apos;au {fmtDateTime(closesAt)} · un vote par compte.</p>
      </div>

      {!active ? (
        <p className="text-sm">
          <Link href="/connexion" className="underline">
            Connecte-toi
          </Link>{" "}
          pour voter.
        </p>
      ) : (
        <ActionForm action={voteMotm} done={{ title: "Vote enregistré", detail: "Résultats en direct", xp: myVote ? undefined : 5 }} className="grid grid-cols-2 gap-2">
          <input type="hidden" name="match_id" value={matchId} />
          {cands.map((c) => (
            <SubmitButton
              key={c.player_id}
              name="player_id"
              value={c.player_id}
              className={myVote === c.player_id ? "btn-accent" : "btn-ghost"}
            >
              {myVote === c.player_id ? "★ " : ""}
              {c.player_name}
            </SubmitButton>
          ))}
        </ActionForm>
      )}

      {total > 0 && (
        <ul className="space-y-1.5">
          {res.map((r) => (
            <li key={r.player_id} className="text-sm">
              <div className="flex justify-between">
                <span>{r.player_name}</span>
                <span className="text-muted tabular-nums">{Math.round((Number(r.votes) / total) * 100)} %</span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-line">
                <div className="h-full bg-accent" style={{ width: `${(Number(r.votes) / total) * 100}%` }} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
