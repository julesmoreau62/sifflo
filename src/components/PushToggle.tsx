"use client";

import { useEffect, useState } from "react";
import { saveSubscription, deleteSubscription, sendTestPush } from "@/actions/push";

function urlBase64ToUint8Array(base64: string) {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + padding).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

export type PushState = "loading" | "unsupported" | "needs-install" | "denied" | "off" | "on";
type State = PushState;

/** État des notifications sur cet appareil (partagé avec la carte de l'accueil, PushPrompt). */
export async function detectPushState(): Promise<PushState> {
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
  const standalone =
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone;
  if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
    return ios && !standalone ? "needs-install" : "unsupported";
  }
  if (Notification.permission === "denied") return "denied";
  const reg = await navigator.serviceWorker.ready;
  const sub = await reg.pushManager.getSubscription();
  return sub ? "on" : "off";
}

const subscribe = (reg: ServiceWorkerRegistration) =>
  reg.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: urlBase64ToUint8Array(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!),
  });

const save = (sub: PushSubscription) => saveSubscription(JSON.parse(JSON.stringify(sub)));

/**
 * Déconnexion : l'appareil cesse de recevoir les notifications du compte et pourra être inscrit par un
 * autre compte. L'abonnement gardé par le serveur disparaît au prochain envoi (réponse 410 du service).
 */
export function unsubscribeDevice() {
  if (!("serviceWorker" in navigator)) return;
  navigator.serviceWorker
    .getRegistration()
    .then((reg) => reg?.pushManager.getSubscription())
    .then((sub) => sub?.unsubscribe())
    .catch(() => {});
}

export function PushToggle({ intro }: { intro?: string }) {
  const [state, setState] = useState<State>("loading");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    detectPushState().then(setState, () => setState("unsupported"));
  }, []);

  async function enable() {
    setBusy(true);
    setMessage(null);
    try {
      const perm = await Notification.requestPermission();
      if (perm !== "granted") return setState("denied");
      const reg = await navigator.serviceWorker.ready;
      const sub = await subscribe(reg);
      try {
        await save(sub);
      } catch {
        // Appareil encore inscrit au nom d'un autre compte : nouvel abonnement (nouvelle adresse), puis on réessaie
        await sub.unsubscribe();
        await save(await subscribe(reg));
      }
      setState("on");
    } catch {
      setMessage("Activation impossible pour le moment. Réessaie dans un instant.");
    } finally {
      setBusy(false);
    }
  }

  async function disable() {
    setBusy(true);
    setMessage(null);
    try {
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription();
      if (sub) {
        await deleteSubscription(sub.endpoint);
        await sub.unsubscribe();
      }
      setState("off");
    } catch {
      setMessage("Désactivation impossible pour le moment. Réessaie dans un instant.");
    } finally {
      setBusy(false);
    }
  }

  /** Réinscrit cet appareil (au cas où le serveur l'aurait oublié), puis s'envoie une notification. */
  async function test() {
    setBusy(true);
    setMessage(null);
    try {
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription();
      if (!sub) return setState("off");
      await save(sub);
      setMessage(await sendTestPush());
    } catch {
      setMessage("L'essai n'a pas pu partir. Désactive puis réactive les notifications.");
    } finally {
      setBusy(false);
    }
  }

  if (state === "loading") return <p className="text-sm text-muted">Vérification…</p>;
  if (state === "needs-install")
    return (
      <p className="text-sm text-muted">
        Sur iPhone, ajoute d&apos;abord l&apos;appli à l&apos;écran d&apos;accueil : bouton <b>Partager</b> puis{" "}
        <b>Sur l&apos;écran d&apos;accueil</b>. Ouvre-la ensuite depuis son icône pour activer les notifications.
      </p>
    );
  if (state === "unsupported")
    return <p className="text-sm text-muted">Ce navigateur ne gère pas les notifications.</p>;
  if (state === "denied")
    return (
      <p className="text-sm text-muted">
        Les notifications sont bloquées. Autorise-les dans les réglages du téléphone pour cette appli.
      </p>
    );
  const note = message && (
    <p role="status" className="text-sm text-muted">
      {message}
    </p>
  );
  return state === "on" ? (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-3">
        <span className="text-sm">🔔 Notifications activées sur cet appareil</span>
        <button className="btn-ghost" onClick={disable} disabled={busy}>
          Désactiver
        </button>
      </div>
      <button className="text-link text-sm" onClick={test} disabled={busy}>
        {busy ? "Envoi…" : "M'envoyer une notification d'essai"}
      </button>
      {note}
    </div>
  ) : (
    <div className="space-y-2">
      {intro && <p className="text-sm text-muted">{intro}</p>}
      <button className="btn-accent w-full" onClick={enable} disabled={busy}>
        Activer les notifications
      </button>
      {note}
    </div>
  );
}
