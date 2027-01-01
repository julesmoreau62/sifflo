import Link from "next/link";
import { requireGestion, isTreasurer, isSecretary } from "@/lib/auth";
import { Header } from "@/components/ui";
import { Icon } from "@/components/Icon";
import { getGestionCounts } from "@/lib/gestion";
import { adminMenu, accessLabel, type AdminEntry } from "@/lib/admin-menu";

export const metadata = { title: "Espace dirigeant" };

type Entry = AdminEntry & { badge?: string };

export default async function Page() {
  const v = await requireGestion();
  const isAdmin = v.profile.is_admin;
  const access = { admin: isAdmin, educator: v.staffTeamIds.length > 0, treasurer: isTreasurer(v), secretary: isSecretary(v) };

  // Ce qui attend une action : comptes à valider, scores des deux dernières semaines à saisir
  const { toScore, pending: count, requests } = await getGestionCounts();

  // Une action en attente remplace la description de la rubrique
  const badges: Record<string, string | undefined> = {
    "/admin/matchs": toScore ? `${toScore} score${toScore > 1 ? "s" : ""} à saisir` : undefined,
    "/admin/membres": count || requests ? [count && `${count} en attente`, requests && `${requests} rattachement${requests > 1 ? "s" : ""}`].filter(Boolean).join(" · ") : undefined,
  };
  // Grand écran : ce qui attend une action, en chiffres, au-dessus des rubriques
  const todo = [
    ...(isAdmin || access.educator ? [{ label: "Scores à saisir", value: toScore, href: "/admin/matchs" }] : []),
    ...(access.secretary
      ? [
          { label: "Comptes à valider", value: count, href: "/admin/membres?filtre=pending" },
          { label: "Demandes de rattachement", value: requests, href: "/admin/membres" },
        ]
      : []),
  ];
  const groups: { title: string; entries: Entry[] }[] = adminMenu(access).map((g) => ({
    ...g,
    entries: g.entries.map((e) => ({ ...e, badge: badges[e.href] })),
  }));

  return (
    <main className="admin-wide">
      <Header title={isAdmin ? "Espace dirigeant" : "Gérer"} subtitle={accessLabel(access)} />
      {todo.length > 0 && (
        <section className="hidden lg:block" aria-label="À traiter">
          <h2 className="h2">À traiter</h2>
          <div className="grid grid-cols-4 gap-3">
            {todo.map((t) => (
              <Link key={t.label} href={t.href} className={t.value ? "kpi kpi-alert" : "kpi"}>
                <div className="kpi-value">{t.value}</div>
                <div className="kpi-label">{t.label}</div>
              </Link>
            ))}
          </div>
        </section>
      )}
      <div className="admin-menu">
        {groups.map((g) => (
          <section key={g.title}>
            <h2 className="h2">{g.title}</h2>
            <ul className="card divide-y divide-line !py-1">
              {g.entries.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="flex min-h-16 items-center gap-3 py-2.5">
                    <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-club/10 text-club dark:text-accent">
                      <Icon name={l.icon} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold">{l.title}</span>
                      {/* Une action en attente remplace la description : c'est elle qu'il faut lire */}
                      {l.badge ? (
                        <span className="chip mt-1 bg-accent" style={{ color: "var(--club-deep)" }}>{l.badge}</span>
                      ) : (
                        <span className="block text-sm leading-snug text-muted">{l.desc}</span>
                      )}
                    </span>
                    <Icon name="arrow" className="h-4 w-4 shrink-0 text-muted" />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </main>
  );
}
