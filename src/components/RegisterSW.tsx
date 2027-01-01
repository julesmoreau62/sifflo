"use client";

import { useEffect } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

function post(message: unknown) {
  navigator.serviceWorker?.controller?.postMessage(message);
}

/** Vide les pages enregistrées pour une utilisation sans réseau (déconnexion, suppression de compte). */
export function purgeOfflinePages() {
  if ("serviceWorker" in navigator) post({ type: "purge" });
}

export function RegisterSW() {
  const pathname = usePathname();
  const search = useSearchParams().toString();
  const router = useRouter();

  // Clic sur une notification alors que l'appli est ouverte et que le service worker n'a pas pu changer
  // la page lui-même (public/sw.js, openFromNotification) : on ouvre la page de la notification.
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    const onMessage = (e: MessageEvent) => {
      if (e.data?.type !== "open" || typeof e.data.url !== "string") return;
      const u = new URL(e.data.url, location.origin);
      if (u.origin === location.origin) router.push(u.pathname + u.search + u.hash);
    };
    navigator.serviceWorker.addEventListener("message", onMessage);
    return () => navigator.serviceWorker.removeEventListener("message", onMessage);
  }, [router]);

  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    // En développement, les fichiers /_next/static gardent le même nom d'une modification à l'autre :
    // le cache du service worker servirait l'ancien CSS. On le retire (tester le hors-ligne avec `npm run preview`).
    if (process.env.NODE_ENV !== "production") {
      navigator.serviceWorker.getRegistrations().then((regs) => regs.forEach((r) => r.unregister()));
      caches?.keys().then((keys) => keys.forEach((k) => caches.delete(k)));
      return;
    }
    navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }).catch(() => {});
    // Fichiers chargés avant que le service worker ne contrôle la page : à garder pour l'utilisation sans réseau
    navigator.serviceWorker.ready.then(() => {
      const urls = performance.getEntriesByType("resource").map((e) => e.name);
      const send = () => {
        post({ type: "static", urls });
        // Première visite : la page en cours a été chargée avant le service worker
        post({ type: "visited", url: location.pathname + location.search });
      };
      if (navigator.serviceWorker.controller) send();
      else navigator.serviceWorker.addEventListener("controllerchange", send, { once: true });
    });
  }, []);

  // Pages ouvertes par navigation interne : copie enregistrée en arrière-plan
  useEffect(() => {
    if (!("serviceWorker" in navigator) || process.env.NODE_ENV !== "production") return;
    post({ type: "visited", url: pathname + (search ? `?${search}` : "") });
  }, [pathname, search]);

  return null;
}
