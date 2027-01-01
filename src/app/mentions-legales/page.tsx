import Link from "next/link";
import { Header } from "@/components/ui";
import { ContactEmail, Fill, LegalFooter, LegalSection } from "@/components/Legal";
import { getClub } from "@/lib/club";

export const metadata = { title: "Mentions légales" };

export default async function Page() {
  const club = await getClub();
  const l = club.legal;
  return (
    <main>
      <Header title="Mentions légales" back="/club" />
      <div className="space-y-4 p-4">
        <LegalSection title="Éditeur">
          <p>
            Cette application est éditée par le <strong>{club.name}</strong>, {l.legalForm.toLowerCase()}.
          </p>
          <ul className="space-y-1">
            <li>Siège social : <Fill value={l.address} label="adresse du siège" /></li>
            <li>Numéro RNA : <Fill value={l.rna} label="numéro RNA" /></li>
            {l.siret && <li>SIRET : {l.siret}</li>}
            <li>Numéro d&apos;affiliation FFF : {club.fff.clubNumber}</li>
            <li>Contact : <ContactEmail /></li>
          </ul>
          <p>Directeur de la publication : <Fill value={l.publisher} label="président du club" />.</p>
        </LegalSection>

        <LegalSection title="Conception et maintenance">
          <p>
            {l.developerUrl ? (
              <a href={l.developerUrl} className="underline" target="_blank" rel="noreferrer">{l.developer}</a>
            ) : (
              l.developer
            )}
            , pour le compte du club.
          </p>
        </LegalSection>

        <LegalSection title="Hébergement">
          <p>
            <strong>Application</strong> : Cloudflare, Inc., 101 Townsend Street, San Francisco, CA 94107,
            États-Unis — cloudflare.com.
          </p>
          <p>
            <strong>Base de données, comptes et fichiers</strong> : Supabase, Inc. — supabase.com. Les données sont
            stockées dans l&apos;{l.databaseRegion}.
          </p>
        </LegalSection>

        <LegalSection title="Contenus et propriété">
          <p>
            Le nom, l&apos;écusson, les textes et les photos publiés appartiennent au {club.name} ou à leurs auteurs.
            Les logos des partenaires appartiennent à leurs propriétaires respectifs. Toute reproduction sans
            autorisation est interdite.
          </p>
          <p>
            Calendriers, résultats et classements sont repris des sites de la Fédération française de football et du
            district, à titre d&apos;information : en cas de différence, les données officielles font foi.
          </p>
        </LegalSection>

        <LegalSection title="Données personnelles">
          <p>
            Ce que l&apos;application collecte, pourquoi et comment exercer vos droits :{" "}
            <Link href="/confidentialite" className="font-semibold underline">politique de confidentialité</Link>.
          </p>
        </LegalSection>

        <LegalFooter />
      </div>
    </main>
  );
}
