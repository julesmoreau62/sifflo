"use client";

import { useActionState } from "react";
import { updatePassword } from "@/actions/auth";
import { FormError } from "@/components/ui-base";
import { SubmitButton } from "@/components/SubmitButton";

export function NewPasswordForm() {
  const [state, action, pending] = useActionState(updatePassword, undefined);
  return (
    <form action={action} className="card space-y-3">
      <div>
        <label className="label" htmlFor="password">Nouveau mot de passe</label>
        <input className="input" id="password" name="password" type="password" autoComplete="new-password" minLength={8} required />
      </div>
      <div>
        <label className="label" htmlFor="confirm">Confirmer</label>
        <input className="input" id="confirm" name="confirm" type="password" autoComplete="new-password" minLength={8} required />
      </div>
      <FormError error={state?.error} />
      <SubmitButton className="btn-primary w-full" disabled={pending}>
        {pending ? "Enregistrement…" : "Enregistrer et me connecter"}
      </SubmitButton>
    </form>
  );
}
