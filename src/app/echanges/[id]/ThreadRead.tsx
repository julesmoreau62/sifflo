"use client";

import { useEffect } from "react";
import { markThreadRead } from "@/actions/threads";

/** L'échange affiché à l'écran est marqué comme lu (pas lors d'un simple préchargement de la page). */
export function ThreadRead({ id, last }: { id: string; last: string }) {
  useEffect(() => {
    markThreadRead(id).catch(() => {});
  }, [id, last]);
  return null;
}
