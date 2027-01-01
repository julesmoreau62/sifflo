"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";

/**
 * Garde la page à jour pendant un direct. Avec `version` (empreinte calculée par src/lib/live-version.ts),
 * interroge /api/direct à intervalle régulier et ne recharge la page que si le match a changé.
 * Sans `version`, recharge simplement la page à chaque intervalle.
 * `personal` : empreinte lue avec la session (encadrement), sinon empreinte publique partagée.
 */
export function AutoRefresh({ seconds = 20, ids = [], version, personal = false }: { seconds?: number; ids?: string[]; version?: string; personal?: boolean }) {
  const router = useRouter();
  const known = useRef(version);
  const key = ids.join(",") + (personal ? "&p=1" : "");

  // Nouvelle empreinte après un rechargement : c'est la nouvelle référence
  useEffect(() => {
    known.current = version;
  }, [version]);

  useEffect(() => {
    let busy = false;
    const check = async () => {
      if (document.visibilityState !== "visible" || busy) return;
      if (known.current === undefined) return router.refresh();
      busy = true;
      try {
        const res = await fetch(`/api/direct?m=${key}`, { cache: "no-store" });
        if (!res.ok) return;
        const { v } = (await res.json()) as { v: string };
        if (v !== known.current) {
          known.current = v;
          router.refresh();
        }
      } catch {
        // Pas de réseau au bord du terrain : on réessaie au prochain tour
      } finally {
        busy = false;
      }
    };
    const id = setInterval(check, seconds * 1000);
    const onVisible = () => document.visibilityState === "visible" && check();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [router, seconds, key]);
  return null;
}
