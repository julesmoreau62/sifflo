import { redirect } from "next/navigation";
import { AuthStage } from "@/components/AuthStage";
import { createClient } from "@/lib/supabase/server";
import { NewPasswordForm } from "./NewPasswordForm";

export const metadata = { title: "Nouveau mot de passe" };

export default async function Page() {
  // Session ouverte par le lien reçu par e-mail (ou utilisateur déjà connecté)
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) redirect("/mot-de-passe-oublie?lien=expire");

  return (
    <AuthStage eyebrow={data.user.email ?? ""} title="Nouveau mot de passe." subtitle="Au moins 8 caractères.">
      <NewPasswordForm />
    </AuthStage>
  );
}
