import { IMAGE_BUCKETS } from "@/lib/images";

/**
 * Image du stockage public de Supabase, gardée par Cloudflare (src/lib/images.ts).
 * GET /img/<bucket>/<chemin> : lue chez Supabase au premier passage, puis servie depuis le cache.
 * Les chemins sont uniques (une nouvelle photo = un nouveau nom) : on peut garder longtemps.
 * Photos de joueurs : un jour seulement, pour qu'une photo retirée (droit à l'image) disparaisse vite.
 * Hors du proxy (src/proxy.ts) : ni session ni club, ce sont des fichiers publics.
 */

const SAFE_PATH = /^[A-Za-z0-9._-]+(\/[A-Za-z0-9._-]+)*$/;
const DAY = 86400;

type EdgeCache = { match(r: Request): Promise<Response | undefined>; put(r: Request, res: Response): Promise<void> };
const edge = () => (globalThis as { caches?: { default?: EdgeCache } }).caches?.default ?? null;

export async function GET(request: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const [bucket, ...rest] = (await params).path;
  const path = rest.join("/");
  if (!(IMAGE_BUCKETS as readonly string[]).includes(bucket) || !SAFE_PATH.test(path) || path.includes("..")) {
    return new Response("Image introuvable", { status: 404 });
  }

  const url = new URL(request.url);
  const key = new Request(`${url.origin}${url.pathname}`);
  const cache = edge();
  try {
    const hit = await cache?.match(key);
    if (hit) return hit;
  } catch {
    // Cache indisponible : on relit chez Supabase
  }

  const upstream = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/${bucket}/${path}`);
  if (!upstream.ok || !upstream.body) {
    return new Response("Image introuvable", { status: 404, headers: { "cache-control": "public, max-age=60" } });
  }
  const type = upstream.headers.get("content-type") ?? "";
  if (!type.startsWith("image/") || type.includes("svg")) return new Response("Image introuvable", { status: 404 });

  const maxAge = bucket === "players" ? DAY : 365 * DAY;
  const res = new Response(upstream.body, {
    headers: {
      "content-type": type,
      "cache-control": `public, max-age=${maxAge}${bucket === "players" ? "" : ", immutable"}`,
      "x-content-type-options": "nosniff",
    },
  });
  try {
    await cache?.put(key, res.clone());
  } catch {
    // Pas grave : la prochaine visite relira chez Supabase
  }
  return res;
}
