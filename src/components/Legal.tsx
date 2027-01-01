import Link from "next/link";
import { getClub } from "@/lib/club";
import { TZ } from "@/lib/dates";

/** Valeur de la fiche du club (clubs.legal), ou un repère visible tant qu'elle n'est pas renseignée. */
export function Fill({ value, label }: { value: string; label: string }) {
  if (value) return <>{value}</>;
  return (
    <mark className="rounded bg-accent/40 px-1 text-ink" title="À renseigner dans la fiche du club">
      [{label} à compléter]
    </mark>
  );
}

export async function ContactEmail() {
  const club = await getClub();
  const email = club.legal.contactEmail;
  if (!email) return <Fill value="" label="e-mail du club" />;
  return (
    <a href={`mailto:${email}`} className="underline">
      {email}
    </a>
  );
}

export function LegalSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="card space-y-2 text-sm leading-relaxed">
      <h2 className="h2">{title}</h2>
      {children}
    </section>
  );
}

export async function LegalFooter() {
  const club = await getClub();
  const date = new Date(`${club.legal.updatedAt}T12:00:00Z`).toLocaleDateString("fr-FR", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: TZ,
  });
  return (
    <p className="text-center text-xs text-muted">
      Mis à jour le {date} ·{" "}
      <Link href="/mentions-legales" className="underline">Mentions légales</Link> ·{" "}
      <Link href="/confidentialite" className="underline">Confidentialité</Link>
      <br />Propulsé par Sifflo
    </p>
  );
}

export function LegalLinks() {
  return (
    <p className="text-center text-xs text-muted">
      <Link href="/mentions-legales" className="underline">Mentions légales</Link> ·{" "}
      <Link href="/confidentialite" className="underline">Confidentialité</Link>
      <br />Propulsé par Sifflo
    </p>
  );
}
