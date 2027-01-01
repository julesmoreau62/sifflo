"use client";

import { useActionState } from "react";
import { cheer, pickCheer, type CheerChoice } from "@/lib/celebrate";

/** Une Server Action qui renvoie un message d'erreur (refus attendu) ou rien si tout va bien. */
export type SoftAction = (form: FormData) => Promise<string | void>;

/**
 * Formulaire branché sur une SoftAction : le refus (« voiture complète »…) s'affiche sous le
 * formulaire au lieu de la page d'erreur. Les messages sont renvoyés et non levés, car Next
 * masque le texte des erreurs levées en production.
 */
export function ActionForm({
  action,
  children,
  className,
  done,
}: {
  action: SoftAction;
  children: React.ReactNode;
  className?: string;
  /** Bulle de confirmation après réussite (src/lib/celebrate.ts), éventuellement selon le bouton appuyé */
  done?: CheerChoice;
}) {
  const [error, run, pending] = useActionState(async (_: string | null, form: FormData) => {
    try {
      const refused = await action(form);
      if (refused) return refused;
      const c = pickCheer(done, form);
      if (c) cheer(c);
      return null;
    } catch {
      return "Impossible d'enregistrer. Réessaie dans un instant.";
    }
  }, null);
  return (
    <form action={run} className={className}>
      <fieldset disabled={pending} className="contents">
        {children}
      </fieldset>
      {error && (
        <p role="alert" className="basis-full text-sm text-red-600 dark:text-red-400">
          {error}
        </p>
      )}
    </form>
  );
}
