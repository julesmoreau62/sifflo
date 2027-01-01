/**
 * Adresse de l'appli, pour les liens envoyés hors de l'appli (e-mails, HelloAsso).
 * Vient toujours de NEXT_PUBLIC_SITE_URL, jamais d'un en-tête de la requête.
 */
export function siteUrl() {
  return (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, "");
}
