import "server-only";
import type { createAdminClient } from "@/lib/supabase/server";
import { orderLines, seasonFrom, type HaOrder } from "@/lib/helloasso-lines";

type Admin = ReturnType<typeof createAdminClient>;

// Site de test de HelloAsso pour les essais : HELLOASSO_API_URL=https://api.helloasso-sandbox.com
const API = /^https:\/\/api\.helloasso(-sandbox)?\.com$/.test(process.env.HELLOASSO_API_URL ?? "")
  ? process.env.HELLOASSO_API_URL!
  : "https://api.helloasso.com";

/** Jeton d'accès HelloAsso (valable 30 min) : un par synchronisation, elles sont rares. */
async function token(clientId: string, secret: string): Promise<string> {
  const res = await fetch(`${API}/oauth2/token`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "client_credentials", client_id: clientId, client_secret: secret }),
  });
  if (!res.ok) throw new Error(res.status === 400 || res.status === 401 ? "Identifiant ou clé secrète refusés par HelloAsso" : `HelloAsso indisponible (${res.status})`);
  const json = (await res.json()) as { access_token?: string };
  if (!json.access_token) throw new Error("Réponse inattendue de HelloAsso");
  return json.access_token;
}

/** Commandes de l'organisation depuis `from`, toutes pages (100 par page, 30 pages au plus). */
async function orders(accessToken: string, org: string, from: string, membershipOnly: boolean): Promise<HaOrder[]> {
  const all: HaOrder[] = [];
  let continuation: string | null = null;
  for (let page = 0; page < 30; page++) {
    const q = new URLSearchParams({ from, pageSize: "100", withDetails: "true", sortOrder: "Asc" });
    if (membershipOnly) q.set("formTypes", "Membership");
    if (continuation) q.set("continuationToken", continuation);
    const res = await fetch(`${API}/v5/organizations/${encodeURIComponent(org)}/orders?${q}`, {
      headers: { Authorization: `Bearer ${accessToken}`, Accept: "application/json" },
    });
    if (res.status === 401 || res.status === 403) throw new Error("Accès refusé par HelloAsso : vérifie l'organisation et les droits de la clé");
    if (res.status === 404) throw new Error("Organisation HelloAsso introuvable");
    if (!res.ok) throw new Error(`HelloAsso indisponible (${res.status})`);
    const json = (await res.json()) as { data?: HaOrder[]; pagination?: { continuationToken?: string | null } };
    const data = json.data ?? [];
    all.push(...data);
    continuation = json.pagination?.continuationToken ?? null;
    if (data.length < 100 || !continuation) break;
  }
  return all;
}

/**
 * Relit les paiements HelloAsso de la saison d'un club et importe les nouveaux (idempotent).
 * Client admin : la clé secrète du compte n'est lisible qu'ainsi. Toujours filtré par club.
 */
export async function syncHelloAsso(admin: Admin, clubId: string): Promise<{ imported: number } | { error: string }> {
  const [{ data: account }, { data: club }] = await Promise.all([
    admin.from("helloasso_accounts").select("org_slug, form_slug, client_id, client_secret").eq("club_id", clubId).maybeSingle(),
    admin.from("clubs").select("season").eq("id", clubId).maybeSingle(),
  ]);
  if (!account || !club) return { error: "Aucun compte HelloAsso relié" };
  try {
    const access = await token(account.client_id, account.client_secret);
    const list = await orders(access, account.org_slug, seasonFrom(club.season), !account.form_slug);
    const lines = orderLines(list, account.form_slug);
    const { data, error } = await admin.rpc("helloasso_ingest", { p_club: clubId, p_lines: lines });
    if (error) throw new Error("Enregistrement impossible");
    return { imported: Number(data ?? 0) };
  } catch (e) {
    const message = (e instanceof Error ? e.message : "Erreur inconnue").slice(0, 300);
    await admin.from("helloasso_accounts").update({ last_error: message }).eq("club_id", clubId);
    return { error: message };
  }
}

/** Tous les clubs reliés (tâche planifiée du jour, filet de sécurité si une notification s'est perdue). */
export async function syncAllHelloAsso(admin: Admin) {
  const { data, error } = await admin.from("helloasso_accounts").select("club_id");
  if (error) return { error: error.message };
  let imported = 0;
  const failed: string[] = [];
  for (const { club_id } of data ?? []) {
    const r = await syncHelloAsso(admin, club_id);
    if ("error" in r) failed.push(r.error);
    else imported += r.imported;
  }
  return { clubs: data?.length ?? 0, imported, failed: failed.length };
}
