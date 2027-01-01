import Link from "next/link";
import { AuthStage } from "@/components/AuthStage";
import { SignUpForm } from "./SignUpForm";
import { getClub } from "@/lib/club";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Rejoindre le club" };

export default async function Page({ searchParams }: { searchParams: Promise<{ invitation?: string }> }) {
  const club = await getClub();
  // Arrivée par le lien d'invitation d'une équipe : l'équipe est affichée et la demande de rattachement part avec le compte
  const { invitation } = await searchParams;
  let invite: { code: string; teamName: string } | undefined;
  if (invitation) {
    const supabase = await createClient();
    const { data } = await supabase.rpc("invite_team", { p_code: invitation });
    const t = (data as { team_name: string }[] | null)?.[0];
    if (t) invite = { code: invitation, teamName: t.team_name };
  }
  return (
    <AuthStage compact back={{ href: "/connexion", label: "Connexion" }} eyebrow={club.name} title="Rejoindre l'appli." subtitle="Un dirigeant valide chaque compte avant l'accès.">
      <SignUpForm clubName={club.name} invite={invite} />
      <p className="text-center text-sm text-muted">
        Déjà inscrit ?{" "}
        <Link href="/connexion" className="auth-link">Se connecter</Link>
      </p>
    </AuthStage>
  );
}
