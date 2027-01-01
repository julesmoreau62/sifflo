import { Header } from "@/components/ui";
import { ContactEmail, LegalFooter, LegalSection } from "@/components/Legal";
import { getClub } from "@/lib/club";

export const metadata = { title: "Confidentialité" };

export default async function Page() {
  const club = await getClub();
  const l = club.legal;
  return (
    <main>
      <Header
        title="Confidentialité"
        subtitle="Quelles données l'appli utilise, pourquoi, et comment garder la main dessus."
        back="/club"
      />
      <div className="space-y-4 p-4">
        <LegalSection title="Qui est responsable ?">
          <p>
            Le <strong>{club.name}</strong> est responsable des données traitées dans cette application. {l.developer}{" "}
            conçoit et maintient l&apos;appli pour le compte du club, et n&apos;utilise pas ces données pour son
            propre compte.
          </p>
          <p>Pour toute question ou demande : <ContactEmail />.</p>
        </LegalSection>

        <LegalSection title="Les données utilisées">
          <ul className="list-disc space-y-1.5 pl-5">
            <li>
              <strong>Votre compte</strong> : prénom, nom, e-mail, mot de passe (chiffré, illisible même pour le
              club), téléphone si vous le donnez, le message joint à votre demande d&apos;accès et vos préférences de
              notification.
            </li>
            <li>
              <strong>Les joueurs</strong>, saisis par le club : prénom, nom, date de naissance, équipes, numéro et
              poste, accord pour les photos (avec la date et l&apos;auteur de chaque décision), réponses aux convocations
              et aux entraînements, présences relevées par l&apos;éducateur.
            </li>
            <li>
              <strong>Votre activité</strong> : équipes suivies, réponses aux convocations, votes pour
              l&apos;homme du match, inscriptions comme bénévole, places proposées ou demandées en covoiturage
              (avec le téléphone seulement si vous choisissez de le donner, visible de l&apos;équipe uniquement).
            </li>
            <li>
              <strong>Chats d&apos;équipe</strong> (équipes seniors et vétérans) : vos messages, leur date, et les
              signalements que vous faites. Lisibles uniquement par l&apos;encadrement et les joueurs majeurs de
              l&apos;équipe ; un message signalé est aussi lu par les dirigeants du club pour décider de le masquer.
            </li>
            <li>
              <strong>Inscriptions aux événements</strong>, possibles sans compte : nom, e-mail, téléphone
              facultatif, nombre de participants et remarque.
            </li>
            <li>
              <strong>Notifications</strong> : l&apos;adresse technique fournie par votre navigateur quand vous les
              activez.
            </li>
          </ul>
        </LegalSection>

        <LegalSection title="Pourquoi">
          <ul className="list-disc space-y-1.5 pl-5">
            <li>
              Organiser la vie sportive (effectifs, convocations, entraînements, messages d&apos;équipe) : intérêt
              légitime du club et suivi de l&apos;adhésion de ses licenciés.
            </li>
            <li>Gérer votre compte, vos notifications et vos inscriptions : votre consentement, donné à l&apos;inscription et retirable à tout moment.</li>
            <li>Organiser les événements et les créneaux de bénévoles auxquels vous vous inscrivez.</li>
          </ul>
          <p>
            Aucune publicité, aucune revente, aucun outil de mesure d&apos;audience. Les données ne servent
            qu&apos;au club.
          </p>
        </LegalSection>

        <LegalSection title="Les mineurs">
          <ul className="list-disc space-y-1.5 pl-5">
            <li>
              En dehors de l&apos;encadrement, un joueur mineur n&apos;apparaît que sous la forme « Prénom N. ».
            </li>
            <li>Sa date de naissance n&apos;est visible que des éducateurs, des dirigeants et de ses parents.</li>
            <li>Effectifs, convocations et messages d&apos;une équipe ne sont visibles que de cette équipe.</li>
            <li>Un mineur de moins de 15 ans ne peut avoir son propre compte qu&apos;avec l&apos;accord d&apos;un parent.</li>
            <li>
              Aucune photo d&apos;un joueur n&apos;est publiée sans l&apos;accord de ses parents, donné et retirable à
              tout moment depuis la page « Droit à l&apos;image » du profil. Un mineur ne peut pas le donner lui-même.
            </li>
            <li>Le suivi de présence aux entraînements n&apos;est visible que de l&apos;encadrement.</li>
            <li>Les chats d&apos;équipe sont réservés aux adultes : un joueur mineur n&apos;y a jamais accès, même avec son propre compte.</li>
          </ul>
        </LegalSection>

        <LegalSection title="Qui voit quoi">
          <p>
            Les comptes sont validés par un dirigeant. Chacun ne voit que ce qui le concerne : les éducateurs leurs
            équipes, les parents les équipes de leurs enfants, les supporters les informations publiques. Ces règles
            sont appliquées par la base de données elle-même, pas seulement par l&apos;affichage.
          </p>
        </LegalSection>

        <LegalSection title="Où sont les données">
          <ul className="list-disc space-y-1.5 pl-5">
            <li>
              <strong>Supabase</strong> (base de données, comptes, fichiers) : serveurs dans l&apos;{l.databaseRegion}.
            </li>
            <li>
              <strong>Cloudflare</strong> (hébergement et sécurité de l&apos;application) : les pages transitent par
              son réseau.
            </li>
            <li>
              <strong>Services de notification</strong> d&apos;Apple, Google ou Mozilla selon votre appareil : ils
              acheminent les notifications, dont le contenu est chiffré.
            </li>
            <li>
              <strong>HelloAsso</strong>, si vous payez un événement : le paiement se fait sur leur site, selon leur
              propre politique.
            </li>
          </ul>
          <p>
            Supabase et Cloudflare sont des sociétés américaines. Elles encadrent tout transfert hors de
            l&apos;Union européenne par les clauses contractuelles types de la Commission européenne et le Data
            Privacy Framework.
          </p>
        </LegalSection>

        <LegalSection title="Combien de temps">
          <ul className="list-disc space-y-1.5 pl-5">
            <li>
              <strong>Compte</strong> : jusqu&apos;à sa suppression. Depuis « Mon profil », la suppression efface
              immédiatement votre compte, vos rattachements, votes, inscriptions de bénévole et abonnements aux
              notifications.
            </li>
            <li>
              <strong>Fiches joueurs</strong> : le temps de la licence au club, puis jusqu&apos;à la fin de la
              saison suivante.
            </li>
            <li><strong>Inscriptions aux événements</strong> : jusqu&apos;à 6 mois après l&apos;événement.</li>
            <li>
              <strong>Messages des chats d&apos;équipe</strong> : 12 mois après leur envoi, puis effacés
              automatiquement. Un message supprimé par son auteur ou masqué par la modération n&apos;est plus visible
              de personne, mais reste conservé jusqu&apos;à cette échéance pour pouvoir répondre à une demande de la
              justice. Si vous supprimez votre compte, vos messages restent signés « Ancien membre » jusqu&apos;à leur
              effacement.
            </li>
          </ul>
        </LegalSection>

        <LegalSection title="Cookies">
          <p>
            L&apos;appli n&apos;utilise que ce qui est nécessaire à son fonctionnement : un cookie de session pour
            rester connecté et une mémoire locale pour ne plus afficher l&apos;aide à l&apos;installation. Rien de
            publicitaire ni de mesure d&apos;audience, d&apos;où l&apos;absence de bandeau de consentement.
          </p>
        </LegalSection>

        <LegalSection title="Vos droits">
          <p>
            Vous pouvez accéder à vos données, les corriger, les faire effacer, en limiter l&apos;usage, vous y
            opposer ou les récupérer. Vos informations se modifient dans « Mon profil » ; pour le reste, ou pour les
            données de votre enfant, écrivez à <ContactEmail />. Réponse sous un mois.
          </p>
          <p>
            En cas de désaccord, vous pouvez saisir la CNIL :{" "}
            <a href="https://www.cnil.fr/fr/plaintes" className="underline" target="_blank" rel="noreferrer">
              cnil.fr/fr/plaintes
            </a>
            .
          </p>
        </LegalSection>

        <LegalFooter />
      </div>
    </main>
  );
}
