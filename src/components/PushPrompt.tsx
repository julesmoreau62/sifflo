"use client";

import { useEffect, useState } from "react";
import { PushToggle, detectPushState, type PushState } from "./PushToggle";
import { Icon } from "./Icon";

const LATER_KEY = "push-prompt-later";
const LATER_DAYS = 7;

/**
 * Accueil : tant que les notifications ne sont pas actives sur cet appareil, une carte en tête
 * le propose (convocations, relances et annonces ne passent que par elles). Sur iPhone, elle
 * explique d'abord l'installation. « Plus tard » la cache 7 jours sur cet appareil.
 */
export function PushPrompt() {
  const [state, setState] = useState<PushState>("loading");
  const [hidden, setHidden] = useState(true);

  useEffect(() => {
    let later = 0;
    try {
      later = Number(localStorage.getItem(LATER_KEY) || 0);
    } catch {}
    if (later && Date.now() - later < LATER_DAYS * 864e5) return;
    detectPushState().then(
      (s) => {
        setState(s);
        setHidden(s === "on" || s === "unsupported");
      },
      () => {},
    );
  }, []);

  if (hidden || state === "loading") return null;

  const later = () => {
    try {
      localStorage.setItem(LATER_KEY, String(Date.now()));
    } catch {}
    setHidden(true);
  };

  return (
    <section aria-labelledby="push-prompt-title" className="card space-y-3 border-l-[3px] border-l-accent">
      <div className="flex items-start gap-3">
        <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-club/10 text-club dark:text-accent">
          <Icon name="bell" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 id="push-prompt-title" className="text-base font-bold">
            {state === "needs-install" ? "Installe l'appli pour être prévenu" : state === "denied" ? "Notifications bloquées" : "Active les notifications"}
          </h2>
          <p className="mt-1 text-sm text-muted">
            Convocations, changements d&apos;horaire, matchs annulés : sans notification, tu ne seras pas prévenu.
          </p>
        </div>
      </div>
      <PushToggle />
      <button type="button" onClick={later} className="text-link min-h-11">
        Plus tard
      </button>
    </section>
  );
}
