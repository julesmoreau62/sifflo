import { PageSkeleton } from "@/components/PageSkeleton";

// Passage de la liste à une fiche : la page d'accueil de la rubrique reste en place,
// donc l'écran de chargement racine (src/app/loading.tsx) ne s'affiche pas ici.
export default function Loading() {
  return <PageSkeleton />;
}
