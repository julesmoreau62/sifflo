"use client";

import { useActionState, useState } from "react";
import { requestLink } from "@/actions/invitations";
import { FormError, Notice } from "@/components/ui-base";
import { SubmitButton } from "@/components/SubmitButton";

export function RequestLinkForm({ code, teamName }: { code: string; teamName: string }) {
  const [state, action, pending] = useActionState(requestLink, undefined);
  const [kind, setKind] = useState("parent");
  if (state?.ok) return <Notice>{state.ok}</Notice>;
  return (
    <form action={action} className="card space-y-3">
      <input type="hidden" name="code" value={code} />
      <fieldset className="flex gap-2">
        <legend className="label">Tu es</legend>
        {[
          ["parent", "Parent d'un joueur"],
          ["self", "Le joueur lui-même"],
        ].map(([k, l]) => (
          <label key={k} className={`chip flex-1 cursor-pointer justify-center px-3 py-2 text-sm ${kind === k ? "pill-on" : "border border-line bg-card text-muted"}`}>
            <input type="radio" name="kind" value={k} checked={kind === k} onChange={() => setKind(k)} className="sr-only" />
            {l}
          </label>
        ))}
      </fieldset>
      <div>
        <label className="label" htmlFor="child_name">{kind === "self" ? "Ton prénom et nom de joueur" : `Prénom et nom de ton enfant en ${teamName}`}</label>
        <input id="child_name" name="child_name" className="input" required minLength={2} maxLength={80} placeholder="ex. Lucas Martin" />
      </div>
      <p className="text-xs text-muted">Un enfant de plus dans une autre équipe ? Ouvre le lien de son équipe.</p>
      <FormError error={state?.error} />
      <SubmitButton className="btn-primary w-full" disabled={pending}>{pending ? "Envoi…" : "Demander le rattachement"}</SubmitButton>
    </form>
  );
}
