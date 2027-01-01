"use client";

import { useEffect, useState } from "react";
import { Icon } from "./Icon";

type BIP = Event & { prompt: () => Promise<void> };

/** Invite à installer l'appli sur l'écran d'accueil (sans passer par les stores). */
export function InstallHint({ skipIos = false }: { skipIos?: boolean }) {
  const [mode, setMode] = useState<"none" | "ios" | "android">("none");
  const [evt, setEvt] = useState<BIP | null>(null);

  useEffect(() => {
    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone;
    if (standalone || localStorage.getItem("install-dismissed")) return;
    const raf = requestAnimationFrame(() => {
      if (!skipIos && /iphone|ipad|ipod/i.test(navigator.userAgent)) setMode("ios");
    });
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setEvt(e as BIP);
      setMode("android");
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("beforeinstallprompt", onPrompt);
    };
  }, [skipIos]);

  if (mode === "none") return null;
  const dismiss = () => {
    localStorage.setItem("install-dismissed", "1");
    setMode("none");
  };

  return (
    <div className="card flex items-start gap-3 border-accent">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-club/10 text-club dark:text-accent"><Icon name="club" /></span>
      <div className="flex-1 space-y-2 text-sm">
        <p className="font-semibold">Installe l&apos;appli du club</p>
        {mode === "ios" ? (
          <p className="text-muted">
            Touche <b>Partager</b> en bas de Safari, puis <b>Sur l&apos;écran d&apos;accueil</b>. Indispensable pour recevoir
            les notifications sur iPhone.
          </p>
        ) : (
          <button className="btn-accent" onClick={() => evt?.prompt().then(dismiss)}>
            Installer
          </button>
        )}
      </div>
      <button onClick={dismiss} className="text-muted" aria-label="Fermer">
        ✕
      </button>
    </div>
  );
}
