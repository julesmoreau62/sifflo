"use client";

import { useActionState } from "react";
import { saveFeeRates } from "@/actions/bureau";
import { FormError, Notice } from "@/components/ui-base";
import { amountInput } from "@/lib/bureau";
import { SubmitButton } from "@/components/SubmitButton";

type Team = { id: string; name: string; short_name: string; category: string | null; fee_amount: number | string | null };

export function FeeRatesForm({ teams, siblingDiscount }: { teams: Team[]; siblingDiscount: number | string }) {
  const [state, action, pending] = useActionState(saveFeeRates, undefined);
  return (
    <form action={action} className="max-w-2xl space-y-4">
      <ul className="card divide-y divide-line !py-1">
        {teams.map((t) => (
          <li key={t.id} className="flex items-center justify-between gap-3 py-2.5">
            <input type="hidden" name="team_ids" value={t.id} />
            <label htmlFor={`rate_${t.id}`} className="min-w-0">
              <span className="block font-semibold">{t.short_name}</span>
              <span className="text-xs text-muted">{t.name}{t.category ? ` · ${t.category}` : ""}</span>
            </label>
            <span className="flex items-center gap-2">
              <input id={`rate_${t.id}`} name={`rate_${t.id}`} defaultValue={amountInput(t.fee_amount)} inputMode="decimal" placeholder="—" className="input w-28 py-2 text-right" />
              <span className="text-sm text-muted">€</span>
            </span>
          </li>
        ))}
      </ul>
      <div className="card flex items-center justify-between gap-3">
        <label htmlFor="sibling_discount" className="min-w-0">
          <span className="block font-semibold">Réduction fratrie</span>
          <span className="text-xs text-muted">Retirée du tarif à partir du 2e enfant</span>
        </label>
        <span className="flex items-center gap-2">
          <input id="sibling_discount" name="sibling_discount" defaultValue={amountInput(siblingDiscount)} inputMode="decimal" placeholder="0" className="input w-28 py-2 text-right" />
          <span className="text-sm text-muted">€</span>
        </span>
      </div>
      <FormError error={state?.error} />
      {state?.ok && <Notice>{state.ok}</Notice>}
      <SubmitButton className="btn-primary w-full" disabled={pending}>{pending ? "Enregistrement…" : "Enregistrer les tarifs"}</SubmitButton>
    </form>
  );
}
