"use client";

import { useActionState } from "react";
import { addAbsence } from "@/actions/absences";
import { FormError, Notice } from "@/components/ui-base";
import { SubmitButton } from "@/components/SubmitButton";

export function AbsenceForm({ players, today }: { players: { id: string; name: string }[]; today: string }) {
  const [state, action, pending] = useActionState(addAbsence, undefined);
  return (
    <form action={action} className="card space-y-3" key={state?.ok}>
      <h2 className="h2">Prévenir d&apos;une absence</h2>
      {players.length > 1 ? (
        <fieldset>
          <legend className="label">Qui sera absent ?</legend>
          <div className="flex flex-wrap gap-2">
            {players.map((p) => (
              <label key={p.id} className="btn-ghost cursor-pointer has-[:checked]:border-club has-[:checked]:bg-club-soft">
                <input type="checkbox" name="player_id" value={p.id} className="h-5 w-5 accent-[var(--club-primary)]" />
                {p.name}
              </label>
            ))}
          </div>
        </fieldset>
      ) : (
        <input type="hidden" name="player_id" value={players[0].id} />
      )}
      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="label" htmlFor="starts_on">Du</label>
          <input className="input" type="date" id="starts_on" name="starts_on" min={today} defaultValue={today} required />
        </div>
        <div>
          <label className="label" htmlFor="ends_on">Au (inclus)</label>
          <input className="input" type="date" id="ends_on" name="ends_on" min={today} />
        </div>
      </div>
      <div>
        <label className="label" htmlFor="reason">Motif (facultatif)</label>
        <input className="input" id="reason" name="reason" maxLength={120} placeholder="Vacances, blessure, mariage…" />
        <p className="mt-1 text-xs text-muted">Visible de toi et de l&apos;encadrement uniquement. Inutile de donner des détails médicaux.</p>
      </div>
      <FormError error={state?.error} />
      {state?.ok && <Notice>{state.ok}</Notice>}
      <SubmitButton className="btn-primary w-full" disabled={pending}>
        {pending ? "Enregistrement…" : "Enregistrer l'absence"}
      </SubmitButton>
    </form>
  );
}
