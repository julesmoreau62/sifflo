import type { IconName } from "@/components/Icon";

export type AdminEntry = { href: string; title: string; desc: string; icon: IconName };
export type AdminGroup = { title: string; entries: AdminEntry[] };

/** Ce que le compte peut gérer : dirigeant (tout), éducateur (ses équipes), trésorier, secrétaire. */
export type Access = { admin: boolean; educator: boolean; treasurer: boolean; secretary: boolean };

/** Libellé de l'espace selon le rôle le plus large. */
export function accessLabel(a: Access) {
  if (a.admin) return "Dirigeant";
  const bureau = [a.treasurer && "Trésorier", a.secretary && "Secrétaire"].filter(Boolean).join(" · ");
  return [bureau, a.educator && "Éducateur"].filter(Boolean).join(" · ") || "Membre";
}

/**
 * Rubriques de l'espace « Gérer », selon le rôle : la page /admin et la barre latérale du bureau
 * lisent la même liste. Un lien affiché n'accorde aucun droit (require* et la RLS décident).
 */
export function adminMenu(a: Access): AdminGroup[] {
  const staff = a.admin || a.educator;
  const bureau = a.admin || a.treasurer || a.secretary;
  const groups: AdminGroup[] = [
    {
      title: "Sportif",
      entries: staff
        ? [
            {
              href: "/admin/tableau-de-bord",
              title: "Tableau de bord",
              desc: a.admin ? "Convocations, comptes, licences, bénévoles" : "Convocations et licences de mes équipes",
              icon: "chart",
            },
            { href: "/admin/matchs", title: "Matchs et résultats", desc: "Ajouter, reporter, saisir le score", icon: "calendar" },
            { href: "/admin/fff", title: "Mise à jour FFF", desc: "Calendrier, horaires, scores et classements", icon: "download" },
            { href: "/admin/equipes", title: "Équipes", desc: "Effectifs, créneaux, classements", icon: "teams" },
            { href: "/admin/planning", title: "Planning des terrains", desc: "Occupation par terrain, conflits de créneaux", icon: "stadium" },
          ]
        : [],
    },
    {
      title: "Vie du club",
      entries: [
        ...(a.admin
          ? ([
              { href: "/admin/actus", title: "Actualités", desc: "Publier la vie du club", icon: "news" },
              { href: "/admin/evenements", title: "Événements", desc: "Loto, stages, repas : inscriptions et paiement", icon: "ticket" },
              { href: "/admin/benevoles", title: "Bénévoles", desc: "Créneaux buvette, table de marque…", icon: "volunteer" },
              { href: "/admin/partenaires", title: "Partenaires", desc: "Fiches, contrats, sponsor de la semaine", icon: "club" },
            ] satisfies AdminEntry[])
          : []),
        ...(staff
          ? ([{ href: "/admin/visuels", title: "Visuels réseaux", desc: "Stories résultat et programme du week-end", icon: "image" }] satisfies AdminEntry[])
          : []),
      ],
    },
    {
      title: "Bureau",
      entries: [
        ...(bureau
          ? ([
              {
                href: "/admin/dossiers",
                title: a.admin || a.treasurer ? "Dossiers et cotisations" : "Dossiers de licence",
                desc: a.admin ? "Licences, santé, cotisations de tous les joueurs" : a.treasurer ? "Cotisations de tous les joueurs, partenariats" : "Licences et pièces de santé de tous les joueurs",
                icon: "check",
              },
            ] satisfies AdminEntry[])
          : []),
        ...(a.admin || a.treasurer
          ? ([{ href: "/admin/tresorerie", title: "Trésorerie", desc: "Recettes, dépenses et solde de la saison", icon: "wallet" }] satisfies AdminEntry[])
          : []),
        ...(a.admin || a.secretary
          ? ([{ href: "/admin/membres", title: "Membres et accès", desc: a.admin ? "Valider les comptes, rôles, rattacher les enfants" : "Valider les comptes", icon: "user" }] satisfies AdminEntry[])
          : []),
        ...(a.admin ? ([{ href: "/admin/chiffres", title: "Chiffres de la saison", desc: "Licenciés, comptes, cotisations, bénévoles", icon: "chart" }] satisfies AdminEntry[]) : []),
        ...(bureau ? ([{ href: "/admin/exports", title: "Exports", desc: "Fichiers pour l'AG, l'assurance, le district", icon: "download" }] satisfies AdminEntry[]) : []),
        // Ouverte à tout l'espace « Gérer » : rien n'y est lu ni enregistré dans la base
        { href: "/admin/outils", title: "Boîte à outils", desc: "Documents d'AG, frais km, checklist, affiche QR…", icon: "tools" },
      ],
    },
    {
      title: "Administration",
      entries: a.admin
        ? [
            { href: "/admin/club", title: "Réglages du club", desc: "Nom, couleurs, stade, passage de saison", icon: "settings" },
            { href: "/admin/journal", title: "Journal", desc: "Qui a validé, nommé, fermé, annoncé", icon: "history" },
            { href: "/admin/signalements", title: "Signalements", desc: "Messages des chats d'équipe signalés", icon: "alert" },
            { href: "/admin/terrain", title: "Terrain impraticable", desc: "Arrêté, gel, pluie : tout annuler pour une journée", icon: "alert" },
            { href: "/admin/annonce", title: "Annonce à tout le club", desc: "Notification à tous les membres", icon: "bell" },
          ]
        : [],
    },
  ];
  return groups.filter((g) => g.entries.length);
}
