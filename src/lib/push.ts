import "server-only";
import webpush from "web-push";
import { createAdminClient } from "@/lib/supabase/server";
import { batches, selectIn } from "@/lib/batch";

export type PushPayload = {
  title: string;
  body: string;
  url?: string;
};

let configured = false;
function configure() {
  if (configured) return true;
  const pub = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const priv = process.env.VAPID_PRIVATE_KEY;
  if (!pub || !priv || !process.env.SUPABASE_SECRET_KEY) return false;
  webpush.setVapidDetails(process.env.VAPID_SUBJECT || "mailto:contact@example.com", pub, priv);
  configured = true;
  return true;
}

type Pref = "matches" | "news" | null;

/** Bilan d'un envoi : appareils visés, notifications acceptées, appareils désinscrits, échecs. */
export type PushResult = { configured: boolean; devices: number; sent: number; expired: number; failed: number };

/** Envoie une notification à une liste d'utilisateurs, en respectant leurs préférences. */
export async function pushToUsers(clubId: string, userIds: string[], payload: PushPayload, pref: Pref = null): Promise<PushResult> {
  const result: PushResult = { configured: configure(), devices: 0, sent: 0, expired: 0, failed: 0 };
  const ids = [...new Set(userIds)].filter(Boolean);
  if (!ids.length || !result.configured) return result;
  const admin = createAdminClient();

  // Par paquets : une annonce au club vise plusieurs centaines de comptes (voir src/lib/batch.ts)
  let allowed = ids;
  if (pref) {
    const col = pref === "matches" ? "notif_matches" : "notif_news";
    const { data, error } = await selectIn(ids, (part) => admin.from("profiles").select("id").in("id", part).eq(col, true));
    if (error) console.error("push : préférences", error.message);
    allowed = data.map((r) => r.id);
  }
  if (!allowed.length) return result;

  const { data: subs, error } = await selectIn(allowed, (part) =>
    admin
      .from("push_subscriptions")
      .select("id, endpoint, p256dh, auth")
      .eq("club_id", clubId) // chaque club est une appli installée distincte
      .in("user_id", part),
  );
  if (error) console.error("push : abonnements", error.message);

  const body = JSON.stringify(payload);
  const expired: string[] = [];
  result.devices = subs.length;
  await Promise.all(
    subs.map(async (s) => {
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, body, {
          TTL: 60 * 60 * 12,
        });
        result.sent++;
      } catch (e: unknown) {
        const code = (e as { statusCode?: number }).statusCode;
        if (code === 404 || code === 410) expired.push(s.id);
        else {
          result.failed++;
          console.error("push error", code, (e as Error).message);
        }
      }
    }),
  );
  result.expired = expired.length;
  for (const part of batches(expired)) await admin.from("push_subscriptions").delete().in("id", part);
  return result;
}

async function rpcIds(fn: string, args: Record<string, unknown>) {
  if (!process.env.SUPABASE_SECRET_KEY) return [];
  const { data, error } = await createAdminClient().rpc(fn, args);
  if (error) {
    console.error(fn, error.message);
    return [];
  }
  return ((data ?? []) as { user_id: string }[]).map((r) => r.user_id);
}

export const teamAudience = (teamId: string, audience: "all" | "parents" | "players", followers: boolean) =>
  rpcIds("team_audience", { p_team: teamId, p_audience: audience, p_followers: followers });

export const convocationAudience = (convId: string) => rpcIds("convocation_audience", { p_conv: convId });

/** Tous les comptes validés du club. Lus par pages de 1 000, le maximum renvoyé par Supabase en une requête. */
export async function allActiveUsers(clubId: string) {
  if (!process.env.SUPABASE_SECRET_KEY) return [];
  const admin = createAdminClient();
  const ids: string[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await admin.from("club_members").select("user_id")
      .eq("club_id", clubId).eq("status", "active").order("user_id").range(from, from + 999);
    if (error) console.error("membres du club", error.message);
    ids.push(...(data ?? []).map((r) => r.user_id));
    if (!data || data.length < 1000) return ids;
  }
}
