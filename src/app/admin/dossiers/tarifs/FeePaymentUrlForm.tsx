"use client";

import { useActionState } from "react";
import { saveFeePaymentUrl } from "@/actions/licence-claims";
import { FormError, Notice } from "@/components/ui-base";
import { SubmitButton } from "@/components/SubmitButton";

/** Lien de paiement en ligne de la cotisation (HelloAsso…), montré aux familles qui ont un reste dû. */
export function FeePaymentUrlForm({ url }: { url: string }) {
  const [state, action, pending] = useActionState(saveFeePaymentUrl, undefined);
  return (
    <form action={action} className="card max-w-2xl space-y-2">
      <label htmlFor="fee_payment_url" className="block font-semibold">
        Paiement en ligne de la cotisation
      </label>
      <p className="text-xs text-muted">
        Lien de ton formulaire d&apos;adhésion HelloAsso (ou autre). Les familles qui ont un reste dû le voient dans leur profil ; avec HelloAsso,
        l&apos;import automatique (lien ci-dessous) enregistre leur versement ; sinon, saisis-le « en ligne » dans la fiche du joueur. Laisse vide pour le retirer.
      </p>
      <input id="fee_payment_url" name="fee_payment_url" type="url" defaultValue={url} placeholder="https://www.helloasso.com/…" className="input" />
      <FormError error={state?.error} />
      {state?.ok && <Notice>{state.ok}</Notice>}
      <SubmitButton className="btn-primary" disabled={pending}>
        Enregistrer le lien
      </SubmitButton>
    </form>
  );
}
