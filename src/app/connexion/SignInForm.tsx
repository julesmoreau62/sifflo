"use client";

import Link from "next/link";
import { useActionState } from "react";
import { signIn } from "@/actions/auth";
import { FormError } from "@/components/ui-base";
import { SubmitButton } from "@/components/SubmitButton";

export function SignInForm({ next }: { next?: string }) {
  const [state, action, pending] = useActionState(signIn, undefined);
  return (
    <form action={action} className="card space-y-3">
      {/* Page où revenir après la connexion (vérifiée par l'action) */}
      {next && <input type="hidden" name="suite" value={next} />}
      <div>
        <label className="label" htmlFor="email">E-mail</label>
        <input className="input" id="email" name="email" type="email" autoComplete="email" required />
      </div>
      <div>
        <div className="flex items-baseline justify-between">
          <label className="label" htmlFor="password">Mot de passe</label>
          <Link href="/mot-de-passe-oublie" className="text-xs text-muted underline">Mot de passe oublié ?</Link>
        </div>
        <input className="input" id="password" name="password" type="password" autoComplete="current-password" required />
      </div>
      <FormError error={state?.error} />
      <SubmitButton className="btn-primary w-full" disabled={pending}>
        {pending ? "Connexion…" : "Se connecter"}
      </SubmitButton>
    </form>
  );
}
