// Worker Cloudflare : reprend le worker généré par OpenNext et ajoute la tâche planifiée.
// eslint-disable-next-line @typescript-eslint/ban-ts-comment -- le fichier n'existe qu'après le build
// @ts-ignore -- généré par `opennextjs-cloudflare build` (absent avant le premier build)
import { default as handler } from "./.open-next/worker.js";

type Env = { CRON_SECRET?: string; NEXT_PUBLIC_SITE_URL?: string };

const worker = {
  fetch: handler.fetch,

  // Déclenché par "triggers.crons" (wrangler.jsonc) : appelle la route du rappel bénévoles.
  async scheduled(_event: unknown, env: Env, ctx: { waitUntil(p: Promise<unknown>): void }) {
    const site = env.NEXT_PUBLIC_SITE_URL || "https://localhost";
    const request = new Request(new URL("/api/cron/benevoles", site), {
      headers: { authorization: `Bearer ${env.CRON_SECRET ?? process.env.CRON_SECRET ?? ""}` },
    });
    const response: Response = await handler.fetch(request, env, ctx);
    // Visible dans les journaux du worker (Cloudflare > Workers > sifflo > Logs)
    const body = await response.text();
    if (response.ok) console.log("Rappel bénévoles :", body);
    else console.error("Rappel bénévoles :", response.status, body);
  },
};

export default worker;
