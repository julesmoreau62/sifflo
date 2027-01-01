import { requireBureau, BUREAU_LABELS, type BureauRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Header, Empty } from "@/components/ui";
import { setMember, setMemberStaff, setMemberRoles, linkPlayer, unlinkPlayer } from "@/actions/admin";
import { LinkRequests } from "./LinkRequests";
import { fmtDayShort } from "@/lib/dates";
import { SubmitButton } from "@/components/SubmitButton";

export const metadata = { title: "Membres" };

type P = {
  id: string;
  first_name: string;
  last_name: string;
  phone: string | null;
  status: "pending" | "active" | "rejected";
  is_admin: boolean;
  roles: BureauRole[];
  request_note: string | null;
  created_at: string;
};

export default async function Page({ searchParams }: { searchParams: Promise<{ filtre?: string }> }) {
  const me = await requireBureau("secretaire");
  // Le secrétariat valide les comptes ; rôles, encadrement et rattachements restent aux dirigeants
  const full = me.profile.is_admin;
  const { filtre = "pending" } = await searchParams;
  const supabase = await createClient();

  let q = supabase
    .from("club_members")
    .select("status, is_admin, roles, request_note, created_at, profiles(id, first_name, last_name, phone)")
    .order("created_at", { ascending: false });
  if (filtre !== "tous") q = q.eq("status", filtre);
  const [{ data: rows }, { data: teams }, { data: staff }, { data: players }, { data: guardians }] =
    await Promise.all([
      q,
      supabase.from("teams").select("id, short_name, name").order("sort_order"),
      supabase.from("team_staff").select("team_id, user_id"),
      full
        ? supabase.from("players").select("id, first_name, last_name, user_id, team_players(teams(short_name))").order("last_name")
        : Promise.resolve({ data: null }),
      full ? supabase.from("guardians").select("player_id, user_id") : Promise.resolve({ data: null }),
    ]);

  type MemberRow = { status: P["status"]; is_admin: boolean; roles: BureauRole[]; request_note: string | null; created_at: string; profiles: Pick<P, "id" | "first_name" | "last_name" | "phone"> };
  const profiles: P[] = ((rows ?? []) as unknown as MemberRow[]).map(({ profiles: p, ...m }) => ({ ...p, ...m }));

  const playerLabel = (p: NonNullable<typeof players>[number]) => {
    const tp = (p.team_players as unknown as { teams: { short_name: string } | null }[]) ?? [];
    const t = tp.map((x) => x.teams?.short_name).filter(Boolean).join(", ");
    return `${p.first_name} ${p.last_name}${t ? ` (${t})` : ""}`;
  };

  const STATUS: Record<P["status"], string> = { pending: "En attente", active: "Validé", rejected: "Refusé" };
  const tabs = [
    { k: "pending", l: "En attente" },
    { k: "active", l: "Validés" },
    { k: "rejected", l: "Refusés" },
    { k: "tous", l: "Tous" },
  ];

  return (
    <main className="admin-wide">
      <Header title="Membres et accès" back="/admin" />
      {/* Grand écran : les fiches sur deux colonnes, chacune garde sa hauteur */}
      <div className="space-y-3 p-4 sm:px-7 lg:space-y-5">
        <LinkRequests />

        <div className="filter-bar max-lg:-mx-4 max-lg:flex-nowrap max-lg:overflow-x-auto max-lg:px-4 max-lg:[scrollbar-width:none]">
          {tabs.map((t) => (
            <a
              key={t.k}
              href={`?filtre=${t.k}`}
              className={`chip shrink-0 px-3 py-1.5 text-sm whitespace-nowrap ${filtre === t.k ? "pill-on" : "border border-line bg-card text-muted"}`}
            >
              {t.l}
            </a>
          ))}
        </div>

        {!profiles?.length && <Empty>Aucun membre ici.</Empty>}

        {/* Grand écran : une ligne par membre dans un même panneau, le détail se déplie sur plusieurs colonnes */}
        <div className="rows empty:hidden">
        {(profiles as P[] | null)?.map((p) => {
          const myStaff = (staff ?? []).filter((s) => s.user_id === p.id).map((s) => s.team_id);
          const children = (guardians ?? []).filter((g) => g.user_id === p.id).map((g) => g.player_id);
          const selfPlayer = (players ?? []).find((pl) => pl.user_id === p.id);
          return (
            <details key={p.id} className="card" open={p.status === "pending"}>
              <summary className="flex cursor-pointer list-none items-center justify-between gap-2">
                <div className="min-w-0 xl:grid xl:flex-1 xl:grid-cols-[minmax(0,22rem)_minmax(0,1fr)] xl:items-center xl:gap-4">
                  <div className="font-semibold">
                    {p.first_name} {p.last_name} {p.is_admin && <span className="chip bg-accent text-club">Dirigeant</span>}{" "}
                    {(p.roles ?? []).map((r) => (
                      <span key={r} className="chip mr-1 bg-club/10 text-club">{BUREAU_LABELS[r]}</span>
                    ))}
                  </div>
                  <div className="text-sm text-muted">{p.request_note || "—"}</div>
                </div>
                <span className="flex shrink-0 items-center gap-3">
                  <span className="hidden text-xs text-muted tabular-nums xl:inline">{STATUS[p.status]} · inscrit le {fmtDayShort(p.created_at)}</span>
                  <span className="text-muted">›</span>
                </span>
              </summary>

              <div className="mt-4 space-y-4 border-t border-line pt-4 xl:grid xl:grid-cols-[14rem_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.4fr)] xl:items-start xl:gap-6 xl:space-y-0">
                {p.phone && (
                  <a className="text-sm underline xl:col-span-4" href={`tel:${p.phone}`}>
                    📞 {p.phone}
                  </a>
                )}

                {!full && p.is_admin ? (
                  <p className="text-sm text-muted">Compte de dirigeant : seul un dirigeant le modifie.</p>
                ) : (
                  <form action={setMember} className="space-y-2">
                    <input type="hidden" name="user_id" value={p.id} />
                    <div className="flex flex-wrap gap-2">
                      <select name="status" defaultValue={p.status} className="input w-auto" disabled={p.id === me.profile.id}>
                        <option value="pending">En attente</option>
                        <option value="active">Validé</option>
                        <option value="rejected">Refusé</option>
                      </select>
                      {p.id === me.profile.id && <input type="hidden" name="status" value="active" />}
                      {full && (
                        <label className="flex items-center gap-2 text-sm">
                          <input type="checkbox" name="is_admin" defaultChecked={p.is_admin} disabled={p.id === me.profile.id} />
                          Dirigeant
                        </label>
                      )}
                      {p.id === me.profile.id && <input type="hidden" name="is_admin" value="on" />}
                    </div>
                    <SubmitButton className="btn-primary">Enregistrer le statut</SubmitButton>
                  </form>
                )}

                {full && (
                  <>
                    <form action={setMemberRoles} className="space-y-2">
                      <input type="hidden" name="user_id" value={p.id} />
                      <div className="label">Bureau</div>
                      <div className="flex flex-wrap gap-2">
                        {(Object.keys(BUREAU_LABELS) as BureauRole[]).map((r) => (
                          <label key={r} className="chip gap-1 border border-line bg-card px-3 py-1.5 text-sm">
                            <input type="checkbox" name="roles" value={r} defaultChecked={(p.roles ?? []).includes(r)} />
                            {BUREAU_LABELS[r]}
                          </label>
                        ))}
                      </div>
                      <p className="text-xs text-muted">Trésorier : cotisations et partenariats. Secrétaire : validation des comptes, licences et santé.</p>
                      <SubmitButton className="btn-ghost">Enregistrer le bureau</SubmitButton>
                    </form>

                    <form action={setMemberStaff} className="space-y-2">
                      <input type="hidden" name="user_id" value={p.id} />
                      <div className="label">Éducateur de</div>
                      <div className="flex flex-wrap gap-2">
                        {(teams ?? []).map((t) => (
                          <label key={t.id} className="chip gap-1 border border-line bg-card px-3 py-1.5 text-sm">
                            <input type="checkbox" name="team_ids" value={t.id} defaultChecked={myStaff.includes(t.id)} />
                            {t.short_name}
                          </label>
                        ))}
                      </div>
                      <SubmitButton className="btn-ghost">Enregistrer les équipes</SubmitButton>
                    </form>

                    <div className="space-y-2">
                      <div className="label">Joueurs rattachés</div>
                      {selfPlayer && (
                        <form action={unlinkPlayer} className="flex items-center justify-between text-sm">
                          <input type="hidden" name="user_id" value={p.id} />
                          <input type="hidden" name="player_id" value={selfPlayer.id} />
                          <input type="hidden" name="as" value="self" />
                          <span>🙋 Est le joueur {playerLabel(selfPlayer)}</span>
                          <SubmitButton className="text-red-600">Retirer</SubmitButton>
                        </form>
                      )}
                      {children.map((cid) => {
                        const c = (players ?? []).find((pl) => pl.id === cid);
                        if (!c) return null;
                        return (
                          <form key={cid} action={unlinkPlayer} className="flex items-center justify-between text-sm">
                            <input type="hidden" name="user_id" value={p.id} />
                            <input type="hidden" name="player_id" value={cid} />
                            <input type="hidden" name="as" value="guardian" />
                            <span>👪 Parent de {playerLabel(c)}</span>
                            <SubmitButton className="text-red-600">Retirer</SubmitButton>
                          </form>
                        );
                      })}
                      <form action={linkPlayer} className="flex flex-wrap gap-2">
                        <input type="hidden" name="user_id" value={p.id} />
                        <select name="as" className="input w-auto">
                          <option value="guardian">Parent de</option>
                          <option value="self">Est le joueur</option>
                        </select>
                        <select name="player_id" className="input min-w-0 flex-1" defaultValue="">
                          <option value="" disabled>
                            Choisir un joueur…
                          </option>
                          {(players ?? []).map((pl) => (
                            <option key={pl.id} value={pl.id}>
                              {playerLabel(pl)}
                            </option>
                          ))}
                        </select>
                        <SubmitButton className="btn-ghost">Rattacher</SubmitButton>
                      </form>
                      {!players?.length && (
                        <p className="text-xs text-muted">Ajoute d&apos;abord les joueurs dans Équipes.</p>
                      )}
                    </div>
                  </>
                )}
              </div>
            </details>
          );
        })}
        </div>
      </div>
    </main>
  );
}
