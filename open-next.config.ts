// Configuration de l'adaptateur Cloudflare (OpenNext).
// Toutes les pages sont rendues à chaque requête (session lue partout) :
// pas besoin de cache incrémental (R2), on garde la configuration par défaut.
import { defineCloudflareConfig } from "@opennextjs/cloudflare";

export default defineCloudflareConfig({});
