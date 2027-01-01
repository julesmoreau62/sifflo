"use client";

import { useActionState } from "react";
import { saveDossiers } from "@/actions/bureau";
import { FormError, Notice } from "@/components/ui-base";
import { HEALTH_DOCS, HEALTH_LABELS, isComplete } from "@/lib/licences";
import Link from "next/link";
import { fmtDayShort } from "@/lib/dates";
import { amountInput, feeBalance, fmtEuros, type DossierRow } from "@/lib/bureau";
import { SubmitButton } from "@/components/SubmitButton";

/** Dossiers de la saison : chaque rôle ne voit modifiables que ses colonnes (la base le vérifie aussi). */
export function DossierTable({ rows, canFee, canDoc }: { rows: DossierRow[]; canFee: boolean; canDoc: boolean }) {
  const [state, action, pending] = useActionState(saveDossiers, undefined);
  // Largeur des colonnes sur grand écran, selon ce que le rôle voit
  const cols = canFee
    ? "minmax(9rem,1.4fr) 3.5rem 9.5rem 3rem 7.5rem 6.5rem 5rem minmax(0,1fr)"
    : "minmax(9rem,1.4fr) 3.5rem 10.5rem 3rem 8.5rem minmax(0,1.5fr)";
  return (
    <form action={action} className="space-y-3">
      {/* Grand écran : une ligne par joueur, colonnes alignées (voir .rows dans globals.css) ; téléphone : une fiche par joueur */}
      <ul className="rows" style={{ "--rows-cols": cols } as React.CSSProperties}>
        <li className="rows-head" aria-hidden="true">
          <span>Joueur</span>
          <span>Licence</span>
          <span>Santé</span>
          <span>Payée</span>
          <span>Versé / attendu</span>
          {canFee && (
            <>
              <span>Convenu</span>
              <span>Versements</span>
            </>
          )}
          <span>Note</span>
        </li>
        {rows.map((r) => {
          const done = isComplete(r);
          const name = `${r.first_name} ${r.last_name}`;
          const { paid, expected, left } = feeBalance(r);
          return (
            <li key={r.player_id} className={`card rows-row space-y-2.5 py-3 xl:space-y-0 xl:py-2 ${done ? "" : "max-xl:border-amber-300"}`}>
              <input type="hidden" name="ids" value={r.player_id} />
              <div className="flex items-center justify-between gap-2 xl:justify-start xl:gap-2.5">
                {/* Grand écran : l'état du dossier tient dans une pastille de couleur devant le nom */}
                <span className={`hidden h-2 w-2 shrink-0 rounded-full xl:block ${done ? "bg-green-500" : "bg-amber-500"}`} title={done ? "Dossier complet" : "Dossier incomplet"} />
                <span className="min-w-0">
                  <span className="block truncate font-semibold">{name}</span>
                  <span className="block truncate text-xs text-muted">{r.teams}{r.reminded_at ? ` · relancé le ${fmtDayShort(r.reminded_at)}` : ""}</span>
                </span>
                <span className={`chip shrink-0 xl:hidden ${done ? "bg-green-100 text-green-800" : "bg-amber-100 text-amber-800"}`}>{done ? "complet" : "incomplet"}</span>
              </div>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm xl:contents">
                <label className="flex items-center gap-2">
                  <input type="checkbox" name={`licence_${r.player_id}`} defaultChecked={r.licence_ok} disabled={!canDoc} className="h-5 w-5 accent-[var(--club-primary)]" />
                  <span className="xl:sr-only">Licence validée</span>
                </label>
                <select name={`health_${r.player_id}`} defaultValue={r.health} disabled={!canDoc} className="input w-auto py-2 text-sm xl:w-full" aria-label={`Santé de ${name}`}>
                  {HEALTH_DOCS.map((h) => (
                    <option key={h} value={h}>{HEALTH_LABELS[h]}</option>
                  ))}
                </select>
              </div>

              <div role="group" aria-label={`Cotisation de ${name}`} className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl bg-surface px-3 py-2 text-sm xl:contents">
                <label className="flex items-center gap-2 font-medium">
                  <input type="checkbox" name={`fee_${r.player_id}`} defaultChecked={r.fee_paid} disabled={!canFee} className="h-5 w-5 accent-[var(--club-primary)]" />
                  <span className="xl:sr-only">Cotisation payée</span>
                </label>
                <span className="tabular-nums text-muted xl:text-[13px] xl:leading-tight">
                  {fmtEuros(paid)}<span className="xl:hidden"> payé</span>{expected != null && <><span className="xl:hidden"> sur </span><span className="hidden xl:inline"> / </span>{fmtEuros(expected)}</>}
                  {!!left && <b className="ml-1 text-amber-800 xl:ml-0 xl:block"><span className="xl:hidden">· </span>reste {fmtEuros(left)}</b>}
                </span>
                {canFee && (
                  <>
                    <input
                      name={`due_${r.player_id}`}
                      defaultValue={amountInput(r.fee_due)}
                      inputMode="decimal"
                      placeholder="Montant convenu"
                      title="Remplace le tarif de l'équipe (aide, exonération, arrangement)"
                      aria-label={`Montant convenu pour ${name}`}
                      className="input w-36 py-2 text-sm xl:w-full"
                    />
                    <Link href={`/admin/dossiers/${r.player_id}`} className="text-link">
                      <span className="xl:hidden">Versements</span><span className="hidden xl:inline">Voir</span>{r.payments ? ` (${r.payments})` : ""} →
                    </Link>
                  </>
                )}
              </div>

              <input
                className="input py-2 text-sm"
                name={`note_${r.player_id}`}
                defaultValue={r.note ?? ""}
                maxLength={200}
                placeholder="Note (ex. aide de la mairie, dossier CAF)"
                aria-label={`Note pour ${name}`}
              />
            </li>
          );
        })}
      </ul>
      <FormError error={state?.error} />
      {state?.ok && <Notice>{state.ok}</Notice>}
      <div className="sticky bottom-24 lg:bottom-4 xl:flex xl:justify-end">
        <SubmitButton className="btn-primary w-full shadow-lg xl:w-auto xl:px-8" disabled={pending}>
          {pending ? "Enregistrement…" : "Enregistrer les dossiers"}
        </SubmitButton>
      </div>
    </form>
  );
}
