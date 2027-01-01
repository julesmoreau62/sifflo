"use client";

import { useState } from "react";
import { ActionForm } from "@/components/ActionForm";
import { SubmitButton } from "@/components/SubmitButton";
import { ConfirmButton } from "@/components/ConfirmButton";
import { checkinGoal, deleteGoal, setGoalAchieved } from "@/actions/progression";

/** Note de 1 à 5 en pastilles (boutons radio). */
export function RatingInput({ name, labels, defaultValue }: { name: string; labels: string[]; defaultValue?: number | null }) {
  return (
    <div className="flex gap-1.5" role="radiogroup">
      {[1, 2, 3, 4, 5].map((n) => (
        <label key={n} className="flex-1 cursor-pointer" title={labels[n]}>
          <input type="radio" name={name} value={n} defaultChecked={defaultValue === n} className="peer sr-only" required />
          <span className="block rounded-xl border border-line py-1.5 text-center text-sm font-semibold peer-checked:border-transparent peer-checked:bg-club peer-checked:text-white">
            {n}
          </span>
        </label>
      ))}
    </div>
  );
}

/**
 * Pied de la carte d'un objectif : une seule ligne alignée (« Faire le point » à gauche,
 * « Atteint » et « Supprimer » à droite), le formulaire de note s'ouvrant en dessous.
 */
export function GoalActions({ goalId, achieved, teamId }: { goalId: string; achieved: boolean; teamId?: string }) {
  const [open, setOpen] = useState(false);
  const team = teamId ? <input type="hidden" name="team_id" value={teamId} /> : null;
  return (
    <div className="mt-2">
      <div className="flex items-center justify-between gap-3">
        {!achieved ? (
          <button type="button" className="text-link" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
            {open ? "Fermer" : "Faire le point"}
          </button>
        ) : (
          <span />
        )}
        <div className="flex items-center gap-4">
          <form action={setGoalAchieved}>
            <input type="hidden" name="goal_id" value={goalId} />
            <input type="hidden" name="done" value={achieved ? "0" : "1"} />
            {team}
            <SubmitButton className="text-link">{achieved ? "Reprendre" : "Atteint 🎉"}</SubmitButton>
          </form>
          <form action={deleteGoal}>
            <input type="hidden" name="goal_id" value={goalId} />
            {team}
            <ConfirmButton className="text-link !text-red-600" message="Supprimer cet objectif ?">
              Supprimer
            </ConfirmButton>
          </form>
        </div>
      </div>
      {open && !achieved && (
        <ActionForm action={checkinGoal} className="mt-2 space-y-2 border-t border-line pt-3">
          <input type="hidden" name="goal_id" value={goalId} />
          {team}
          <p className="text-xs text-muted">Où en est cet objectif ? 1 = pas encore, 5 = maîtrisé.</p>
          <RatingInput name="rating" labels={["", "Pas encore", "Un peu", "À moitié", "Presque", "Maîtrisé"]} />
          <input className="input" name="comment" maxLength={300} placeholder="Un mot (facultatif)" />
          <SubmitButton className="btn-ghost w-full text-sm">Enregistrer le point</SubmitButton>
        </ActionForm>
      )}
    </div>
  );
}
