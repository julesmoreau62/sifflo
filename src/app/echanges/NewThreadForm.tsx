"use client";

import { useActionState } from "react";
import { openThread } from "@/actions/threads";
import { FormError } from "@/components/ui-base";
import { SubmitButton } from "@/components/SubmitButton";

/** Nouvel échange : joueur concerné (et son équipe), objet, message. */
export function NewThreadForm({ targets, defaultTarget }: { targets: { value: string; label: string }[]; defaultTarget?: string }) {
  const [state, action, pending] = useActionState(openThread, undefined);
  return (
    <form action={action} className="card space-y-3">
      <h2 className="h2">Nouveau message</h2>
      <select name="about" className="input" defaultValue={defaultTarget ?? targets[0]?.value} aria-label="Joueur concerné" required>
        {targets.map((t) => (
          <option key={t.value} value={t.value}>
            {t.label}
          </option>
        ))}
      </select>
      <input className="input" name="subject" maxLength={120} placeholder="Objet (ex. retard samedi)" required />
      <textarea className="input min-h-28" name="body" maxLength={2000} placeholder="Ton message" required />
      <FormError error={state?.error} />
      <SubmitButton className="btn-primary w-full" disabled={pending}>
        {pending ? "Envoi…" : "Envoyer"}
      </SubmitButton>
    </form>
  );
}
