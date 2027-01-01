"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { useOffline } from "next/offline";
import { fmtDayShort, fmtTime } from "@/lib/dates";

const subscribe = (cb: () => void) => {
  window.addEventListener("online", cb);
  window.addEventListener("offline", cb);
  return () => {
    window.removeEventListener("online", cb);
    window.removeEventListener("offline", cb);
  };
};

/** Signale l'absence de réseau, ou une page affichée depuis la copie enregistrée sur le téléphone. */
export function OfflineBanner() {
  const nextOffline = useOffline();
  const browserOffline = useSyncExternalStore(subscribe, () => !navigator.onLine, () => false);
  const offline = nextOffline || browserOffline;
  const [copyAt, setCopyAt] = useState<number | null>(null);

  // Page ouverte depuis le cache du service worker (réseau absent ou trop lent) ?
  useEffect(() => {
    const sw = navigator.serviceWorker?.controller;
    if (!sw) return;
    const channel = new MessageChannel();
    channel.port1.onmessage = (e) => {
      if (e.data?.fromCache) setCopyAt(e.data.cachedAt ?? 0);
    };
    sw.postMessage({ type: "status", url: location.href }, [channel.port2]);
  }, []);

  if (!offline && copyAt === null) return null;

  const iso = copyAt ? new Date(copyAt).toISOString() : null;
  const copy = iso ? `version enregistrée le ${fmtDayShort(iso)} à ${fmtTime(iso)}` : "version enregistrée sur ce téléphone";

  return (
    <div role="status" className="offline-banner">
      {offline ? (
        <span>
          <b>Hors connexion</b> · {copyAt !== null ? `${copy}. ` : ""}Tes actions partiront au retour du réseau.
        </span>
      ) : (
        <span>
          <b>Réseau lent</b> · {copy}.{" "}
          <button className="underline" onClick={() => location.reload()}>
            Actualiser
          </button>
        </span>
      )}
    </div>
  );
}
