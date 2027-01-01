"use client";

import { useEffect } from "react";

/**
 * Descend jusqu'à l'ancre de l'adresse (#saisie, #changements…) une fois la page affichée :
 * avec l'écran de chargement, le navigateur cherche l'ancre avant que le contenu n'existe.
 */
export function ScrollToHash() {
  useEffect(() => {
    const id = decodeURIComponent(window.location.hash.slice(1));
    if (id) document.getElementById(id)?.scrollIntoView({ block: "start" });
  }, []);
  return null;
}
