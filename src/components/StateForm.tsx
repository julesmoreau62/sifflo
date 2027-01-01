"use client";

import { useActionState } from "react";
import type { FormState } from "@/actions/auth";
import { FormError, Notice } from "@/components/ui-base";

/** Formulaire branché sur une action qui renvoie { ok } ou { error }, avec confirmation facultative. */
export function StateForm({
  action,
  confirmMessage,
  className,
  children,
}: {
  action: (state: FormState, form: FormData) => Promise<FormState>;
  confirmMessage?: string;
  className?: string;
  children: React.ReactNode;
}) {
  const [state, run, pending] = useActionState(action, undefined);
  return (
    <form
      action={run}
      className={className}
      onSubmit={(e) => {
        if (confirmMessage && !confirm(confirmMessage)) e.preventDefault();
      }}
    >
      <fieldset disabled={pending} className="contents">
        {children}
      </fieldset>
      <FormError error={state?.error} />
      {state?.ok && <Notice>{state.ok}</Notice>}
    </form>
  );
}
