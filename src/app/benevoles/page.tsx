import Link from "next/link";
import { requireActive } from "@/lib/auth";
import { Header } from "@/components/ui";
import { VolunteerSlots } from "@/components/VolunteerSlots";

export const metadata = { title: "Bénévoles" };

export default async function Page() {
  const v = await requireActive();
  return (
    <main>
      <Header title="Bénévoles" subtitle="Buvette, table de marque, arbitre de touche, accueil…" back="/club" />
      <div className="space-y-4 p-4">
        <p className="text-sm text-muted">Un rappel t&apos;est envoyé la veille à 18 h. Merci de faire vivre le club !</p>
        {v.profile.is_admin && (
          <Link href="/admin/benevoles" className="btn-accent w-full">
            + Créer des créneaux
          </Link>
        )}
        <VolunteerSlots viewerId={v.profile.id} admin={v.profile.is_admin} />
      </div>
    </main>
  );
}
