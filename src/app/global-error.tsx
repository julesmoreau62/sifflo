"use client"; // Les pages d'erreur sont des composants navigateur

/**
 * Erreur dans la mise en page elle-même (fiche du club illisible…) : la page remplace tout, d'où
 * ses propres <html> et <body> et des styles écrits ici (la feuille de style peut manquer).
 */
export default function GlobalError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="fr">
      <body style={{ margin: 0, minHeight: "100dvh", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "system-ui, sans-serif", background: "#f6f7f9", color: "#0f1f3d" }}>
        <main role="alert" style={{ maxWidth: "26rem", margin: "1rem", padding: "2rem", background: "#fff", borderRadius: "1.25rem", textAlign: "center", boxShadow: "0 1px 3px rgba(0,0,0,.08)" }}>
          <h1 style={{ fontSize: "1.25rem", margin: "0 0 .75rem" }}>L&apos;application n&apos;a pas pu s&apos;ouvrir</h1>
          <p style={{ margin: "0 0 1.25rem", lineHeight: 1.5, color: "#4b5563" }}>Un souci passager. Réessaie dans un instant ; si ça continue, préviens un dirigeant du club.</p>
          <button type="button" onClick={() => retry()} style={{ minHeight: 44, padding: "0 1.25rem", border: 0, borderRadius: ".75rem", background: "#0f1f3d", color: "#fff", fontWeight: 600, fontSize: "1rem", cursor: "pointer" }}>
            Réessayer
          </button>
        </main>
      </body>
    </html>
  );
}
