import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { loadClub } from "@/lib/club-lookup";

// Rafraîchit la session Supabase à chaque requête.
// Les vraies vérifications d'accès sont faites par la base (RLS) et par les pages.
export async function proxy(request: NextRequest) {
  // La mise en page a besoin de la fiche du club : sans elle, on s'arrête là.
  if (!(await loadClub(request.headers.get("host")))) {
    return new NextResponse("L'appli est en ligne, mais le club n'est pas encore créé (scripts/creer-club.mjs).", {
      status: 503,
      headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" },
    });
  }

  const pass = () => NextResponse.next({ request });
  let response = pass();

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = pass();
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
        },
      },
    },
  );

  // getClaims vérifie le jeton localement (clés asymétriques, JWKS mis en cache) et le rafraîchit
  // s'il a expiré : pas d'aller-retour vers le serveur d'authentification à chaque navigation.
  const { data } = await supabase.auth.getClaims();
  // Compte de la réponse : le service worker vide ses pages enregistrées s'il change (public/sw.js)
  response.headers.set("x-sifflo-user", data?.claims.sub ?? "anon");
  return response;
}

export const config = {
  // La tâche planifiée (/api/cron) n'a ni session ni club : elle ne passe pas par ici. /api/direct non plus :
  // interrogée toutes les 15 s pendant un match, elle lit le club et la session elle-même si besoin.
  // Ni /img/ (images publiques du stockage, src/app/img).
  matcher: ["/((?!_next/static|_next/image|api/cron/|api/direct|api/helloasso/|img/favicon.ico|sw.js|icons/|manifest.webmanifest).*)"],
};
