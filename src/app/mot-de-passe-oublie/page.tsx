import Link from "next/link";
import { FormError } from "@/components/ui";
import { AuthStage } from "@/components/AuthStage";
import { ResetRequestForm } from "./ResetRequestForm";

export const metadata = { title: "Mot de passe oublié" };

export default async function Page({ searchParams }: { searchParams: Promise<{ lien?: string }> }) {
  const { lien } = await searchParams;
  return (
    <AuthStage back={{ href: "/connexion", label: "Connexion" }} eyebrow="Mot de passe oublié" title="Pas de panique." subtitle="Indique ton e-mail : tu recevras un lien pour choisir un nouveau mot de passe.">
      {lien === "expire" && (
        <FormError error="Ce lien a expiré ou a déjà servi. Refais une demande ci-dessous." />
      )}
      <ResetRequestForm />
      <p className="text-center text-sm">
        <Link href="/connexion" className="text-muted underline underline-offset-4">Retour à la connexion</Link>
      </p>
    </AuthStage>
  );
}
