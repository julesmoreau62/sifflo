"use client";

import Link from "next/link";
import { useActionState } from "react";
import { registerToEvent } from "@/actions/events";
import { FormError, Notice } from "@/components/ui-base";
import { SubmitButton } from "@/components/SubmitButton";

export function RegisterForm({
  eventId,
  max,
  defaults,
  clubName,
}: {
  eventId: string;
  max: number;
  defaults?: { name: string; phone: string };
  clubName: string;
}) {
  const [state, action, pending] = useActionState(registerToEvent, undefined);

  if (state?.ok) {
    return (
      <div className="space-y-3">
        <Notice>C&apos;est noté, ton inscription est enregistrée. À bientôt !</Notice>
        {state.paymentUrl && (
          <a href={state.paymentUrl} target="_blank" rel="noreferrer" className="btn-accent w-full">
            Régler ma participation en ligne
          </a>
        )}
      </div>
    );
  }

  return (
    <form action={action} className="card space-y-3">
      <h2 className="h2">S&apos;inscrire</h2>
      <input type="hidden" name="event_id" value={eventId} />
      {/* Champ invisible : seuls les robots le remplissent */}
      <input type="text" name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />
      <input className="input" name="name" placeholder="Nom et prénom" required defaultValue={defaults?.name} autoComplete="name" />
      <input className="input" name="email" type="email" placeholder="E-mail" required autoComplete="email" />
      <input className="input" name="phone" type="tel" placeholder="Téléphone (facultatif)" defaultValue={defaults?.phone} autoComplete="tel" />
      <label className="flex items-center justify-between gap-3 text-sm">
        Nombre de participants
        <input className="input w-24" name="participants" type="number" min={1} max={max} defaultValue={1} required />
      </label>
      <textarea className="input" name="notes" rows={2} placeholder="Remarque (allergie, catégorie de l'enfant…)" />
      <label className="flex items-start gap-2 text-xs text-muted">
        <input type="checkbox" name="consent" className="mt-0.5" required />
        J&apos;accepte que le {clubName} utilise ces coordonnées pour l&apos;organisation de cet événement uniquement.
      </label>
      <p className="text-xs text-muted">
        Ces informations servent uniquement à l&apos;organisation de l&apos;événement par le {clubName}.{" "}
        <Link href="/confidentialite" target="_blank" className="underline">En savoir plus</Link>
      </p>
      <FormError error={state?.error} />
      <SubmitButton className="btn-primary w-full" disabled={pending}>
        {pending ? "Inscription…" : "M'inscrire"}
      </SubmitButton>
    </form>
  );
}
