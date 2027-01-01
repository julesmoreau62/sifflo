/** Aide-mémoire du bureau : texte fixe, aucune donnée. Repères généraux, les statuts et les textes officiels font foi. */

const SECTIONS: { title: string; items: string[] }[] = [
  {
    title: "Qui fait quoi",
    items: [
      "Président : représente le club (mairie, district, banque, assurance), signe les contrats, convoque et préside les réunions.",
      "Trésorier : tient les comptes, encaisse les cotisations, paie les dépenses, présente le rapport financier à l'AG.",
      "Secrétaire : tient les membres et les licences, rédige convocations et procès-verbaux, déclare les changements de dirigeants.",
      "Dans l'appli : trésorier et secrétaire se nomment dans Gérer › Membres et accès ; chacun ne voit que ce dont il a besoin.",
    ],
  },
  {
    title: "Accident pendant une activité",
    items: [
      "Mettre la personne en sécurité, appeler le 15 (ou le 112) si besoin, prévenir la famille pour un mineur.",
      "Noter tout de suite : date, heure, lieu, circonstances, témoins.",
      "Déclarer l'accident à l'assurance de la licence dans le délai indiqué au contrat (souvent quelques jours seulement).",
      "Garder une copie de la déclaration et des certificats médicaux.",
    ],
  },
  {
    title: "Changement de bureau",
    items: [
      "Tout changement de président, trésorier ou secrétaire se déclare au greffe des associations dans les 3 mois (en ligne sur service-public.fr).",
      "Joindre le procès-verbal de l'AG ou de la réunion qui a élu le nouveau bureau.",
      "Mettre à jour la banque (signatures), l'assurance, la mairie, le district et les accès dans l'appli.",
    ],
  },
  {
    title: "Buvette",
    items: [
      "Une buvette temporaire se demande au maire, à l'avance (délai fixé par la commune).",
      "Les associations sportives ont droit à un nombre limité d'autorisations par an : renseignez-vous en mairie.",
      "Afficher les prix et l'interdiction de vente d'alcool aux mineurs ; noter la recette dans la trésorerie.",
    ],
  },
  {
    title: "Loto et tombola",
    items: [
      "Le loto traditionnel est permis s'il reste de petite taille : cercle restreint, lots modestes, mises faibles, but social ou sportif.",
      "Une tombola demande une autorisation préalable (en mairie ou en préfecture selon les cas) : vérifiez avant de vendre les billets.",
      "La musique diffusée en public se déclare à la SACEM.",
    ],
  },
  {
    title: "Données personnelles et droit à l'image",
    items: [
      "Ne collecter que ce qui sert au club ; ne pas faire circuler de listes de familles par e-mail ou messagerie.",
      "Les exports de l'appli contiennent des données personnelles : les supprimer une fois utilisés.",
      "Avant de publier une photo, vérifier le droit à l'image (liste affichée en haut de Actualités et Visuels).",
      "Une famille peut demander à voir, corriger ou supprimer ses données : la suppression du compte se fait depuis Profil.",
    ],
  },
  {
    title: "Encadrement des mineurs",
    items: [
      "Chaque éducateur bénévole doit avoir une licence à jour, qui déclenche le contrôle d'honorabilité de la fédération.",
      "Ne jamais laisser un adulte seul avec un enfant dans un vestiaire ou une voiture sans accord des parents.",
      "Les messages aux enfants passent par les parents (dans l'appli, un mineur ne reçoit pas les échanges avec l'encadrement).",
    ],
  },
  {
    title: "Argent du club",
    items: [
      "Deux signatures pour les grosses dépenses, si les statuts le prévoient : c'est une protection pour le trésorier.",
      "Garder une pièce pour chaque recette et chaque dépense (facture, ticket, relevé de caisse).",
      "Un reçu fiscal de don ne peut être délivré que si le club remplit les conditions de l'intérêt général : en cas de doute, demander un rescrit à l'administration fiscale.",
    ],
  },
];

export function Memo() {
  return (
    <div className="space-y-3">
      <p className="text-sm text-muted">Des repères pour le bureau. Les statuts du club, le district et les textes officiels font foi.</p>
      {SECTIONS.map((s) => (
        <details key={s.title} className="card group">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 font-semibold">
            {s.title}
            <span aria-hidden="true" className="text-muted transition group-open:rotate-90">›</span>
          </summary>
          <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm leading-relaxed">
            {s.items.map((i) => (
              <li key={i}>{i}</li>
            ))}
          </ul>
        </details>
      ))}
    </div>
  );
}
