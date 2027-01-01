import Link from "next/link";
import { requireBureau, isTreasurer, isSecretary } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getClub } from "@/lib/club";
import { Header, Empty } from "@/components/ui";
import { isComplete } from "@/lib/licences";
import { feeBalance, fmtEuros, FEE_METHODS, type DossierRow, type FeeMethod } from "@/lib/bureau";
import { setPaymentCashed, remindDossiers } from "@/actions/bureau";
import { StateForm } from "@/components/StateForm";
import { fmtDateOnly, parisToday } from "@/lib/dates";
import { DossierTable } from "./DossierTable";
import { LicenceClaims } from "@/components/LicenceClaims";
import { SubmitButton } from "@/components/SubmitButton";

export const metadata = { title: "Dossiers et cotisations" };

const FILTERS = [
  { k: "incomplets", l: "Incomplets" },
  { k: "impayes", l: "Cotisation due" },
  { k: "tous", l: "Tous" },
];

export default async function Page({ searchParams }: { searchParams: Promise<{ equipe?: string; filtre?: string }> }) {
  const club = await getClub();
  const v = await requireBureau("tresorier", "secretaire");
  const canFee = isTreasurer(v);
  const canDoc = isSecretary(v);
  const { equipe = "", filtre = "incomplets" } = await searchParams;
  const supabase = await createClient();

  const [{ data }, { data: teams }, partners, { data: cheques }] = await Promise.all([
    supabase.rpc("licence_overview", { p_season: club.season }),
    supabase.from("teams").select("id, short_name").order("sort_order"),
    canFee
      ? Promise.all([
          supabase.from("partners").select("id, name").order("name"),
          supabase.from("partner_private").select("partner_id, amount, contract_start, contract_end"),
        ])
      : null,
    // Chèques pas encore encaissés (paiement en plusieurs fois), du plus proche au plus lointain
    canFee
      ? supabase.from("fee_payments").select("id, player_id, amount, method, paid_on, cash_on").eq("season", club.season).eq("cashed", false).order("cash_on", { nullsFirst: true })
      : { data: null },
  ]);
  const all = (data ?? []) as DossierRow[];
  const inTeam = (r: DossierRow) => !equipe || (r.teams ?? "").split(", ").includes(equipe);
  const rows = all.filter(inTeam).filter((r) => (filtre === "impayes" ? !r.fee_paid : filtre === "incomplets" ? !isComplete(r) : true));

  const scope = all.filter(inTeam);
  const paid = scope.filter((r) => r.fee_paid);
  const sums = { paid: 0, expected: 0, left: 0 };
  for (const b of scope.map(feeBalance)) {
    sums.paid += b.paid;
    sums.expected += b.expected ?? 0;
    sums.left += b.left ?? 0;
  }
  const noRate = scope.filter((r) => r.fee_expected == null).length;
  const tiles = [
    { label: "Joueurs", value: String(scope.length) },
    { label: "Dossiers complets", value: String(scope.filter((r) => isComplete(r)).length) },
    { label: "Licences validées", value: String(scope.filter((r) => r.licence_ok).length) },
    { label: "Cotisations payées", value: `${paid.length}/${scope.length}` },
    ...(canFee
      ? [
          { label: "Attendu", value: fmtEuros(sums.expected) },
          { label: "Encaissé", value: fmtEuros(sums.paid) },
          { label: "Reste dû", value: fmtEuros(sums.left) },
          { label: "Chèques à encaisser", value: fmtEuros((cheques ?? []).reduce((t, c) => t + Number(c.amount), 0)) },
        ]
      : []),
  ];
  // Relances : ce que le bouton enverra, dans le périmètre affiché (tout le club ou l'équipe choisie)
  const teamId = (teams ?? []).find((t) => t.short_name === equipe)?.id ?? "";
  const feeDue = scope.filter((r) => !r.fee_paid).length;
  const docDue = scope.filter((r) => !(r.licence_ok && r.health !== "missing")).length;
  const where = equipe ? `de l'équipe ${equipe}` : "de tout le club";
  const nameOf = new Map(all.map((r) => [r.player_id, `${r.first_name} ${r.last_name}`]));
  const today = parisToday();

  const sponsors = partners
    ? (partners[0].data ?? []).map((p) => ({ ...p, priv: (partners[1].data ?? []).find((x) => x.partner_id === p.id) })).filter((p) => p.priv?.amount != null)
    : [];
  const sponsorTotal = sponsors.reduce((s, p) => s + Number(p.priv?.amount ?? 0), 0);

  const href = (k: Record<string, string>) => `?${new URLSearchParams({ equipe, filtre, ...k }).toString()}`;
  const who = [canDoc && "licences et santé", canFee && "cotisations"].filter(Boolean).join(" et ");

  return (
    <main className="admin-wide">
      <Header title={canFee ? "Dossiers et cotisations" : "Dossiers de licence"} subtitle={`Tous les joueurs des effectifs · saison ${club.season}`} back="/admin" />
      <div className="space-y-5 p-4 sm:px-7">
        <p className="text-xs text-muted">
          Tu modifies ici : {who}. Réservé au bureau : ni les parents ni les joueurs ne voient cette page, et les dates de naissance n&apos;y figurent pas.
          {!club.feesByStaff && " Les éducateurs voient les cotisations sans pouvoir les modifier (réglage du club)."}
        </p>
        <LicenceClaims season={club.season} players={scope.map((r) => ({ id: r.player_id, name: `${r.first_name} ${r.last_name}` }))} />
        {canFee && (
          <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
            <Link href="/admin/dossiers/tarifs" className="text-link">Tarifs et réduction fratrie →</Link>
            {noRate > 0 && <span className="text-xs text-amber-800">{noRate} joueur{noRate > 1 ? "s" : ""} sans tarif : l&apos;attendu et le reste dû ne les comptent pas.</span>}
          </p>
        )}

        <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
          {tiles.map((t) => (
            <div key={t.label} className="kpi">
              <div className="kpi-value">{t.value}</div>
              <div className="kpi-label">{t.label}</div>
            </div>
          ))}
        </div>

        <nav aria-label="Filtres" className="filter-bar">
          {FILTERS.map((f) => (
            <a key={f.k} href={href({ filtre: f.k })} aria-current={filtre === f.k ? "page" : undefined} className={`chip px-3 py-1.5 text-sm ${filtre === f.k ? "pill-on" : "border border-line bg-card text-muted"}`}>
              {f.l}
            </a>
          ))}
          <span className="mx-1 h-5 w-px bg-line" aria-hidden="true" />
          <a href={href({ equipe: "" })} aria-current={!equipe ? "page" : undefined} className={`chip px-3 py-1.5 text-sm ${!equipe ? "pill-on" : "border border-line bg-card text-muted"}`}>
            Toutes les équipes
          </a>
          {(teams ?? []).map((t) => (
            <a key={t.short_name} href={href({ equipe: t.short_name })} aria-current={equipe === t.short_name ? "page" : undefined} className={`chip px-3 py-1.5 text-sm ${equipe === t.short_name ? "pill-on" : "border border-line bg-card text-muted"}`}>
              {t.short_name}
            </a>
          ))}
        </nav>

        {scope.length > 0 && (
          <section className="card flex flex-wrap items-center gap-x-6 gap-y-3" aria-label="Relances">
            <div className="min-w-0 flex-1 basis-64">
              <h2 className="font-semibold">Relancer les familles</h2>
              <p className="text-xs text-muted">
                Notification aux parents et aux joueurs {where}. Une relance par jour et par joueur au plus, inscrite au journal.
              </p>
            </div>
            {canFee && (
              <StateForm action={remindDossiers} className="space-y-2" confirmMessage={`Relancer les familles ${where} dont la cotisation est due (${feeDue} joueur${feeDue > 1 ? "s" : ""}) ?`}>
                <input type="hidden" name="kind" value="cotisation" />
                <input type="hidden" name="team_id" value={teamId} />
                <button className="btn-ghost" disabled={!feeDue}>Cotisations dues ({feeDue})</button>
              </StateForm>
            )}
            {canDoc && (
              <StateForm action={remindDossiers} className="space-y-2" confirmMessage={`Relancer les familles ${where} dont le dossier est incomplet (${docDue} joueur${docDue > 1 ? "s" : ""}) ?`}>
                <input type="hidden" name="kind" value="dossier" />
                <input type="hidden" name="team_id" value={teamId} />
                <button className="btn-ghost" disabled={!docDue}>Dossiers incomplets ({docDue})</button>
              </StateForm>
            )}
          </section>
        )}

        {!all.length ? (
          <Empty>Aucun joueur dans les effectifs pour l&apos;instant.</Empty>
        ) : !rows.length ? (
          <Empty>Rien à afficher avec ces filtres.</Empty>
        ) : (
          <DossierTable key={`${equipe}-${filtre}`} rows={rows} canFee={canFee} canDoc={canDoc} />
        )}

        <div className="space-y-5 xl:grid xl:grid-cols-2 xl:items-start xl:gap-6 xl:space-y-0">
        {canFee && !!cheques?.length && (
          <section className="space-y-2">
            <h2 className="h2">Chèques à encaisser</h2>
            <ul className="card divide-y divide-line !py-1 text-sm">
              {cheques.map((c) => (
                <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                  <span className="min-w-0">
                    <Link href={`/admin/dossiers/${c.player_id}`} className="font-semibold hover:underline">{nameOf.get(c.player_id) ?? "Joueur"}</Link>
                    <span className="block text-xs text-muted">
                      {FEE_METHODS[c.method as FeeMethod]} reçu le {fmtDateOnly(c.paid_on)}
                      {c.cash_on ? ` · à encaisser le ${fmtDateOnly(c.cash_on)}` : " · à encaisser dès que possible"}
                    </span>
                  </span>
                  <span className="flex items-center gap-3">
                    <span className={`tabular-nums ${c.cash_on && c.cash_on <= today ? "font-bold text-amber-800" : ""}`}>{fmtEuros(Number(c.amount))}</span>
                    <form action={setPaymentCashed}>
                      <input type="hidden" name="id" value={c.id} />
                      <input type="hidden" name="cashed" value="1" />
                      <SubmitButton className="btn-ghost min-h-9 px-3 text-xs">Encaissé</SubmitButton>
                    </form>
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {canFee && (
          <section className="space-y-2">
            <h2 className="h2">Partenariats · {fmtEuros(sponsorTotal)}</h2>
            {!sponsors.length ? (
              <Empty>Aucun montant saisi dans les fiches partenaires.</Empty>
            ) : (
              <ul className="card divide-y divide-line !py-1 text-sm">
                {sponsors.map((p) => (
                  <li key={p.id} className="flex items-center justify-between gap-3 py-2.5">
                    <span className="min-w-0">
                      <span className="block truncate font-semibold">{p.name}</span>
                      {p.priv?.contract_end && <span className="text-xs text-muted">jusqu&apos;au {fmtDateOnly(p.priv.contract_end)}</span>}
                    </span>
                    <span className="tabular-nums">{fmtEuros(Number(p.priv?.amount ?? 0))}</span>
                  </li>
                ))}
              </ul>
            )}
            {v.profile.is_admin && <Link href="/admin/partenaires" className="text-link">Modifier les fiches partenaires</Link>}
          </section>
        )}
        </div>
      </div>
    </main>
  );
}
