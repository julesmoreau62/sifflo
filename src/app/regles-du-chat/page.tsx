import { Header } from "@/components/ui";
import { ContactEmail, LegalFooter, LegalSection } from "@/components/Legal";
import { getClub } from "@/lib/club";

export const metadata = { title: "Règles du chat" };

export default async function Page() {
  const club = await getClub();
  return (
    <main>
      <Header title="Règles du chat" subtitle="Chats d'équipe des seniors et vétérans" back="/club" />
      <div className="space-y-4 p-4">
        <LegalSection title="Qui participe">
          <p>
            Chaque équipe senior ou vétéran a son chat. Y participent l&apos;encadrement de l&apos;équipe et ses
            joueurs majeurs dont le compte est validé par le club. Un joueur mineur n&apos;y a jamais accès, même
            avec son propre compte. Un joueur qui quitte l&apos;effectif perd l&apos;accès au chat.
          </p>
          <p>
            Personne d&apos;autre ne lit le chat : ni les parents, ni les dirigeants qui ne sont pas dans
            l&apos;équipe, ni le prestataire de l&apos;application. Seule exception : un message signalé est lu par
            les dirigeants du club ({club.name}) pour décider de la suite.
          </p>
        </LegalSection>

        <LegalSection title="Ce qui est interdit">
          <ul className="list-disc space-y-1.5 pl-5">
            <li>Insultes, menaces, harcèlement, moqueries répétées envers un coéquipier, un adversaire ou un arbitre.</li>
            <li>Propos racistes, sexistes, homophobes ou discriminatoires de toute sorte.</li>
            <li>Contenus violents, pornographiques ou illégaux, et incitations à commettre une infraction.</li>
            <li>Publier les coordonnées, l&apos;adresse ou des informations privées d&apos;une autre personne sans son accord.</li>
            <li>Publicité, démarchage, messages en chaîne.</li>
          </ul>
          <p>Restez dans l&apos;esprit du club : le chat sert à organiser la vie de l&apos;équipe.</p>
        </LegalSection>

        <LegalSection title="Modération">
          <ul className="list-disc space-y-1.5 pl-5">
            <li>Vous pouvez supprimer vos propres messages à tout moment.</li>
            <li>L&apos;encadrement de l&apos;équipe peut masquer un message qui ne respecte pas ces règles.</li>
            <li>
              Chacun peut <strong>signaler</strong> un message (lien « Signaler » sous le message). Les dirigeants
              du club l&apos;examinent et le masquent s&apos;il ne respecte pas ces règles.
            </li>
            <li>
              Les masquages et les décisions sur les signalements sont inscrits au journal du club. En cas
              d&apos;abus répétés, le club peut retirer l&apos;accès à l&apos;application.
            </li>
          </ul>
        </LegalSection>

        <LegalSection title="Signaler un contenu illégal">
          <p>
            En plus du bouton « Signaler », vous pouvez signaler un contenu manifestement illicite en écrivant à{" "}
            <ContactEmail />. Indiquez l&apos;équipe, la date du message et la raison du signalement. Le contenu
            est retiré rapidement s&apos;il est manifestement illicite, et son auteur en est informé.
          </p>
          <p>
            En cas de danger ou de menace grave, contactez directement les autorités (17 ou 112). Les contenus
            illicites en ligne peuvent aussi être signalés sur{" "}
            <a href="https://www.internet-signalement.gouv.fr" className="underline" target="_blank" rel="noreferrer">
              internet-signalement.gouv.fr
            </a>
            .
          </p>
        </LegalSection>

        <LegalSection title="Conservation">
          <p>
            Les messages sont effacés automatiquement 12 mois après leur envoi. Un message supprimé ou masqué
            n&apos;est plus visible de personne, mais il est conservé jusqu&apos;à cette échéance pour pouvoir
            répondre à une demande de la justice.
          </p>
        </LegalSection>

        <LegalFooter />
      </div>
    </main>
  );
}
