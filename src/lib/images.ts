/**
 * Images du stockage public de Supabase servies par /img/… (src/app/img/[...path]/route.ts) : Cloudflare
 * les garde en cache, chaque image ne sort de Supabase qu'une fois par centre de données au lieu d'une
 * fois par visite (le trafic sortant est la limite de l'offre gratuite de Supabase).
 * Uniquement pour l'affichage (<img>) : les images Satori (src/lib/story.tsx, /visuels) gardent
 * l'adresse complète, elles sont lues côté serveur.
 */

export const IMAGE_BUCKETS = ["news", "partners", "players"] as const;

const PREFIX = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/`;

/** Adresse /img/… d'une image du stockage public ; toute autre adresse est rendue telle quelle. */
export function cachedImage<T extends string | null | undefined>(url: T): T {
  if (!url || !url.startsWith(PREFIX)) return url;
  const rest = url.slice(PREFIX.length);
  return (IMAGE_BUCKETS as readonly string[]).includes(rest.split("/")[0]) ? (`/img/${rest}` as T) : url;
}
