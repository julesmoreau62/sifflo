import { requireBureau } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getClub } from "@/lib/club";
import Link from "next/link";
import { Header, Empty } from "@/components/ui";
import { FeeRatesForm } from "./FeeRatesForm";
import { FeePaymentUrlForm } from "./FeePaymentUrlForm";

export const metadata = { title: "Tarifs des cotisations" };

export default async function Page() {
  const club = await getClub();
  await requireBureau("tresorier");
  const supabase = await createClient();
  const [{ data: teams }, { data: c }] = await Promise.all([
    supabase.from("teams").select("id, name, short_name, category, fee_amount").order("sort_order"),
    supabase.from("clubs").select("sibling_discount").eq("id", club.id).maybeSingle(),
  ]);
  return (
    <main className="admin-wide">
      <Header title="Tarifs" subtitle={`Cotisations de la saison ${club.season}`} back="/admin/dossiers" />
      <div className="space-y-4 p-4 sm:px-7">
        <p className="text-xs text-muted">
          Un joueur dans plusieurs équipes paie le tarif le plus élevé. La réduction fratrie s&apos;applique à partir du 2e enfant d&apos;un même parent
          (l&apos;enfant au tarif le plus élevé paie plein tarif). Un montant convenu, saisi dans les dossiers, remplace ce calcul pour un joueur.
          Les tarifs sont visibles des familles avec la fiche de l&apos;équipe.
        </p>
        {!teams?.length ? (
          <Empty>Aucune équipe pour l&apos;instant.</Empty>
        ) : (
          <FeeRatesForm teams={teams} siblingDiscount={c?.sibling_discount ?? 0} />
        )}
        <FeePaymentUrlForm url={club.feePaymentUrl} />
        <p className="text-sm">
          <Link href="/admin/dossiers/helloasso" className="text-link">Import automatique des paiements HelloAsso →</Link>
        </p>
      </div>
    </main>
  );
}
