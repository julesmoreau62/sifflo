import type { Viewer } from "@/lib/auth";
import { isSecretary, isTreasurer } from "@/lib/auth";

export type ExportFile = { slug: string; title: string; desc: string; allowed: (v: Viewer) => boolean };

/** Fichiers proposés, et qui peut les télécharger (la base filtre aussi ce que chacun lit). */
export const EXPORTS: ExportFile[] = [
  { slug: "membres", title: "Membres", desc: "Comptes, téléphone, statut, rôles, équipes encadrées", allowed: (v) => isSecretary(v) },
  { slug: "dossiers", title: "Dossiers de licence et cotisations", desc: "Tous les joueurs des effectifs, saison en cours (sans date de naissance)", allowed: (v) => isTreasurer(v) || isSecretary(v) },
  { slug: "versements", title: "Versements", desc: "Chaque paiement de cotisation : date, joueur, mode, encaissement (pour la comptabilité)", allowed: (v) => isTreasurer(v) },
  { slug: "tresorerie", title: "Trésorerie", desc: "Livre des recettes et dépenses de la saison, hors cotisations", allowed: (v) => isTreasurer(v) },
  { slug: "partenaires", title: "Partenaires", desc: "Coordonnées, interlocuteur, montant et dates de contrat", allowed: (v) => isTreasurer(v) },
  { slug: "benevoles", title: "Bénévoles", desc: "Créneaux de la saison et inscrits", allowed: (v) => v.profile.is_admin },
  { slug: "journal", title: "Journal", desc: "Actions sensibles, de la plus récente à la plus ancienne", allowed: (v) => v.profile.is_admin },
];
