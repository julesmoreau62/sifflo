import Link from "next/link";
import { notFound } from "next/navigation";
import { requireBureau } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getClub } from "@/lib/club";
import { Header, Empty } from "@/components/ui";
import { ConfirmButton } from "@/components/ConfirmButton";
import { deletePayment, setPaymentCashed } from "@/actions/bureau";
import { feeBalance, fmtEuros, FEE_METHODS, type DossierRow, type FeeMethod } from "@/lib/bureau";
import { fmtDateOnly } from "@/lib/dates";
import { PaymentForm } from "./PaymentForm";
import { SubmitButton } from "@/components/SubmitButton";

export const metadata = { title: "Versements" };

export default async function Page({ params }: { params: Promise<{ joueur: string }> }) {
  const club = await getClub();
  await requireBureau("tresorier");
  const { joueur } = await params;
  const supabase = await createClient();
  const [{ data: overview }, { data: payments }] = await Promise.all([
    supabase.rpc("licence_overview", { p_season: club.season }),
    supabase.from("fee_payments").select("id, amount, method, paid_on, cash_on, cashed, note").eq("player_id", joueur).eq("season", club.season).order("paid_on"),
  ]);
  const row = ((overview ?? []) as DossierRow[]).find((r) => r.player_id === joueur);
  if (!row) notFound();
  const { paid, expected, left } = feeBalance(row);

  return (
    <main className="admin-wide">
      <Header title={`${row.first_name} ${row.last_name}`} subtitle={`${row.teams ?? ""} · cotisation ${club.season}`} back="/admin/dossiers?filtre=tous" />
      <div className="space-y-5 p-4 sm:px-7 xl:grid xl:grid-cols-[minmax(0,1fr)_24rem] xl:items-start xl:gap-8 xl:space-y-0">
        <div className="space-y-5">
          <div className="grid grid-cols-3 gap-2">
            {[
              ["Attendu", expected == null ? "Sans tarif" : fmtEuros(expected)],
              ["Payé", fmtEuros(paid)],
              ["Reste dû", left == null ? "—" : fmtEuros(left)],
            ].map(([label, value]) => (
              <div key={label} className="card py-3">
                <div className="text-xl font-bold tabular-nums">{value}</div>
                <div className="text-xs text-muted">{label}</div>
              </div>
            ))}
          </div>
          {row.fee_due != null && <p className="text-xs text-muted">Montant convenu pour ce joueur (à la place du tarif de l&apos;équipe).</p>}

          <section className="space-y-2">
            <h2 className="h2">Versements</h2>
            {!payments?.length ? (
              <Empty>Aucun versement enregistré.</Empty>
            ) : (
              <ul className="card divide-y divide-line !py-1 text-sm">
                {payments.map((p) => (
                  <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                    <span className="min-w-0">
                      <span className="block font-semibold">{fmtEuros(Number(p.amount))} · {FEE_METHODS[p.method as FeeMethod]}</span>
                      <span className="text-xs text-muted">
                        reçu le {fmtDateOnly(p.paid_on)}
                        {p.method === "cheque" && (p.cashed ? " · encaissé" : p.cash_on ? ` · à encaisser le ${fmtDateOnly(p.cash_on)}` : " · à encaisser")}
                        {p.note && ` · ${p.note}`}
                      </span>
                    </span>
                    <span className="flex items-center gap-2">
                      {p.method === "cheque" && (
                        <form action={setPaymentCashed}>
                          <input type="hidden" name="id" value={p.id} />
                          <input type="hidden" name="cashed" value={p.cashed ? "0" : "1"} />
                          <SubmitButton className="btn-ghost min-h-9 px-3 text-xs">{p.cashed ? "Pas encaissé" : "Encaissé"}</SubmitButton>
                        </form>
                      )}
                      <form action={deletePayment}>
                        <input type="hidden" name="id" value={p.id} />
                        <ConfirmButton message="Supprimer ce versement ?" className="btn-ghost min-h-9 px-3 text-xs text-red-600">Supprimer</ConfirmButton>
                      </form>
                    </span>
                  </li>
                ))}
              </ul>
            )}
            {paid > 0 && (
              <Link href={`/attestation/${joueur}`} className="btn-ghost w-full">Attestation de paiement</Link>
            )}
          </section>
        </div>
        <section className="space-y-2 xl:sticky xl:top-28">
          <h2 className="h2">Nouveau versement</h2>
          <PaymentForm playerId={joueur} suggested={left ?? undefined} />
        </section>
      </div>
    </main>
  );
}
