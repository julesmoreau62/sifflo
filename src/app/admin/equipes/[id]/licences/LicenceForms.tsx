"use client";

import { useActionState } from "react";
import { saveLicences, remindLicences } from "@/actions/licences";
import { FormError, Notice } from "@/components/ui-base";
import { HEALTH_DOCS, HEALTH_LABELS, isComplete, type Licence } from "@/lib/licences";
import { SubmitButton } from "@/components/SubmitButton";

type Row = { id: string; name: string; licence?: Licence & { note: string | null } };

export function LicenceTable({ teamId, rows, canEditFee }: { teamId: string; rows: Row[]; canEditFee: boolean }) {
  const [state, action, pending] = useActionState(saveLicences, undefined);
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="team_id" value={teamId} />
      {!canEditFee && <p className="text-xs text-muted">Les cotisations sont suivies par le trésorier : la case est en lecture seule.</p>}
      <ul className="space-y-2">
        {rows.map((r) => {
          const l = r.licence;
          const done = isComplete(l);
          return (
            <li key={r.id} className={`card space-y-2 py-3 ${done ? "" : "border-amber-300 dark:border-amber-700"}`}>
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold">{r.name}</span>
                <span className={`chip ${done ? "bg-green-100 text-green-800" : "bg-amber-100 text-amber-800"}`}>
                  {done ? "complet" : "incomplet"}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
                <label className="flex items-center gap-2">
                  <input type="checkbox" name={`licence_${r.id}`} defaultChecked={l?.licence_ok} className="h-5 w-5 accent-[var(--club-primary)]" />
                  Licence validée
                </label>
                <label className="flex items-center gap-2">
                  <input type="checkbox" name={`fee_${r.id}`} defaultChecked={l?.fee_paid} disabled={!canEditFee} className="h-5 w-5 accent-[var(--club-primary)]" />
                  Cotisation payée
                </label>
                <select name={`health_${r.id}`} defaultValue={l?.health ?? "missing"} className="input w-auto py-2 text-sm" aria-label={`Santé de ${r.name}`}>
                  {HEALTH_DOCS.map((h) => (
                    <option key={h} value={h}>
                      {HEALTH_LABELS[h]}
                    </option>
                  ))}
                </select>
              </div>
              <input
                className="input py-2 text-sm"
                name={`note_${r.id}`}
                defaultValue={l?.note ?? ""}
                maxLength={200}
                placeholder="Note (ex. paiement en 3 fois, chèque reçu)"
                aria-label={`Note pour ${r.name}`}
              />
            </li>
          );
        })}
      </ul>
      <FormError error={state?.error} />
      {state?.ok && <Notice>{state.ok}</Notice>}
      <SubmitButton className="btn-primary sticky bottom-24 w-full" disabled={pending}>
        {pending ? "Enregistrement…" : "Enregistrer les dossiers"}
      </SubmitButton>
    </form>
  );
}

export function RemindForm({ teamId, count }: { teamId: string; count: number }) {
  const [state, action, pending] = useActionState(remindLicences, undefined);
  return (
    <form
      action={action}
      className="card space-y-2"
      onSubmit={(e) => {
        if (!confirm(`Envoyer une notification aux familles des ${count} joueur(s) au dossier incomplet ?`)) e.preventDefault();
      }}
    >
      <input type="hidden" name="team_id" value={teamId} />
      <p className="text-sm">
        <b>{count}</b> dossier{count > 1 ? "s" : ""} incomplet{count > 1 ? "s" : ""}.
      </p>
      <p className="text-xs text-muted">
        Chaque famille reçoit une notification qui ne cite que ses enfants et les pièces manquantes. Un joueur n&apos;est
        relancé qu&apos;une fois par jour. Enregistre tes changements avant de relancer.
      </p>
      <FormError error={state?.error} />
      {state?.ok && <Notice>{state.ok}</Notice>}
      <SubmitButton className="btn-accent w-full" disabled={pending || count === 0}>
        {pending ? "Envoi…" : "Relancer les familles"}
      </SubmitButton>
    </form>
  );
}
