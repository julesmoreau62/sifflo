import "server-only";
import { headers } from "next/headers";
import { createClient as createJsClient } from "@supabase/supabase-js";
import { getClub } from "@/lib/club";
import { edgeCached, edgeForget } from "@/lib/edge-cache";
import { parisToday } from "@/lib/dates";
import type { Partner } from "@/components/PartnerCard";

/**
 * Parties de l'accueil identiques pour tous les visiteurs du club : partenaire de la semaine (partenaires
 * lisibles par tous) et fermetures de terrains (field_closures_from, qui ne dépend que du club et du jour).
 * Lues sans session au plus une fois toutes les 30 s par club, puis partagées par le cache de Cloudflare
 * (src/lib/edge-cache.ts) : deux requêtes de moins vers la base à chaque affichage de l'accueil.
 * Après une modification, `forgetPublicHome` les oublie tout de suite (les autres centres sous 30 s).
 */
const SHARED_SECONDS = 30;

export type PublicHome = { sponsor: Partner | null; closures: { day: string; reason: string }[] };

const cachePath = (clubId: string) => `accueil/${clubId}`;

export async function publicHomeData(today: string): Promise<PublicHome> {
  const [club, host] = await Promise.all([getClub(), headers().then((h) => h.get("host"))]);
  try {
    return await readShared(host, club.id, today);
  } catch {
    // Base injoignable : accueil sans bandeau ni partenaire, comme avant quand une lecture échouait
    return { sponsor: null, closures: [] };
  }
}

function readShared(host: string | null, clubId: string, today: string) {
  return edgeCached(host, `${cachePath(clubId)}/${today}`, SHARED_SECONDS, async () => {
    const anon = createJsClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { "x-club-id": clubId } },
    });
    const [sponsor, closures] = await Promise.all([
      anon.from("partners").select("*").eq("sponsor_of_week", true).order("sort_order").limit(1).maybeSingle(),
      anon.rpc("field_closures_from", { p_day: today }),
    ]);
    // Lecture en échec : on ne garde rien en cache (une erreur passagère ne doit pas cacher une fermeture)
    if (sponsor.error || closures.error) throw new Error(`Accueil : ${(sponsor.error ?? closures.error)!.message}`);
    return { sponsor: sponsor.data as Partner | null, closures: (closures.data ?? []) as PublicHome["closures"] };
  });
}

/** Après un changement de partenaire ou de fermeture : l'accueil relit tout de suite (ce centre de données). */
export async function forgetPublicHome() {
  const [club, host] = await Promise.all([getClub(), headers().then((h) => h.get("host"))]);
  await edgeForget(host, `${cachePath(club.id)}/${parisToday()}`);
}
