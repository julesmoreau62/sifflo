import Link from "next/link";

export const metadata = { title: "Page introuvable" };

/**
 * Lien mort, match ou actu supprimés : message en français à la place de la page anglaise de Next.js.
 * Ne lit pas la fiche du club (getClub renvoie lui-même ici tant que le club n'est pas créé).
 */
export default function NotFound() {
  return (
    <main className="p-4 sm:p-7">
      <div className="card mx-auto max-w-md space-y-4 text-center">
        <span aria-hidden="true" className="block text-4xl">🥅</span>
        <div>
          <h1 className="text-lg font-bold">Page introuvable</h1>
          <p className="mt-2 text-sm text-muted">Ce lien ne mène plus nulle part : la page a peut-être été supprimée ou déplacée.</p>
        </div>
        <div className="grid gap-2 sm:grid-cols-2">
          <Link href="/" className="btn-primary">Retour à l&apos;accueil</Link>
          <Link href="/matchs" className="btn-ghost">Voir les matchs</Link>
        </div>
      </div>
    </main>
  );
}
