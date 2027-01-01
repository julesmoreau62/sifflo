import Link from "next/link";
import { requireBureau } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getClub } from "@/lib/club";
import { Header, Empty } from "@/components/ui";
import { Icon } from "@/components/Icon";
import { ConfirmButton } from "@/components/ConfirmButton";
import { fmtEuros } from "@/lib/bureau";
import { LEDGER_CATEGORIES, LEDGER_METHODS, ledgerTotals, type LedgerEntry } from "@/lib/ledger";
import { deleteLedgerEntry } from "@/actions/ledger";
import { fmtDateOnly, parisToday } from "@/lib/dates";
import { LedgerForm } from "./LedgerForm";

export const metadata = { title: "Trésorerie" };

const FILTERS = [
  { k: "", l: "Tout" },
  { k: "recette", l: "Recettes" },
  { k: "depense", l: "Dépenses" },
];

export default async function Page({ searchParams }: { searchParams: Promise<{ sens?: string }> }) {
  const club = await getClub();
  await requireBureau("tresorier");
  const { sens = "" } = await searchParams;
  const supabase = await createClient();
  const [{ data }, { data: payments }] = await Promise.all([
    supabase
      .from("ledger_entries")
      .select("id, entry_date, direction, category, label, amount, method, note")
      .eq("season", club.season)
      .order("entry_date", { ascending: false })
      .order("created_at", { ascending: false }),
    supabase.from("fee_payments").select("amount, cashed").eq("season", club.season),
  ]);
  const entries = (data ?? []) as LedgerEntry[];
  const totals = ledgerTotals(entries);
  // Cotisations : lues dans les versements des dossiers, jamais ressaisies dans le livre
  const fees = { cashed: 0, waiting: 0 };
  for (const p of payments ?? []) fees[p.cashed ? "cashed" : "waiting"] += Math.round(Number(p.amount) * 100);
  const feesCashed = fees.cashed / 100;
  const balance = Math.round((totals.balance + feesCashed) * 100) / 100;
  const shown = sens === "recette" || sens === "depense" ? entries.filter((e) => e.direction === sens) : entries;

  const tiles = [
    { label: "Recettes du livre", value: fmtEuros(totals.income) },
    { label: "Cotisations encaissées", value: fmtEuros(feesCashed) },
    { label: "Dépenses", value: fmtEuros(totals.expense) },
    { label: "Solde de la saison", value: fmtEuros(balance), alert: balance < 0 },
  ];

  return (
    <main className="admin-wide">
      <Header
        title="Trésorerie"
        subtitle={`Recettes et dépenses · saison ${club.season}`}
        back="/admin"
        actions={
          <a href="/admin/exports/tresorerie" download className="btn-ghost">
            <Icon name="download" className="h-4 w-4" /> Exporter (CSV)
          </a>
        }
      />
      <div className="space-y-5 p-4 sm:px-7">
        <p className="text-xs text-muted">
          Réservé au trésorier et aux dirigeants. Les cotisations viennent des versements saisis dans{" "}
          <Link href="/admin/dossiers" className="font-semibold text-ink underline underline-offset-4">Dossiers et cotisations</Link> : ne les
          ressaisis pas ici. Solde = recettes du livre + cotisations encaissées − dépenses.
          {fees.waiting > 0 && ` ${fmtEuros(fees.waiting / 100)} de chèques restent à encaisser.`}
        </p>

        <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
          {tiles.map((t) => (
            <div key={t.label} className="kpi">
              <div className={`kpi-value ${t.alert ? "text-red-600" : ""}`}>{t.value}</div>
              <div className="kpi-label">{t.label}</div>
            </div>
          ))}
        </div>

        {/* Grand écran : le livre à gauche, la saisie reste visible à droite */}
        <div className="space-y-5 xl:grid xl:grid-cols-[minmax(0,1fr)_24rem] xl:items-start xl:gap-8 xl:space-y-0">
          <div className="space-y-5">
            <section className="space-y-3">
              <nav aria-label="Filtres" className="filter-bar">
                {FILTERS.map((f) => (
                  <a key={f.k} href={f.k ? `?sens=${f.k}` : "?"} aria-current={sens === f.k ? "page" : undefined} className={`chip px-3 py-1.5 text-sm ${sens === f.k ? "pill-on" : "border border-line bg-card text-muted"}`}>
                    {f.l}
                  </a>
                ))}
              </nav>
              {!shown.length ? (
                <Empty>{entries.length ? "Aucune écriture avec ce filtre." : "Le livre est vide. Saisis la première recette ou dépense de la saison : buvette, arbitrage, engagements, équipement…"}</Empty>
              ) : (
                <div className="card overflow-x-auto !p-0">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Date</th>
                        <th>Libellé</th>
                        <th>Catégorie</th>
                        <th>Mode</th>
                        <th className="text-right">Montant</th>
                        <th><span className="sr-only">Supprimer</span></th>
                      </tr>
                    </thead>
                    <tbody>
                      {shown.map((e) => (
                        <tr key={e.id}>
                          <td className="whitespace-nowrap text-muted tabular-nums">{fmtDateOnly(e.entry_date)}</td>
                          <td>
                            <span className="font-semibold">{e.label}</span>
                            {e.note && <span className="block text-xs text-muted">{e.note}</span>}
                          </td>
                          <td><span className="chip bg-surface text-muted">{LEDGER_CATEGORIES[e.category]}</span></td>
                          <td className="whitespace-nowrap text-muted">{e.method ? LEDGER_METHODS[e.method] : "—"}</td>
                          <td className={`text-right font-semibold whitespace-nowrap tabular-nums ${e.direction === "recette" ? "text-emerald-700" : "text-red-600"}`}>
                            {e.direction === "recette" ? "+" : "−"} {fmtEuros(Number(e.amount))}
                          </td>
                          <td className="text-right">
                            <form action={deleteLedgerEntry}>
                              <input type="hidden" name="id" value={e.id} />
                              <ConfirmButton message={`Supprimer « ${e.label} » (${fmtEuros(Number(e.amount))}) ? La suppression est inscrite au journal.`} className="text-xs text-red-600 underline underline-offset-4">
                                Supprimer
                              </ConfirmButton>
                            </form>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            {totals.categories.length > 0 && (
              <section className="space-y-2">
                <h2 className="h2">Par catégorie</h2>
                <div className="card overflow-x-auto !p-0">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Catégorie</th>
                        <th className="text-right">Recettes</th>
                        <th className="text-right">Dépenses</th>
                        <th className="text-right">Résultat</th>
                      </tr>
                    </thead>
                    <tbody className="tabular-nums">
                      {totals.categories.map((c) => (
                        <tr key={c.category}>
                          <td className="font-semibold">{LEDGER_CATEGORIES[c.category]}</td>
                          <td className="text-right">{c.income ? fmtEuros(c.income) : "—"}</td>
                          <td className="text-right">{c.expense ? fmtEuros(c.expense) : "—"}</td>
                          <td className={`text-right font-semibold ${c.balance < 0 ? "text-red-600" : ""}`}>{fmtEuros(c.balance)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            )}
          </div>

          <section className="space-y-2 xl:sticky xl:top-28">
            <h2 className="h2">Nouvelle écriture</h2>
            <LedgerForm today={parisToday()} />
          </section>
        </div>
      </div>
    </main>
  );
}
