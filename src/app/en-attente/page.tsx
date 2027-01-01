import Link from "next/link";
import { redirect } from "next/navigation";
import { getViewer } from "@/lib/auth";
import { joinClub, signOut } from "@/actions/auth";
import { AuthStage } from "@/components/AuthStage";
import { getClub } from "@/lib/club";
import { SubmitButton } from "@/components/SubmitButton";
import { PushToggle } from "@/components/PushToggle";

export default async function Page() {
  const club = await getClub();
  const v = await getViewer();
  if (!v) redirect("/connexion");
  if (v.profile.status === "active") redirect("/");
  const rejected = v.profile.status === "rejected";
  if (v.profile.status === "none") {
    return (
      <AuthStage eyebrow={club.name} title="Rejoindre le club.">
        <p className="text-center text-muted">
          Bonjour {v.profile.first_name} ! Ton compte existe déjà, mais tu n&apos;es pas encore membre de ce club. Un dirigeant validera ta demande.
        </p>
        <form action={joinClub}>
          <SubmitButton className="btn-primary w-full">Demander à rejoindre le club</SubmitButton>
        </form>
        <form action={signOut}>
          <SubmitButton className="btn-ghost w-full">Se déconnecter</SubmitButton>
        </form>
      </AuthStage>
    );
  }

  return (
    <AuthStage eyebrow={club.name} title={rejected ? "Accès refusé." : "Compte en attente."}>
      <p className="text-center text-muted">
        {rejected
          ? `Ta demande n'a pas été acceptée. Contacte un dirigeant du ${club.name} si c'est une erreur.`
          : `Merci ${v.profile.first_name} ! Un dirigeant du club doit valider ton compte et le rattacher à tes équipes.`}
      </p>
      {!rejected && (
        <ol className="wait-steps" aria-label="Où en est ma demande">
          <li data-state="done"><span aria-hidden="true">✓</span><div><b>Demande envoyée</b><small>Ton compte est créé</small></div></li>
          <li data-state="current"><span aria-hidden="true" /><div><b>Validation par un dirigeant</b><small>Un dirigeant vérifie chaque compte à la main</small></div></li>
          <li><span aria-hidden="true" /><div><b>Rattachement à tes équipes</b><small>Convocations, messages et agenda s&apos;ouvrent</small></div></li>
        </ol>
      )}
      {!rejected && (
        <section className="card space-y-2">
          <PushToggle intro="Active les notifications pour être prévenu dès que ton compte est validé." />
        </section>
      )}
      {!rejected && (
        <section className="card space-y-2 text-left">
          <h2 className="text-sm font-semibold">En attendant</h2>
          <p className="text-sm text-muted">Le calendrier et les actualités du club sont déjà ouverts à tous.</p>
          <div className="grid grid-cols-2 gap-2">
            <Link href="/matchs" className="btn-ghost">Calendrier</Link>
            <Link href="/actus" className="btn-ghost">Actualités</Link>
          </div>
          <p className="text-xs text-muted">Ça traîne ? Parles-en à l&apos;éducateur de ton équipe ou à un dirigeant : il valide les comptes depuis l&apos;appli.</p>
        </section>
      )}
      <form action={signOut}>
        <SubmitButton className="btn-ghost w-full">Se déconnecter</SubmitButton>
      </form>
    </AuthStage>
  );
}
