"use server";

import { createClient } from "@/lib/supabase/server";
import { getViewer } from "@/lib/auth";
import { getClub } from "@/lib/club";
import { pushToUsers } from "@/lib/push";

type Sub = { endpoint: string; keys: { p256dh: string; auth: string } };

/**
 * Compte qui peut inscrire un appareil : validé, ou en attente de validation (il est prévenu dès que
 * le club valide son compte ou le rattache à son enfant). Les notifications d'équipe ne visent que
 * les comptes validés : un compte en attente ne reçoit que ce qui lui est adressé.
 */
async function deviceOwner() {
  const v = await getViewer();
  if (!v || (v.profile.status !== "active" && v.profile.status !== "pending")) throw new Error("Connexion requise");
  return v;
}

const valid = (sub: Sub) =>
  typeof sub?.endpoint === "string" && sub.endpoint.startsWith("https://") && sub.endpoint.length <= 2048 &&
  typeof sub.keys?.p256dh === "string" && sub.keys.p256dh.length <= 256 &&
  typeof sub.keys?.auth === "string" && sub.keys.auth.length <= 256;

export async function saveSubscription(sub: Sub) {
  const v = await deviceOwner();
  if (!valid(sub)) throw new Error("Abonnement invalide");
  const supabase = await createClient();
  // Un même appareil peut avoir changé de compte : on remplace.
  await supabase.from("push_subscriptions").delete().eq("endpoint", sub.endpoint);
  const { error } = await supabase.from("push_subscriptions").insert({
    user_id: v.profile.id,
    endpoint: sub.endpoint,
    p256dh: sub.keys.p256dh,
    auth: sub.keys.auth,
  });
  if (error) throw new Error(error.message);
}

export async function deleteSubscription(endpoint: string) {
  await deviceOwner();
  const supabase = await createClient();
  await supabase.from("push_subscriptions").delete().eq("endpoint", endpoint);
}

/**
 * Notification d'essai à soi-même (Profil) : envoyée tout de suite et non dans after(), car la page
 * affiche le résultat. Elle ne vise que les appareils du compte connecté.
 */
export async function sendTestPush(): Promise<string> {
  const v = await deviceOwner();
  const club = await getClub();
  const r = await pushToUsers(club.id, [v.profile.id], {
    title: club.name,
    body: "Notification d'essai : les notifications fonctionnent sur cet appareil.",
    url: "/profil",
  });
  if (!r.configured) return "Les notifications ne sont pas configurées sur ce serveur.";
  if (r.sent) return `Envoyée${r.sent > 1 ? ` sur ${r.sent} appareils` : ""} : elle arrive dans quelques secondes.`;
  if (r.expired) return "Cet appareil n'est plus inscrit : désactive puis réactive les notifications.";
  if (r.failed) return "L'envoi a échoué : désactive puis réactive les notifications, puis réessaie.";
  return "Aucun appareil inscrit pour ce compte : réactive les notifications.";
}
