import "server-only";
import { headers } from "next/headers";
import { createClient as createJsClient, type SupabaseClient } from "@supabase/supabase-js";
import { getClub } from "@/lib/club";
import { edgeCached, edgeForget } from "@/lib/edge-cache";

/**
 * Lectures publiques partagées entre tous les visiteurs d'un club par le cache de Cloudflare
 * (src/lib/edge-cache.ts) : actualités, partenaires, équipes, cartes de joueur, match en direct.
 * Ces tables sont lisibles par tous dans le club (RLS « true » + cloisonnement par club) : le résultat
 * est le même pour un visiteur, un parent ou un dirigeant. Lu SANS session, jamais avec des données
 * propres à un compte.
 *
 * Le trafic vers Supabase ne dépend plus du nombre de visiteurs : au plus une lecture par club,
 * par centre de données et par durée de cache. Après une modification, `forgetShared` l'oublie tout
 * de suite dans ce centre de données (les autres la relisent à expiration, `seconds` au plus).
 */

function anonClient(clubId: string) {
  return createJsClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { "x-club-id": clubId } },
  });
}

/**
 * Valeur partagée `seconds` secondes sous `path` (rangée sous l'identifiant du club). `load` lit avec le
 * client sans session qu'on lui passe et doit lever une erreur si une lecture échoue (rien n'est alors
 * gardé). Si le cache ou la lecture sans session échoue, `load` est relancé avec `fallback` (client de la
 * session) : même résultat, simplement sans partage.
 */
export async function sharedRead<T>(path: string, seconds: number, fallback: SupabaseClient, load: (db: SupabaseClient) => Promise<T>): Promise<T> {
  try {
    const [club, host] = await Promise.all([getClub(), headers().then((h) => h.get("host"))]);
    return await edgeCached(host, `public/${club.id}/${path}`, seconds, () => load(anonClient(club.id)));
  } catch {
    return load(fallback);
  }
}

/** Après une modification : oublie tout de suite les valeurs partagées sous ces chemins (ce centre de données). */
export async function forgetShared(...paths: string[]) {
  try {
    const [club, host] = await Promise.all([getClub(), headers().then((h) => h.get("host"))]);
    await Promise.all(paths.map((p) => edgeForget(host, `public/${club.id}/${p}`)));
  } catch {
    // Expire de toute façon
  }
}

/** Lève l'erreur d'une lecture Supabase, renvoie ses données sinon. */
export function must<T>(res: { data: T; error: { message: string } | null }, what: string): T {
  if (res.error) throw new Error(`${what} : ${res.error.message}`);
  return res.data;
}
