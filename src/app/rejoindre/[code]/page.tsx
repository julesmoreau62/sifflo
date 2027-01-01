import Link from "next/link";
import { getViewer } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getClub } from "@/lib/club";
import { AuthStage } from "@/components/AuthStage";
import { RequestLinkForm } from "./RequestLinkForm";

export const metadata = { title: "Invitation" };

/** Arrivée par le lien d'invitation d'une équipe : inscription, ou demande de rattachement pour un compte existant. */
export default async function Page({ params }: { params: Promise<{ code: string }> }) {
  const club = await getClub();
  const { code } = await params;
  const supabase = await createClient();
  const [{ data }, v] = await Promise.all([supabase.rpc("invite_team", { p_code: code }), getViewer()]);
  const team = (data as { team_id: string; team_name: string }[] | null)?.[0];
  const { data: mine } = v && team ? await supabase.from("link_requests").select("child_name").eq("team_id", team.team_id) : { data: null };

  return (
    <AuthStage back={{ href: "/", label: "Accueil" }} eyebrow={team ? `${club.name} · Invitation` : club.name} title={team ? team.team_name : "Lien expiré."}>
      {!team ? (
        <p className="text-center text-muted">Ce lien d&apos;invitation n&apos;existe pas ou a été renouvelé. Demande le nouveau lien à l&apos;éducateur de l&apos;équipe.</p>
      ) : !v ? (
        <>
          <p className="text-center text-muted">
            Tu es invité à suivre l&apos;équipe {team.team_name} dans l&apos;appli du club : convocations, matchs, covoiturage et messages de l&apos;équipe.
          </p>
          <div className="space-y-2 text-left">
            <Link href={`/inscription?invitation=${encodeURIComponent(code)}`} className="btn-primary w-full">Créer mon compte</Link>
            <Link href={`/connexion?suite=${encodeURIComponent(`/rejoindre/${code}`)}`} className="btn-ghost w-full">J&apos;ai déjà un compte</Link>
            <p className="text-center text-xs text-muted">Déjà inscrit : connecte-toi, tu reviendras ici pour nommer ton enfant.</p>
          </div>
        </>
      ) : (
        <div className="space-y-3 text-left">
          {!!mine?.length && (
            <p className="rounded-xl bg-surface px-3 py-2 text-sm">
              Demande en cours pour {mine.map((m) => m.child_name).join(", ")} : le secrétariat du club te rattache bientôt.
            </p>
          )}
          <RequestLinkForm code={code} teamName={team.team_name} />
          <Link href="/" className="btn-ghost w-full">Aller à l&apos;accueil</Link>
        </div>
      )}
    </AuthStage>
  );
}
