import { requireBureau } from "@/lib/auth";
import { Header, Empty } from "@/components/ui";
import { Icon } from "@/components/Icon";
import { EXPORTS } from "@/lib/exports";

export const metadata = { title: "Exports" };

export default async function Page() {
  const v = await requireBureau("tresorier", "secretaire");
  const files = EXPORTS.filter((f) => f.allowed(v));
  return (
    <main className="admin-wide">
      <Header title="Exports" subtitle="Fichiers CSV, à ouvrir avec Excel ou LibreOffice" back="/admin" />
      <div className="space-y-4 p-4 sm:px-7">
        <p className="text-xs text-muted">
          Ces fichiers contiennent des données personnelles : à garder pour le club (assemblée générale, assurance, district), sans les diffuser.
        </p>
        {!files.length ? (
          <Empty>Aucun export pour ton rôle.</Empty>
        ) : (
          <ul className="grid gap-3 lg:grid-cols-2">
            {files.map((f) => (
              <li key={f.slug}>
                {/* Lien simple : le navigateur télécharge le fichier */}
                <a href={`/admin/exports/${f.slug}`} download className="card flex min-h-20 items-center gap-3 transition-colors hover:border-club/40">
                  <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-club/10 text-club">
                    <Icon name="download" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold">{f.title}</span>
                    <span className="block text-sm leading-snug text-muted">{f.desc}</span>
                  </span>
                </a>
              </li>
            ))}
          </ul>
        )}
      </div>
    </main>
  );
}
