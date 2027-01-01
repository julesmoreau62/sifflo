import { after } from "next/server";
import { createAdminClient } from "@/lib/supabase/server";
import { syncHelloAsso } from "@/lib/helloasso";

/**
 * Notification de HelloAsso (paiement, commande), à l'adresse donnée au trésorier dans /admin/dossiers/helloasso.
 * Le jeton de l'adresse désigne le club. Le contenu envoyé n'est jamais cru : la notification déclenche
 * seulement une relecture des paiements par l'API HelloAsso, avec les clés du club. Hors proxy (pas de session).
 * Réponse 200 tout de suite : HelloAsso renvoie la notification tant qu'il ne la reçoit pas.
 */
export async function POST(_req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!/^[0-9a-f]{64}$/.test(token)) return new Response("Inconnu", { status: 404 });
  const admin = createAdminClient();
  const { data } = await admin.from("helloasso_accounts").select("club_id").eq("hook_token", token).maybeSingle();
  if (!data) return new Response("Inconnu", { status: 404 });
  after(async () => {
    const r = await syncHelloAsso(admin, data.club_id);
    if ("error" in r) console.error("HelloAsso :", r.error);
  });
  return new Response("OK");
}
