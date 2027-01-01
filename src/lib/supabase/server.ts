import "server-only";
import { createServerClient } from "@supabase/ssr";
import { createClient as createJsClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { getClub } from "@/lib/club";

export async function createClient() {
  const [cookieStore, club] = await Promise.all([cookies(), getClub()]);
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      // Choisit le club dans lequel la base évalue les droits du compte (voir current_club_id).
      global: { headers: { "x-club-id": club.id } },
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options),
            );
          } catch {
            // Appelé depuis un Server Component : le proxy rafraîchit la session.
          }
        },
      },
    },
  );
}

// Client serveur avec la clé secrète : contourne la RLS, donc aussi le cloisonnement entre clubs.
// Uniquement pour envoyer les notifications et supprimer un compte. Toujours filtrer par club ou par identifiant.
export function createAdminClient() {
  return createJsClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SECRET_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
}
