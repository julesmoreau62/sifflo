"use client"; // Les pages d'erreur sont des composants navigateur

import Link from "next/link";
import { useEffect } from "react";

/**
 * Erreur imprévue dans une page : message en français à la place de la page anglaise de Next.js,
 * barre de navigation gardée (le layout reste affiché). « Réessayer » relance le rendu de la page.
 */
export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    // Visible dans la console du navigateur (le détail côté serveur est dans les journaux Cloudflare)
    console.error(error);
  }, [error]);
  const offline = typeof navigator !== "undefined" && !navigator.onLine;

  return (
    <main className="p-4 sm:p-7">
      <div className="card mx-auto max-w-md space-y-4 text-center" role="alert">
        <span aria-hidden="true" className="block text-4xl">{offline ? "📶" : "⚠️"}</span>
        <div>
          <h1 className="text-lg font-bold">{offline ? "Pas de réseau" : "Oups, la page n'a pas pu s'afficher"}</h1>
          <p className="mt-2 text-sm text-muted">
            {offline
              ? "Ton téléphone n'est pas connecté. Réessaie dès que le réseau revient."
              : "Un souci passager de notre côté. Réessaie dans un instant ; si ça continue, préviens un dirigeant du club."}
          </p>
        </div>
        <div className="grid gap-2 sm:grid-cols-2">
          <button type="button" onClick={() => retry()} className="btn-primary">Réessayer</button>
          <Link href="/" className="btn-ghost">Retour à l&apos;accueil</Link>
        </div>
      </div>
    </main>
  );
}
