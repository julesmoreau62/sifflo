/**
 * Cache partagé de Cloudflare (Cache API, `caches.default`) : une réponse mise de côté ici sert toutes
 * les copies du worker du même centre de données, alors qu'une variable en mémoire ne sert que la copie
 * qui l'a remplie (Cloudflare en démarre beaucoup). Hors Cloudflare (`npm run dev`), pas de cache : on
 * relit simplement la base. Ne jamais y mettre de données propres à un compte.
 */

type EdgeCache = {
  match(key: string): Promise<Response | undefined>;
  put(key: string, res: Response): Promise<void>;
  delete(key: string): Promise<boolean>;
};

const edge = () => (globalThis as { caches?: { default?: EdgeCache } }).caches?.default ?? null;

// Clé sous le nom d'hôte du club : le cache de Cloudflare est rangé par domaine.
const cacheKey = (host: string, path: string) => `https://${host.replace(/[^a-z0-9.:-]/gi, "")}/__cache/${path}`;

/** Valeur gardée `seconds` secondes dans le cache partagé, sinon calculée par `load` puis mise de côté. */
export async function edgeCached<T>(host: string | null, path: string, seconds: number, load: () => Promise<T>): Promise<T> {
  const cache = host ? edge() : null;
  if (!cache || !host) return load();
  const key = cacheKey(host, path);
  try {
    const hit = await cache.match(key);
    if (hit) return ((await hit.json()) as { v: T }).v;
  } catch {
    // Cache indisponible : on relit la base
  }
  const v = await load();
  try {
    await cache.put(key, new Response(JSON.stringify({ v }), {
      headers: { "content-type": "application/json", "cache-control": `public, max-age=${seconds}` },
    }));
  } catch {
    // Pas grave : la prochaine requête relira la base
  }
  return v;
}

/** Oublie une valeur du cache partagé (dans ce centre de données ; les autres l'oublient à expiration). */
export async function edgeForget(host: string | null, path: string) {
  const cache = host ? edge() : null;
  if (!cache || !host) return;
  try {
    await cache.delete(cacheKey(host, path));
  } catch {
    // Expire de toute façon
  }
}
