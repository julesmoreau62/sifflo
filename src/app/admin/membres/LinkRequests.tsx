import { createClient } from "@/lib/supabase/server";
import { approveLinkRequest, rejectLinkRequest } from "@/actions/invitations";
import { InviteLink } from "@/components/InviteLink";
import { fmtDayShort } from "@/lib/dates";
import { SubmitButton } from "@/components/SubmitButton";

/** Secrétariat : demandes arrivées par les liens d'invitation, et les liens de chaque équipe. */
export async function LinkRequests() {
  const supabase = await createClient();
  const [{ data: requests }, { data: teams }, { data: invites }] = await Promise.all([
    supabase.from("link_requests").select("id, user_id, team_id, kind, child_name, created_at, profiles(first_name, last_name)").order("created_at"),
    supabase.from("teams").select("id, name, short_name").order("sort_order"),
    supabase.from("team_invites").select("team_id, code"),
  ]);
  const team = new Map((teams ?? []).map((t) => [t.id, t]));
  type Req = { id: string; team_id: string; kind: "parent" | "self"; child_name: string; created_at: string; profiles: { first_name: string; last_name: string } | null };
  const list = (requests ?? []) as unknown as Req[];
  const candidates = await Promise.all(
    list.map(async (r) => {
      const { data } = await supabase.rpc("link_request_candidates", { p_request: r.id });
      return (data ?? []) as { player_id: string; full_name: string; linked: boolean }[];
    }),
  );
  // Proposition : le joueur dont le nom ressemble le plus à celui saisi par la famille
  const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().split(/[\s-]+/).filter(Boolean);
  const guess = (child: string, c: { player_id: string; full_name: string }[]) => {
    const words = new Set(norm(child));
    let best = { id: "", score: 0 };
    for (const p of c) {
      const score = norm(p.full_name).filter((w) => words.has(w)).length;
      if (score > best.score) best = { id: p.player_id, score };
    }
    return best.id;
  };

  return (
    <>
      <section className="space-y-2">
        <h2 className="h2">Demandes de rattachement ({list.length})</h2>
        {!list.length ? (
          <p className="text-sm text-muted">Aucune demande. Elles arrivent quand une famille utilise le lien d&apos;invitation d&apos;une équipe.</p>
        ) : (
          <ul className="grid gap-2 xl:grid-cols-2">
            {list.map((r, i) => (
              <li key={r.id} className="card space-y-2">
                <div className="text-sm">
                  <b>{r.profiles ? `${r.profiles.first_name} ${r.profiles.last_name}` : "Compte"}</b>{" "}
                  {r.kind === "self" ? "dit être le joueur" : "dit être parent de"} <b>{r.child_name}</b> · {team.get(r.team_id)?.short_name}
                  <span className="block text-xs text-muted">le {fmtDayShort(r.created_at)}</span>
                </div>
                <form action={approveLinkRequest} className="flex flex-wrap gap-2">
                  <input type="hidden" name="request_id" value={r.id} />
                  <select name="player_id" className="input min-w-0 flex-1 py-2 text-sm" defaultValue={guess(r.child_name, candidates[i])} required aria-label="Joueur à rattacher">
                    <option value="" disabled>Choisir le joueur…</option>
                    {candidates[i].map((c) => (
                      <option key={c.player_id} value={c.player_id}>{c.full_name}{c.linked ? " (déjà suivi)" : ""}</option>
                    ))}
                  </select>
                  <SubmitButton className="btn-primary py-2">Valider et rattacher</SubmitButton>
                </form>
                {!candidates[i].length && <p className="text-xs text-amber-800">L&apos;effectif de l&apos;équipe est vide : ajoute d&apos;abord le joueur.</p>}
                <form action={rejectLinkRequest}>
                  <input type="hidden" name="request_id" value={r.id} />
                  <SubmitButton className="text-xs text-red-600 underline">Écarter la demande</SubmitButton>
                </form>
              </li>
            ))}
          </ul>
        )}
      </section>
      <details className="card">
        <summary className="cursor-pointer font-semibold">Liens d&apos;invitation des équipes</summary>
        <ul className="mt-3 space-y-4">
          {(teams ?? []).map((t) => (
            <li key={t.id} className="space-y-1">
              <div className="text-sm font-semibold">{t.name}</div>
              <InviteLink teamId={t.id} teamName={t.name} initialCode={(invites ?? []).find((x) => x.team_id === t.id)?.code ?? null} />
            </li>
          ))}
        </ul>
      </details>
    </>
  );
}
