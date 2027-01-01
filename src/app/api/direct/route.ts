import { createClient } from "@/lib/supabase/server";
import { liveVersion, matchIds, publicLiveVersion } from "@/lib/live-version";

/**
 * Empreinte du direct (src/lib/live-version.ts), interrogée par AutoRefresh pendant un match :
 * quelques centaines d'octets, la page ne se recharge que si elle change.
 * GET /api/direct?m=<id>,<id>     : matchs suivis en plus des directs du club, empreinte publique partagée.
 * GET /api/direct?m=<id>&p=1      : empreinte lue avec la session (encadrement : changements de joueurs).
 * Hors du proxy (src/proxy.ts) : ni session à rafraîchir ni fiche du club à relire à chaque vérification.
 */
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const ids = matchIds(params.get("m"));
  const v = params.has("p") ? await liveVersion(await createClient(), ids) : await publicLiveVersion(ids);
  return Response.json({ v }, { headers: { "cache-control": "no-store" } });
}
