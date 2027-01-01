"use client";

import { useFormStatus } from "react-dom";
import { useOffline } from "next/offline";

/** Identifiant unique de l'envoi (voir opId, src/lib/form.ts). */
function newOpId() {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  // Page servie sans HTTPS (essais en local) : même format, tiré au hasard
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

/**
 * Formulaire du direct : joint l'heure du clic (la minute reste juste si l'envoi part
 * en retard, hors connexion) et bloque ses boutons tant que l'envoi est en attente,
 * pour éviter un but compté deux fois. Joint aussi un identifiant d'envoi : si le réseau
 * coupe avant la réponse, Next.js rejoue l'action et la base reconnaît le même but.
 */
export function LiveForm({
  action,
  className,
  formClassName,
  children,
}: {
  action: (form: FormData) => Promise<void>;
  /** Mise en page du contenu (appliquée au fieldset) */
  className?: string;
  /** Placement du formulaire dans son parent (grille…) */
  formClassName?: string;
  children: React.ReactNode;
}) {
  return (
    <form
      className={formClassName}
      action={(form) => {
        form.set("at", String(Date.now()));
        form.set("op", newOpId());
        return action(form);
      }}
    >
      <Pending className={className}>{children}</Pending>
    </form>
  );
}

function Pending({ className, children }: { className?: string; children: React.ReactNode }) {
  const { pending } = useFormStatus();
  const offline = useOffline();
  return (
    <>
      <fieldset disabled={pending} className={`min-w-0 disabled:opacity-60 ${className ?? ""}`}>
        {children}
      </fieldset>
      {pending && offline && (
        <p className="mt-2 text-xs font-semibold text-amber-600 dark:text-accent">
          Hors connexion : enregistré, envoi au retour du réseau.
        </p>
      )}
    </>
  );
}
