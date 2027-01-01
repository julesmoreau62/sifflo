"use client";

import { useActionState, useEffect } from "react";
import { cheer } from "@/lib/celebrate";
import { votePoll } from "@/actions/polls";
import { FormError, Notice } from "@/components/ui-base";
import { SubmitButton } from "@/components/SubmitButton";

export function VoteForm({
  pollId,
  options,
  multiple,
  allowComment,
  myComment,
  answered,
}: {
  pollId: string;
  options: { id: string; label: string; mine: boolean }[];
  multiple: boolean;
  allowComment: boolean;
  myComment: string | null;
  answered: boolean;
}) {
  const [state, action, pending] = useActionState(votePoll, undefined);
  // Réponse enregistrée : bulle de confirmation (points seulement à la première réponse)
  useEffect(() => {
    if (state?.ok) cheer({ title: answered ? "Réponse modifiée" : "Réponse enregistrée", detail: "Modifiable tant que le sondage est ouvert" });
  }, [state, answered]);
  return (
    <form action={action} className="card space-y-3">
      <input type="hidden" name="poll_id" value={pollId} />
      <p className="text-xs text-muted">{multiple ? "Plusieurs choix possibles." : "Un seul choix."}</p>
      <div className="space-y-1">
        {options.map((o) => (
          <label key={o.id} className="flex items-center gap-3 rounded-xl px-1 py-2 text-sm hover:bg-surface">
            <input
              type={multiple ? "checkbox" : "radio"}
              name="option"
              value={o.id}
              defaultChecked={o.mine}
              required={!multiple}
              className="h-5 w-5 accent-[var(--club-primary)]"
            />
            {o.label}
          </label>
        ))}
      </div>
      {allowComment && (
        <input className="input" name="comment" maxLength={200} defaultValue={myComment ?? ""} placeholder="Précision (ex. Lucas : M, Emma : 10 ans)" />
      )}
      <FormError error={state?.error} />
      {state?.ok && <Notice>{state.ok}</Notice>}
      <SubmitButton className="btn-primary w-full" disabled={pending}>
        {pending ? "Enregistrement…" : answered ? "Modifier ma réponse" : "Répondre"}
      </SubmitButton>
    </form>
  );
}
