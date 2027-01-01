import Link from "next/link";
import { getViewer } from "@/lib/auth";
import { Header } from "@/components/ui";
import { getClub } from "@/lib/club";
import { Icon, type IconName } from "@/components/Icon";
import { LegalLinks } from "@/components/Legal";

export const metadata = { title: "Le club" };

export default async function Page() {
  const club = await getClub();
  const v = await getViewer();
  const active = v?.profile.status === "active";
  const items: { href: string; icon: IconName; title: string; desc: string }[] = [
    { href: "/actus", icon: "news", title: "Actualités", desc: "Toute la vie du club" },
    { href: "/evenements", icon: "calendar", title: "Événements", desc: "Loto, stages, repas… inscription en ligne" },
    ...(active ? [{ href: "/benevoles", icon: "volunteer" as const, title: "Bénévoles", desc: "Buvette, table de marque, accueil" }] : []),
    { href: "/partenaires", icon: "club", title: "Partenaires", desc: "Ils soutiennent le club" },
    { href: "/stade", icon: "stadium", title: "Le stade", desc: club.stadium.name },
    ...(active ? [{ href: "/profil", icon: "user" as const, title: "Mon profil", desc: "Notifications, mes infos, mon compte" }] : []),
  ];
  return (
    <main>
      <Header title="Le club" subtitle={club.motto} />
      <div className="grid gap-3 p-4 sm:grid-cols-2 sm:gap-4 sm:p-7">
        {items.map((i) => (
          <Link key={i.href} href={i.href} className="card flex min-h-28 items-center gap-4 sm:p-5">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-club/10 text-club dark:text-accent"><Icon name={i.icon} className="h-6 w-6" /></span>
            <div className="flex-1">
              <div className="font-sport text-2xl font-semibold">{i.title}</div>
              <div className="mt-1 text-xs leading-relaxed text-muted">{i.desc}</div>
            </div>
            <Icon name="arrow" className="h-4 w-4 shrink-0 text-muted" />
          </Link>
        ))}
        {!v && (
          <Link href="/connexion" className="btn-primary w-full">
            Se connecter
          </Link>
        )}
        <div className="pt-2 sm:col-span-2">
          <LegalLinks />
        </div>
      </div>
    </main>
  );
}
