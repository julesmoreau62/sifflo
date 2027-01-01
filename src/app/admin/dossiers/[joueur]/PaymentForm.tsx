"use client";

import { useActionState, useState } from "react";
import { addPayment } from "@/actions/bureau";
import { FormError, Notice } from "@/components/ui-base";
import { amountInput, FEE_METHODS } from "@/lib/bureau";
import { SubmitButton } from "@/components/SubmitButton";

/** Un versement à la fois ; pour un paiement en trois chèques, trois versements avec leur date d'encaissement. */
export function PaymentForm({ playerId, suggested }: { playerId: string; suggested?: number }) {
  const [state, action, pending] = useActionState(addPayment, undefined);
  const [method, setMethod] = useState("cheque");
  return (
    <form action={action} className="card space-y-3" key={state?.ok}>
      <input type="hidden" name="player_id" value={playerId} />
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="label" htmlFor="amount">Montant (€)</label>
          <input id="amount" name="amount" className="input" inputMode="decimal" required defaultValue={suggested ? amountInput(suggested) : ""} />
        </div>
        <div>
          <label className="label" htmlFor="method">Mode</label>
          <select id="method" name="method" className="input" value={method} onChange={(e) => setMethod(e.target.value)}>
            {Object.entries(FEE_METHODS).map(([k, l]) => (
              <option key={k} value={k}>{l}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="paid_on">Reçu le</label>
          <input id="paid_on" name="paid_on" type="date" className="input" />
        </div>
        {method === "cheque" && (
          <div>
            <label className="label" htmlFor="cash_on">À encaisser le</label>
            <input id="cash_on" name="cash_on" type="date" className="input" />
          </div>
        )}
      </div>
      <input name="note" className="input" maxLength={200} placeholder="Note (ex. chèque n° 1234567, banque)" aria-label="Note" />
      <p className="text-xs text-muted">
        Paiement en plusieurs fois : un versement par chèque, avec sa date d&apos;encaissement. La cotisation passe à « payée » quand le total atteint l&apos;attendu.
      </p>
      <FormError error={state?.error} />
      {state?.ok && <Notice>{state.ok}</Notice>}
      <SubmitButton className="btn-primary w-full" disabled={pending}>{pending ? "Enregistrement…" : "Ajouter le versement"}</SubmitButton>
    </form>
  );
}
