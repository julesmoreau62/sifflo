import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { requireStaff, canManageTeam } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Header } from "@/components/ui";
import { ConfirmButton } from "@/components/ConfirmButton";
import { setResult, setMatchStatus, deleteMatch, setMatchSponsor } from "@/actions/matches";
import { getClub } from "@/lib/club";
import { MatchForm } from "../MatchForm";
import { fixtureLabel, isPlateau } from "@/lib/matches";
import { ActionForm } from "@/components/ActionForm";
import { setOfficial } from "@/actions/officials";
import { OFFICIAL_LABELS, OFFICIAL_ROLES } from "@/lib/officials";
import { SubmitButton } from "@/components/SubmitButton";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const club = await getClub();
  const { id } = await params;
  const v = await requireStaff();
  const supabase = await createClient();
  const { data: m } = await supabase.from("matches").select("*, teams(name)").eq("id", id).maybeSingle();
  if (!m) notFound();
  if (!canManageTeam(v, m.team_id)) redirect("/admin/matchs");

  let tq = supabase.from("teams").select("id, name, category").order("sort_order");
  if (!v.profile.is_admin) tq = tq.in("id", v.staffTeamIds);
  const { data: teams } = await tq;

  // Désignations : matchs à domicile seulement
  const withOfficials = m.is_home && !isPlateau(m);
  const [{ data: officials }, { data: members }] = withOfficials
    ? await Promise.all([
        supabase.from("match_officials").select("role, user_id").eq("match_id", id),
        supabase.rpc("assignable_members"),
      ])
    : [{ data: [] }, { data: [] }];

  // Partenaire qui présente le match : choix réservé aux dirigeants
  const [{ data: partners }, { data: sponsor }] = v.profile.is_admin
    ? await Promise.all([
        supabase.from("partners").select("id, name, sponsor_of_week").order("sort_order").order("name"),
        supabase.from("match_sponsors").select("partner_id").eq("match_id", id).maybeSingle(),
      ])
    : [{ data: [] }, { data: null }];
  const weekly = (partners ?? []).find((p) => p.sponsor_of_week);

  return (
    <main>
      <Header title={fixtureLabel(m, club)} subtitle={m.teams?.name} back="/admin/matchs" />
      <div className="space-y-5 p-4">
        <div className="grid grid-cols-2 gap-2">
          <Link href={`/matchs/${id}`} className="btn-ghost">
            Voir la fiche
          </Link>
          <Link href={`/matchs/${id}/convocation`} className="btn-accent">
            Convocation
          </Link>
        </div>
        {!isPlateau(m) && (
          <Link href={`/matchs/${id}/compo`} className="btn-ghost w-full">
            Composition{m.formation ? ` (${m.formation})` : ""}
          </Link>
        )}
        {isPlateau(m) && m.is_home && (
          <Link href={`/admin/matchs/${id}/rencontres`} className="btn-primary w-full">
            Rencontres et classement du plateau
          </Link>
        )}

        {!isPlateau(m) && (
        <section className="space-y-2">
          <h2 className="h2">Résultat</h2>
          <form action={setResult} className="card space-y-3">
            <input type="hidden" name="id" value={id} />
            <div className="grid grid-cols-[1fr_auto_1fr] items-end gap-3">
              <label className="text-center text-sm font-semibold">
                {club.shortName}
                <input
                  className="input mt-1 text-center text-2xl font-bold"
                  type="number"
                  min={0}
                  inputMode="numeric"
                  name="score_for"
                  defaultValue={m.score_for ?? ""}
                  required
                />
              </label>
              <span className="pb-3 text-2xl font-bold">–</span>
              <label className="text-center text-sm font-semibold">
                {m.opponent}
                <input
                  className="input mt-1 text-center text-2xl font-bold"
                  type="number"
                  min={0}
                  inputMode="numeric"
                  name="score_against"
                  defaultValue={m.score_against ?? ""}
                  required
                />
              </label>
            </div>
            <SubmitButton className="btn-primary w-full">
              {m.status === "played" ? "Corriger le score" : "Publier le résultat et prévenir"}
            </SubmitButton>
          </form>
        </section>
        )}

        {withOfficials && (
          <section className="space-y-2">
            <h2 className="h2">Arbitre et délégué du club</h2>
            <div className="card space-y-3">
              {OFFICIAL_ROLES.map((role) => (
                <ActionForm key={role} action={setOfficial} className="flex flex-wrap items-end gap-2">
                  <input type="hidden" name="match_id" value={id} />
                  <input type="hidden" name="role" value={role} />
                  <label className="min-w-0 flex-1 text-xs text-muted">
                    {OFFICIAL_LABELS[role]}
                    <select
                      name="user_id"
                      className="input mt-1"
                      defaultValue={(officials ?? []).find((o) => o.role === role)?.user_id ?? ""}
                    >
                      <option value="">Personne</option>
                      {((members ?? []) as { id: string; display_name: string }[]).map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.display_name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <button className="btn-ghost">Enregistrer</button>
                </ActionForm>
              ))}
              <p className="text-xs text-muted">
                La personne désignée est prévenue tout de suite, puis la veille du match vers 18 h.
              </p>
            </div>
          </section>
        )}

        {v.profile.is_admin && !!partners?.length && (
          <section className="space-y-2">
            <h2 className="h2">Partenaire du match</h2>
            <ActionForm action={setMatchSponsor} className="card flex flex-wrap items-end gap-2">
              <input type="hidden" name="match_id" value={id} />
              <label className="min-w-0 flex-1 text-xs text-muted">
                « Match présenté par »
                <select name="partner_id" className="input mt-1" defaultValue={sponsor?.partner_id ?? ""}>
                  <option value="">{weekly ? `Partenaire de la semaine (${weekly.name})` : "Aucun"}</option>
                  {partners.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </label>
              <button className="btn-ghost">Enregistrer</button>
              <p className="w-full text-xs text-muted">Affiché sur la fiche du match et sur l&apos;accueil pendant le direct.</p>
            </ActionForm>
          </section>
        )}

        <section className="space-y-2">
          <h2 className="h2">Statut</h2>
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                ["scheduled", "Prévu"],
                ["postponed", "Reporté"],
                ["cancelled", "Annulé"],
              ] as const
            ).map(([s, l]) => (
              <form key={s} action={setMatchStatus}>
                <input type="hidden" name="id" value={id} />
                <input type="hidden" name="status" value={s} />
                <SubmitButton
                  className={`w-full ${m.status === s ? "btn-primary" : "btn-ghost"}`}
                  disabled={m.status === s}
                >
                  {l}
                </SubmitButton>
              </form>
            ))}
          </div>
          <p className="text-xs text-muted">Reporter ou annuler prévient l&apos;équipe et ceux qui la suivent.</p>
        </section>

        <section className="space-y-2">
          <h2 className="h2">{isPlateau(m) ? "Infos du plateau" : "Infos du match"}</h2>
          <MatchForm m={m} teams={teams ?? []} />
        </section>

        <form action={deleteMatch}>
          <input type="hidden" name="id" value={id} />
          <ConfirmButton className="btn-danger w-full" message={`Supprimer définitivement ce ${isPlateau(m) ? "plateau" : "match"} et sa convocation ?`}>
            Supprimer {isPlateau(m) ? "le plateau" : "le match"}
          </ConfirmButton>
        </form>
      </div>
    </main>
  );
}
