"use client";

import { useActionState, useState } from "react";
import { addLedgerEntry } from "@/actions/ledger";
import { FormError, Notice } from "@/components/ui-base";
import { LEDGER_CATEGORIES, LEDGER_METHODS, type LedgerDirection } from "@/lib/ledger";
import { SubmitButton } from "@/components/SubmitButton";

/** Nouvelle écriture du livre (React vide le formulaire une fois l'action terminée). */
export function LedgerForm({ today }: { today: string }) {
  const [state, action, pending] = useActionState(addLedgerEntry, undefined);
  const [direction, setDirection] = useState<LedgerDirection>("depense");
  return (
    <form action={action} className="card space-y-3">
      <input type="hidden" name="direction" value={direction} />
      <div className="grid grid-cols-2 gap-2" role="group" aria-label="Sens de l'écriture">
        {(["depense", "recette"] as const).map((d) => (
          <button key={d} type="button" onClick={() => setDirection(d)} aria-pressed={direction === d} className={direction === d ? "btn-primary" : "btn-ghost"}>
            {d === "depense" ? "Dépense" : "Recette"}
          </button>
        ))}
      </div>
      <div>
        <label className="label" htmlFor="ledger_label">Libellé</label>
        <input id="ledger_label" name="label" className="input" maxLength={120} required placeholder={direction === "depense" ? "ex. Arbitre S1 – Voisins" : "ex. Buvette du tournoi U11"} />
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="label" htmlFor="ledger_amount">Montant (€)</label>
          <input id="ledger_amount" name="amount" className="input" inputMode="decimal" required placeholder="45,50" />
        </div>
        <div>
          <label className="label" htmlFor="ledger_date">Date</label>
          <input id="ledger_date" name="entry_date" type="date" className="input" defaultValue={today} required />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="label" htmlFor="ledger_category">Catégorie</label>
          <select id="ledger_category" name="category" className="input" defaultValue="" required>
            <option value="" disabled>Choisir…</option>
            {Object.entries(LEDGER_CATEGORIES).map(([k, l]) => (
              <option key={k} value={k}>{l}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="ledger_method">Mode</label>
          <select id="ledger_method" name="method" className="input" defaultValue="">
            <option value="">Non précisé</option>
            {Object.entries(LEDGER_METHODS).map(([k, l]) => (
              <option key={k} value={k}>{l}</option>
            ))}
          </select>
        </div>
      </div>
      <div>
        <label className="label" htmlFor="ledger_note">Note (facultatif)</label>
        <input id="ledger_note" name="note" className="input" maxLength={200} placeholder="ex. facture n° 2026-041" />
      </div>
      <FormError error={state?.error} />
      {state?.ok && <Notice>{state.ok}</Notice>}
      <SubmitButton className="btn-primary w-full" disabled={pending}>
        {pending ? "Enregistrement…" : direction === "depense" ? "Enregistrer la dépense" : "Enregistrer la recette"}
      </SubmitButton>
    </form>
  );
}
