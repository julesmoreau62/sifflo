"use client";

import { signOut, deleteMyAccount } from "@/actions/auth";
import { ConfirmButton } from "@/components/ConfirmButton";
import { purgeOfflinePages } from "@/components/RegisterSW";
import { unsubscribeDevice } from "@/components/PushToggle";
import { SubmitButton } from "@/components/SubmitButton";

/**
 * Déconnexion et suppression de compte : vident aussi les pages gardées pour l'utilisation sans réseau.
 * La déconnexion désinscrit aussi l'appareil des notifications du compte.
 */
export function SignOutForms() {
  return (
    <>
      <form
        action={signOut}
        onSubmit={() => {
          purgeOfflinePages();
          unsubscribeDevice();
        }}
      >
        <SubmitButton className="btn-ghost w-full">Se déconnecter</SubmitButton>
      </form>

      <form action={deleteMyAccount} onSubmit={purgeOfflinePages}>
        <ConfirmButton
          className="w-full text-center text-sm text-red-600 underline"
          message="Supprimer définitivement ton compte et tes données ? Cette action est irréversible."
        >
          Supprimer mon compte
        </ConfirmButton>
      </form>
    </>
  );
}
