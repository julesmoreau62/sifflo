import { getClub } from "@/lib/club";

/** Icône du club : le service worker, fichier statique qui ne connaît pas sa fiche, la demande ici. */
export async function GET() {
  const club = await getClub();
  // Adresse relative (/icons/…) ou complète : les deux sont valables dans une redirection, et la relative
  // garde l'adresse de l'appli (request.url ne l'a pas toujours derrière un proxy)
  const location = club.icon;
  // Chaque notification redemande l'icône : le téléphone garde la redirection une journée
  return new Response(null, { status: 302, headers: { location, "cache-control": "private, max-age=86400" } });
}
