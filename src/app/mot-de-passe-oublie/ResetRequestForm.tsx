"use client";

import { useActionState } from "react";
import { requestPasswordReset } from "@/actions/auth";
import { FormError, Notice } from "@/components/ui-base";
import { SubmitButton } from "@/components/SubmitButton";

export function ResetRequestForm() {
  const [state, action, pending] = useActionState(requestPasswordReset, undefined);
  if (state?.ok) return <Notice>{state.ok}</Notice>;
  return (
    <form action={action} className="card space-y-3">
      <div>
        <label className="label" htmlFor="email">E-mail</label>
        <input className="input" id="email" name="email" type="email" autoComplete="email" required />
      </div>
      <FormError error={state?.error} />
      <SubmitButton className="btn-primary w-full" disabled={pending}>
        {pending ? "Envoi…" : "Recevoir le lien"}
      </SubmitButton>
    </form>
  );
}
