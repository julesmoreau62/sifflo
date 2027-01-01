"use client";

import { useState } from "react";

/** Partage une image générée (feuille de partage du téléphone), ou l'ouvre dans un onglet à défaut. */
export function ShareImage({ url, filename, title, label }: { url: string; filename: string; title: string; label: string }) {
  const [busy, setBusy] = useState(false);

  async function share() {
    setBusy(true);
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error();
      const file = new File([await res.blob()], filename, { type: "image/png" });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title });
        return;
      }
      window.open(url, "_blank", "noopener");
    } catch (e) {
      // Partage annulé par l'utilisateur : rien à faire.
      if (!(e instanceof DOMException && e.name === "AbortError")) window.open(url, "_blank", "noopener");
    } finally {
      setBusy(false);
    }
  }

  return (
    <button type="button" onClick={share} disabled={busy} className="btn-primary w-full">
      {busy ? "Préparation de l'image…" : label}
    </button>
  );
}
