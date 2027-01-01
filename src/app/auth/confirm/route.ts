import type { NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";

/** Seuls les chemins internes sont acceptés (pas de redirection vers un autre site). */
function safeNext(next: string | null) {
  return next && next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/\\") ? next : "/";
}

/** Redirection relative : le navigateur reste sur l'adresse de l'appli, quel que soit l'hôte vu par le serveur. */
function redirectTo(path: string) {
  return new Response(null, { status: 307, headers: { Location: path } });
}

// Liens envoyés par Supabase : confirmation d'e-mail, invitation et réinitialisation du mot de passe
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const supabase = await createClient();
  const code = searchParams.get("code");
  const token_hash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  // Un invité n'a pas encore de mot de passe : même arrivée qu'une réinitialisation
  const setsPassword = type === "recovery" || type === "invite";
  const recovery = setsPassword || searchParams.get("next") === "/nouveau-mot-de-passe";
  const next = setsPassword ? "/nouveau-mot-de-passe" : safeNext(searchParams.get("next"));

  let ok = false;
  if (token_hash && type) ok = !(await supabase.auth.verifyOtp({ type, token_hash })).error;
  else if (code) ok = !(await supabase.auth.exchangeCodeForSession(code)).error;

  if (!ok && recovery) return redirectTo("/mot-de-passe-oublie?lien=expire");
  // Confirmation d'adresse ouverte dans un autre navigateur que celui de l'inscription (lien reçu sur
  // WhatsApp, e-mail ouvert dans Gmail…) : l'adresse est confirmée mais la session ne s'ouvre pas ici.
  if (!ok && code) return redirectTo("/connexion?compte=confirme");
  // Lien expiré ou déjà utilisé
  if (!ok && (token_hash || searchParams.has("error"))) return redirectTo("/connexion?compte=lien");
  return redirectTo(ok ? next : "/");
}
