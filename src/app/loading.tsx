import { PageSkeleton } from "@/components/PageSkeleton";

// Affiché instantanément au changement d'onglet (préchargé par <Link>) pendant que le serveur
// prépare la page : sans ce fichier, les routes dynamiques ne sont pas préchargées et le clic
// semble ne rien faire tant que la réponse complète n'est pas arrivée.
export default function Loading() {
  return <PageSkeleton />;
}
