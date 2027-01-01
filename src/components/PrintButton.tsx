"use client";

/** Bouton « Imprimer / PDF » : ouvre l'impression du navigateur (enregistrer en PDF pour l'envoyer). */
export function PrintButton({ label = "Imprimer ou enregistrer en PDF" }: { label?: string }) {
  return (
    <button type="button" onClick={() => window.print()} className="btn-ghost print:hidden">
      {label}
    </button>
  );
}
