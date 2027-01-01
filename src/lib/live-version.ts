import "server-only";
import { headers } from "next/headers";
import { createClient as createJsClient, type SupabaseClient } from "@supabase/supabase-js";
import { getClub } from "@/lib/club";
import { edgeCached } from "@/lib/edge-cache";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** Identifiants de match valides, dix au plus, triés (paramètre d'adresse de /api/direct, clé du cache). */
export const matchIds = (raw: string | null) => [...new Set((raw ?? "").split(",").filter((id) => UUID.test(id)))].slice(0, 10).sort();

/** Secondes pendant lesquelles l'empreinte publique est partagée entre tous les spectateurs. */
const SHARED_SECONDS = 10;

/**
 * Empreinte du direct (fonction live_version, migration 0040) : change dès qu'un match en direct du club,
 * ou un des matchs demandés, change (statut, score, période, chrono recalé, but, carton, changement).
 * Les pages en direct ne se rechargent que lorsqu'elle change. Une seule requête, lue avec les droits
 * de `supabase` : avec la session de l'encadrement, elle compte aussi les changements de joueurs.
 */
export async function liveVersion(supabase: SupabaseClient, ids: string[]) {
  const { data } = await supabase.rpc("live_version", { p_ids: ids.filter((id) => UUID.test(id)) });
  return typeof data === "string" ? data : "aucun";
}

/**
 * Empreinte publique (ce que voit un visiteur, un parent ou un joueur : la même pour tous), calculée
 * au plus une fois toutes les 10 secondes par club et liste de matchs, puis partagée par le cache de
 * Cloudflare : le trafic de la base ne dépend plus du nombre de spectateurs.
 * L'encadrement, qui voit en plus les changements, garde `liveVersion` avec sa session.
 */
export async function publicLiveVersion(ids: string[]) {
  const [club, host] = await Promise.all([getClub(), headers().then((h) => h.get("host"))]);
  const wanted = matchIds(ids.join(","));
  return edgeCached(host, `direct/${club.id}?m=${wanted.join(",")}`, SHARED_SECONDS, () => {
    const anon = createJsClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { "x-club-id": club.id } },
    });
    return liveVersion(anon, wanted);
  });
}
