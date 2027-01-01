"use client";

import { useActionState, useMemo, useState } from "react";
import { importRoster, type RosterImportState } from "@/actions/roster";
import { FormError, Notice } from "@/components/ui-base";
import { parseRoster, MAX_IMPORT } from "@/lib/roster-import";
import { SubmitButton } from "@/components/SubmitButton";

const fmtBirth = (d: string) => d.split("-").reverse().join("/");

export function RosterImport({ teamId }: { teamId: string }) {
  const [state, action, pending] = useActionState(importRoster, undefined);
  return (
    <details className="card py-3" open={!!state}>
      <summary className="cursor-pointer list-none font-semibold">
        Importer une liste de joueurs
      </summary>
      {/* Après un import réussi, la zone de texte repart vide. */}
      <ImportForm
        key={state?.ok}
        teamId={teamId}
        state={state}
        action={action}
        pending={pending}
      />
    </details>
  );
}

function ImportForm({
  teamId,
  state,
  action,
  pending,
}: {
  teamId: string;
  state: RosterImportState;
  action: (f: FormData) => void;
  pending: boolean;
}) {
  const [text, setText] = useState("");
  const rows = useMemo(() => parseRoster(text), [text]);
  const valid = rows.filter((r) => r.ok).length;
  const errors = rows.length - valid;

  return (
    <form action={action} className="mt-3 space-y-2 border-t border-line pt-3">
      <input type="hidden" name="team_id" value={teamId} />
      <p className="text-xs text-muted">
        Copie les colonnes depuis un tableur ou Footclubs (avec la ligne
        d&apos;en-tête si possible : Nom, Prénom, Date de naissance, N°, Poste),
        ou écris un joueur par ligne : « MARTIN Lucas 12/03/2014 ». Les
        joueurs déjà dans l&apos;équipe sont ignorés.
      </p>
      <textarea
        className="input font-mono text-xs"
        name="roster"
        rows={8}
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={
          "Nom\tPrénom\tDate de naissance\nMARTIN\tLucas\t12/03/2014\nLEROY\tEmma\t04/09/2014"
        }
      />
      {rows.length > 0 && (
        <div className="space-y-1">
          <p className="text-xs text-muted">
            Aperçu : {valid} joueur{valid > 1 ? "s" : ""} lisible
            {valid > 1 ? "s" : ""}
            {errors > 0 && (
              <span className="text-red-600">
                , {errors} ligne{errors > 1 ? "s" : ""} à corriger
              </span>
            )}
            {valid > MAX_IMPORT && (
              <span className="text-red-600">
                {" "}
                ({MAX_IMPORT} au plus par import)
              </span>
            )}
          </p>
          <ul className="max-h-64 divide-y divide-line overflow-y-auto rounded-xl border border-line text-sm">
            {rows.map((r) =>
              r.ok ? (
                <li
                  key={r.line}
                  className="flex justify-between gap-2 px-3 py-1.5"
                >
                  <span>
                    <span className="mr-2 inline-block w-5 text-right text-muted">
                      {r.player.shirt_number ?? ""}
                    </span>
                    {r.player.first_name} <b>{r.player.last_name}</b>
                  </span>
                  <span className="text-xs text-muted">
                    {r.player.birth_date
                      ? fmtBirth(r.player.birth_date)
                      : "sans date de naissance"}
                    {r.player.position ? ` · ${r.player.position}` : ""}
                  </span>
                </li>
              ) : (
                <li
                  key={r.line}
                  className="bg-red-50 px-3 py-1.5 text-red-700 dark:bg-red-950/50 dark:text-red-300"
                >
                  Ligne {r.line} ignorée : {r.error}
                  <span className="block truncate font-mono text-xs opacity-70">
                    {r.raw}
                  </span>
                </li>
              ),
            )}
          </ul>
          {rows.some((r) => r.ok && !r.player.birth_date) && (
            <p className="text-xs text-muted">
              Sans date de naissance, un joueur est traité comme mineur (nom
              abrégé pour les autres familles).
            </p>
          )}
        </div>
      )}
      <FormError error={state?.error} />
      {state?.ok && <Notice>{state.ok}</Notice>}
      <SubmitButton
        className="btn-primary w-full"
        disabled={pending || !valid || valid > MAX_IMPORT}
      >
        {pending
          ? "Import…"
          : valid
            ? `Importer ${valid} joueur${valid > 1 ? "s" : ""}`
            : "Importer"}
      </SubmitButton>
    </form>
  );
}
