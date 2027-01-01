"use client";

import { useActionState } from "react";
import { attachHelloAsso, disconnectHelloAsso, saveHelloAsso, syncHelloAssoNow } from "@/actions/helloasso";
import { FormError, Notice } from "@/components/ui-base";
import { SubmitButton } from "@/components/SubmitButton";

type Settings = { org: string; form: string; clientId: string; connected: boolean };

/** Organisation, formulaire et clés d'API du compte HelloAsso du club. */
export function HelloAssoSettingsForm({ s }: { s: Settings }) {
  const [state, action, pending] = useActionState(saveHelloAsso, undefined);
  const [off, disconnect, leaving] = useActionState(disconnectHelloAsso, undefined);
  return (
    <div className="card max-w-2xl space-y-3">
      <form action={action} className="space-y-3">
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="org_slug">Organisation</label>
            <input id="org_slug" name="org_slug" className="input" required defaultValue={s.org} placeholder="as-exempleville" />
          </div>
          <div>
            <label className="label" htmlFor="form_slug">Formulaire d&apos;adhésion</label>
            <input id="form_slug" name="form_slug" className="input" defaultValue={s.form} placeholder="adhesion-2026-2027" />
          </div>
          <div>
            <label className="label" htmlFor="client_id">Identifiant client (clientId)</label>
            <input id="client_id" name="client_id" className="input" required defaultValue={s.clientId} autoComplete="off" />
          </div>
          <div>
            <label className="label" htmlFor="client_secret">Clé secrète (clientSecret)</label>
            <input
              id="client_secret"
              name="client_secret"
              type="password"
              className="input"
              required={!s.connected}
              autoComplete="new-password"
              placeholder={s.connected ? "Enregistrée : laisse vide pour la garder" : ""}
            />
          </div>
        </div>
        <p className="text-xs text-muted">
          Les deux noms se lisent dans l&apos;adresse de ton formulaire : helloasso.com/associations/<b>organisation</b>/adhesions/<b>formulaire</b>.
          Sans formulaire, toutes les adhésions de l&apos;organisation sont reprises. Les clés se créent dans HelloAsso, menu
          Mon compte › Intégrations et API. La clé secrète n&apos;est plus jamais affichée une fois enregistrée.
        </p>
        <FormError error={state?.error} />
        {state?.ok && <Notice>{state.ok}</Notice>}
        <SubmitButton className="btn-primary" disabled={pending}>{pending ? "Enregistrement…" : "Enregistrer"}</SubmitButton>
      </form>
      {s.connected && (
        <form action={disconnect} onSubmit={(e) => { if (!confirm("Délier le compte HelloAsso ? Les versements déjà importés restent.")) e.preventDefault(); }}>
          <FormError error={off?.error} />
          {off?.ok && <Notice>{off.ok}</Notice>}
          <SubmitButton className="text-link text-sm" disabled={leaving}>Délier le compte</SubmitButton>
        </form>
      )}
    </div>
  );
}

export function HelloAssoSyncButton() {
  const [state, action, pending] = useActionState(syncHelloAssoNow, undefined);
  return (
    <form action={action} className="space-y-2">
      <SubmitButton className="btn-primary" disabled={pending}>{pending ? "Synchronisation…" : "Synchroniser maintenant"}</SubmitButton>
      <FormError error={state?.error} />
      {state?.ok && <Notice>{state.ok}</Notice>}
    </form>
  );
}

/** Rattacher un paiement dont l'adhérent n'a pas été reconnu. */
export function AttachForm({ paymentId, itemId, players }: { paymentId: number; itemId: number; players: { id: string; name: string }[] }) {
  const [state, action, pending] = useActionState(attachHelloAsso, undefined);
  return (
    <form action={action} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="payment_id" value={paymentId} />
      <input type="hidden" name="item_id" value={itemId} />
      <select name="player_id" className="input min-w-0 flex-1" defaultValue="" aria-label="Joueur">
        <option value="" disabled>Choisir le joueur…</option>
        {players.map((p) => (
          <option key={p.id} value={p.id}>{p.name}</option>
        ))}
      </select>
      <SubmitButton className="btn-primary" disabled={pending}>Rattacher</SubmitButton>
      <FormError error={state?.error} />
    </form>
  );
}
