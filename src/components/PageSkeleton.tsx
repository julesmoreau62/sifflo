/** Écran de chargement des pages (fichiers loading.tsx), affiché dès le clic. */
export function PageSkeleton() {
  return (
    <main aria-busy="true" aria-label="Chargement">
      <header className="page-header">
        <div className="skeleton hidden h-3 w-40 sm:block" />
        <div className="skeleton h-7 w-56 sm:mt-4 sm:h-9" />
      </header>
      <div className="space-y-3 p-4 sm:p-7">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="card space-y-3">
            <div className="skeleton h-3 w-24" />
            <div className="skeleton h-5 w-3/4" />
            <div className="skeleton h-3 w-1/2" />
          </div>
        ))}
      </div>
    </main>
  );
}
