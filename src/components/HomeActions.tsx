"use client";

import { useActionState } from "react";
import { respondConvocation } from "@/actions/matches";
import { signUpSlot } from "@/actions/volunteers";
import { SubmitButton } from "@/components/SubmitButton";
import { cheer, pickCheer, responseCheer, type CheerChoice } from "@/lib/celebrate";

function useHomeAction(action: (form: FormData) => Promise<void>, done?: CheerChoice) {
  return useActionState(async (_error: string | null, form: FormData) => {
    try {
      await action(form);
      const c = pickCheer(done, form);
      if (c) cheer(c);
      return null;
    } catch (error) {
      return error instanceof Error ? error.message : "Impossible d'enregistrer. Réessaie dans un instant.";
    }
  }, null);
}

export function ConvocationResponse({ matchId, convocationId, playerId }: {
  matchId: string; convocationId: string; playerId: string;
}) {
  // Carte « à confirmer » : c'est la première réponse, elle rapporte ses points
  const [error, action, pending] = useHomeAction(respondConvocation, responseCheer(10));
  return (
    <form action={action} className="space-y-2">
      <input type="hidden" name="match_id" value={matchId} />
      <input type="hidden" name="convocation_id" value={convocationId} />
      <input type="hidden" name="player_id" value={playerId} />
      <div className="grid grid-cols-2 gap-2">
        <SubmitButton name="response" value="present" className="btn-primary" disabled={pending}>✓ Présent</SubmitButton>
        <SubmitButton name="response" value="absent" className="btn-ghost" disabled={pending}>Absent</SubmitButton>
      </div>
      {pending && <p role="status" className="text-xs text-muted">Enregistrement…</p>}
      {error && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{error}</p>}
    </form>
  );
}

export function VolunteerSignup({ slotId }: { slotId: string }) {
  const [error, action, pending] = useHomeAction(signUpSlot, { title: "Merci pour le coup de main !", detail: "Rappel la veille", xp: 10 });
  return (
    <form action={action} className="space-y-2">
      <input type="hidden" name="slot_id" value={slotId} />
      <SubmitButton className="btn-primary w-full" disabled={pending}>{pending ? "Inscription…" : "Je prends ce créneau"}</SubmitButton>
      {error && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{error}</p>}
    </form>
  );
}
