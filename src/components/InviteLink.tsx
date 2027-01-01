"use client";

import { useActionState, useState, useSyncExternalStore } from "react";

const noop = () => () => {};
import { getInviteCode } from "@/actions/invitations";
import { SubmitButton } from "@/components/SubmitButton";

/** Lien d'invitation d'une équipe, à envoyer aux familles (groupe WhatsApp, e-mail, affiche). */
export function InviteLink({ teamId, teamName, initialCode }: { teamId: string; teamName: string; initialCode: string | null }) {
  const [state, action, pending] = useActionState(getInviteCode, initialCode ? { code: initialCode } : undefined);
  const [copied, setCopied] = useState(false);
  // Adresse du club telle que la famille l'ouvrira (lue dans le navigateur, vide au rendu serveur)
  const origin = useSyncExternalStore(noop, () => window.location.origin, () => "");
  const url = state?.code ? `${origin}/rejoindre/${state.code}` : null;

  return (
    <div className="space-y-2">
      {url ? (
        <>
          <div className="flex gap-2">
            <input readOnly value={url} className="input min-w-0 flex-1 py-2 font-mono text-xs" aria-label={`Lien d'invitation ${teamName}`} onFocus={(e) => e.target.select()} />
            <button
              type="button"
              className="btn-primary shrink-0"
              onClick={async () => {
                const text = `Rejoignez l'équipe ${teamName} sur l'appli du club : ${url}`;
                if (navigator.share) {
                  await navigator.share({ title: teamName, text, url }).catch(() => {});
                } else {
                  await navigator.clipboard.writeText(url);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 2000);
                }
              }}
            >
              {copied ? "Copié" : "Partager"}
            </button>
          </div>
          <form
            action={action}
            onSubmit={(e) => {
              if (!confirm("Renouveler le lien ? L'ancien ne fonctionnera plus.")) e.preventDefault();
            }}
          >
            <input type="hidden" name="team_id" value={teamId} />
            <input type="hidden" name="renew" value="1" />
            <SubmitButton className="text-xs text-muted underline" disabled={pending}>Renouveler le lien</SubmitButton>
          </form>
        </>
      ) : (
        <form action={action}>
          <input type="hidden" name="team_id" value={teamId} />
          <SubmitButton className="btn-ghost w-full" disabled={pending}>{pending ? "Création…" : "Créer le lien d'invitation"}</SubmitButton>
        </form>
      )}
      {state?.error && <p className="text-sm text-red-700">{state.error}</p>}
    </div>
  );
}
