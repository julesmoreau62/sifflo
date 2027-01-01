import { requireGestion } from "@/lib/auth";
import { getClub } from "@/lib/club";
import { Crest, Header } from "@/components/ui";
import { BureauTools } from "@/components/bureau-tools/BureauTools";

export const metadata = { title: "Boîte à outils" };

/**
 * Boîte à outils du bureau : calendrier administratif, documents d'AG, frais kilométriques, checklist,
 * affiche QR, messages, simulateurs, aide-mémoire. Ouvrir la page coûte ce que coûte n'importe quelle page
 * (le compte et la fiche du club, déjà en cache) ; ensuite tout tourne dans le navigateur, sans aucune requête.
 */
export default async function Page() {
  const club = await getClub();
  await requireGestion();

  return (
    <main className="admin-wide">
      <Header title="Boîte à outils" subtitle="Documents, calculs et aide-mémoire du bureau, sans rien enregistrer dans l'appli" back="/admin" />
      <div className="p-4 sm:px-7">
        <BureauTools
          club={{
            name: club.name,
            shortName: club.shortName,
            season: club.season,
            stadium: club.stadium.name ?? "",
            stadiumAddress: club.stadium.address ?? "",
            legalForm: club.legal.legalForm,
            address: club.legal.address,
            rna: club.legal.rna,
            feePaymentUrl: club.feePaymentUrl,
          }}
          crest={<Crest size={56} />}
        />
      </div>
    </main>
  );
}
