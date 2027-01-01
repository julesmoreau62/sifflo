"use client";

import { useEffect, useRef, useState } from "react";
import type { Cheer } from "@/lib/celebrate";

/**
 * Bulle de confirmation en bas de l'écran, au-dessus de la barre d'onglets : la coche se dessine,
 * puis les points gagnés sautent en place. Posée dans le layout : elle survit au rechargement
 * de la page par l'action (la carte « À toi de jouer » disparaît, la bulle reste).
 */
export function Toaster() {
  const [toast, setToast] = useState<(Cheer & { key: number }) | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    const onCheer = (e: Event) => {
      const detail = (e as CustomEvent<Cheer>).detail;
      clearTimeout(timer.current);
      setToast({ ...detail, key: Date.now() });
      timer.current = setTimeout(() => setToast(null), detail.xp ? 3000 : 2400);
    };
    window.addEventListener("sifflo:cheer", onCheer);
    return () => { window.removeEventListener("sifflo:cheer", onCheer); clearTimeout(timer.current); };
  }, []);

  return (
    <div className="toaster" role="status" aria-live="polite">
      {toast && (
        <div key={toast.key} className="toast" onClick={() => setToast(null)}>
          <svg aria-hidden="true" viewBox="0 0 24 24" className="toast-check">
            <circle cx="12" cy="12" r="10.5" />
            <path d="m7 12.5 3.2 3.2L17 9" />
          </svg>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-semibold">{toast.title}</span>
            {toast.detail && <span className="block truncate text-xs text-white/70">{toast.detail}</span>}
          </span>
          {!!toast.xp && (
            <span className="toast-xp">
              +{toast.xp} XP
              <span aria-hidden="true" className="toast-xp-ghost">+{toast.xp}</span>
            </span>
          )}
        </div>
      )}
    </div>
  );
}
