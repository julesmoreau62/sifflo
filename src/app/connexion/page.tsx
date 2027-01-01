import Link from "next/link";
import { AuthStage } from "@/components/AuthStage";
import { SignInForm } from "./SignInForm";
import { LegalLinks } from "@/components/Legal";
import { FormError, Notice } from "@/components/ui-base";
import { getClub } from "@/lib/club";

export const metadata = { title: "Connexion" };

export default async function Page({ searchParams }: { searchParams: Promise<{ compte?: string; suite?: string }> }) {
  const club = await getClub();
  // Arrivée depuis le lien de confirmation de l'e-mail (src/app/auth/confirm/route.ts),
  // ou depuis une invitation (suite = page où revenir après la connexion)
  const { compte, suite } = await searchParams;
  return (
    <AuthStage back={{ href: "/", label: "Accueil" }} eyebrow={club.name} title="De retour au club." subtitle="Connecte-toi pour retrouver tes équipes.">
      {compte === "confirme" && <Notice>Adresse e-mail confirmée. Connecte-toi pour continuer.</Notice>}
      {compte === "lien" && (
        <FormError error="Ce lien a expiré ou a déjà servi. Essaie de te connecter ; si ça ne marche pas, refais l'inscription." />
      )}
      <SignInForm next={suite} />
      <p className="text-center text-sm text-muted">
        Pas encore de compte ?{" "}
        <Link href={suite?.startsWith("/rejoindre/") ? `/inscription?invitation=${encodeURIComponent(suite.slice("/rejoindre/".length))}` : "/inscription"} className="auth-link">Rejoindre l&apos;appli du club</Link>
      </p>
      <p className="text-center text-sm">
        <Link href="/matchs" className="text-muted underline underline-offset-4">Voir le calendrier sans compte</Link>
      </p>
      <div className="mt-auto"><LegalLinks /></div>
    </AuthStage>
  );
}
