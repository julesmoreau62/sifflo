"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { signUp } from "@/actions/auth";
import { FormError, Notice } from "@/components/ui-base";
import { SubmitButton } from "@/components/SubmitButton";

export function SignUpForm({ clubName, invite }: { clubName: string; invite?: { code: string; teamName: string } }) {
  const [state, action, pending] = useActionState(signUp, undefined);
  const [role, setRole] = useState("Parent");

  if (state?.ok) return <Notice>{state.ok}</Notice>;

  return (
    <form action={action} className="card space-y-3">
      {invite && (
        <>
          <input type="hidden" name="invite_code" value={invite.code} />
          <p className="rounded-xl bg-club-soft px-3 py-2 text-sm">
            Invitation de l&apos;équipe <b>{invite.teamName}</b> : ton compte sera rattaché à ton joueur par le secrétariat du club.
          </p>
        </>
      )}
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="label" htmlFor="first_name">Prénom</label>
          <input className="input" id="first_name" name="first_name" required autoComplete="given-name" />
        </div>
        <div>
          <label className="label" htmlFor="last_name">Nom</label>
          <input className="input" id="last_name" name="last_name" required autoComplete="family-name" />
        </div>
      </div>
      <div>
        <label className="label" htmlFor="email">E-mail</label>
        <input className="input" id="email" name="email" type="email" required autoComplete="email" />
      </div>
      <div>
        <label className="label" htmlFor="phone">Téléphone (facultatif)</label>
        <input className="input" id="phone" name="phone" type="tel" autoComplete="tel" />
      </div>
      <div>
        <label className="label" htmlFor="password">Mot de passe (8 caractères min.)</label>
        <input className="input" id="password" name="password" type="password" minLength={8} required autoComplete="new-password" />
      </div>
      <div>
        <label className="label" htmlFor="role">Tu es</label>
        <select className="input" id="role" name="role" value={role} onChange={(e) => setRole(e.target.value)}>
          <option>Parent</option>
          <option>Joueur ou joueuse</option>
          <option>Éducateur ou éducatrice</option>
          <option>Dirigeant ou bénévole</option>
          <option>Supporter</option>
        </select>
      </div>
      {invite && (role === "Parent" || role === "Joueur ou joueuse") ? (
        <div>
          <label className="label" htmlFor="child_name">
            {role === "Parent" ? `Prénom et nom de ton enfant en ${invite.teamName}` : "Ton prénom et nom de joueur"}
          </label>
          <input className="input" id="child_name" name="child_name" required minLength={2} maxLength={80} placeholder="ex. Lucas Martin" />
        </div>
      ) : (
        role !== "Supporter" && (
          <div>
            <label className="label" htmlFor="children">
              {role === "Parent" ? "Prénom, nom et catégorie de tes enfants" : "Ton équipe ou catégorie"}
            </label>
            <input
              className="input"
              id="children"
              name="children"
              placeholder={role === "Parent" ? "ex. Lucas Martin (U11)" : "ex. Seniors 1"}
            />
          </div>
        )
      )}
      <label className="flex items-start gap-2 text-sm text-muted">
        <input type="checkbox" name="consent" className="mt-1 shrink-0" required />
        {/* Un seul bloc de texte : sinon le lien devient une colonne à part dans la ligne flex */}
        <span>
          J&apos;accepte que le {clubName} utilise ces informations pour gérer mon compte et m&apos;envoyer les
          informations du club. Je peux supprimer mon compte à tout moment depuis l&apos;appli (
          <Link href="/confidentialite" target="_blank" className="underline">politique de confidentialité</Link>).
        </span>
      </label>
      <FormError error={state?.error} />
      <SubmitButton className="btn-primary w-full" disabled={pending}>
        {pending ? "Envoi…" : "Créer mon compte"}
      </SubmitButton>
    </form>
  );
}
