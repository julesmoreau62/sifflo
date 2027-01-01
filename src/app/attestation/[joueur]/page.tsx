import { notFound } from "next/navigation";
import { requireActive } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getClub } from "@/lib/club";
import { Crest } from "@/components/ui";
import { fmtEuros, FEE_METHODS, type FeeMethod } from "@/lib/bureau";
import { fmtDateOnly, parisToday } from "@/lib/dates";
import { PrintButton } from "./PrintButton";

export const metadata = { title: "Attestation de paiement" };

type Cert = {
  first_name: string;
  last_name: string;
  teams: string | null;
  expected: number | string | null;
  total: number | string;
  treasurer: string | null;
  payments: { amount: number; method: FeeMethod; paid_on: string }[];
};

/** Attestation de paiement de la cotisation, pour le comité d'entreprise ou la mutuelle. Famille du joueur et trésorier. */
export default async function Page({ params }: { params: Promise<{ joueur: string }> }) {
  const club = await getClub();
  await requireActive();
  const { joueur } = await params;
  const supabase = await createClient();
  const { data } = await supabase.rpc("fee_certificate", { p_player: joueur, p_season: club.season });
  const c = ((data ?? []) as Cert[])[0];
  if (!c || Number(c.total) <= 0) notFound();
  const total = Number(c.total);
  const expected = c.expected == null ? null : Number(c.expected);
  const legal = club.legal;

  return (
    <main className="attestation mx-auto max-w-2xl space-y-6 p-6 sm:p-10">
      <div className="no-print flex justify-end">
        <PrintButton />
      </div>
      <header className="flex items-start gap-4">
        <Crest size={64} />
        <div className="text-sm leading-relaxed">
          <p className="font-sport text-2xl font-bold uppercase">{club.name}</p>
          <p className="text-muted">{legal.legalForm}</p>
          {legal.address && <p className="text-muted">{legal.address}</p>}
          {(legal.rna || legal.siret) && (
            <p className="text-muted">{[legal.rna && `RNA ${legal.rna}`, legal.siret && `SIRET ${legal.siret}`].filter(Boolean).join(" · ")}</p>
          )}
        </div>
      </header>

      <h1 className="font-sport text-3xl font-bold uppercase">Attestation de paiement</h1>

      <p className="leading-relaxed">
        Le {club.name} atteste avoir reçu la somme de <b>{fmtEuros(total)}</b> au titre de la cotisation de la saison{" "}
        <b>{club.season}</b> de <b>{c.first_name} {c.last_name}</b>
        {c.teams ? <>, licencié(e) au club ({c.teams})</> : null}.
        {expected != null && total >= expected && " La cotisation est entièrement réglée."}
      </p>

      <table className="w-full text-sm">
        <thead className="border-b border-line text-left text-xs text-muted">
          <tr>
            <th className="py-2 font-semibold">Date</th>
            <th className="py-2 font-semibold">Mode de paiement</th>
            <th className="py-2 text-right font-semibold">Montant</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {c.payments.map((p, i) => (
            <tr key={i}>
              <td className="py-2">{fmtDateOnly(p.paid_on)}</td>
              <td className="py-2">{FEE_METHODS[p.method] ?? p.method}</td>
              <td className="py-2 text-right tabular-nums">{fmtEuros(Number(p.amount))}</td>
            </tr>
          ))}
          <tr className="font-bold">
            <td className="py-2" colSpan={2}>Total</td>
            <td className="py-2 text-right tabular-nums">{fmtEuros(total)}</td>
          </tr>
        </tbody>
      </table>

      <p className="text-sm leading-relaxed">
        Fait pour servir et valoir ce que de droit, le {fmtDateOnly(parisToday())}.
        <br />
        Pour le club{c.treasurer ? <>, le trésorier : <b>{c.treasurer}</b></> : null}.
      </p>
      <p className="text-xs text-muted">Document établi depuis l&apos;application du club, d&apos;après les versements enregistrés par le trésorier.</p>
    </main>
  );
}
