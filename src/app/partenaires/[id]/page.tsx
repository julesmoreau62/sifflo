import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getViewer } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Header, MatchCard, type MatchRow } from "@/components/ui";
import { PartnerMark, TIER_SHORT, type Partner, type PartnerPrivate } from "@/components/PartnerCard";
import { nowMs, parisToday } from "@/lib/dates";
import { countPartnerViews } from "@/lib/partner-stats";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const supabase = await createClient();
  const { data } = await supabase.from("partners").select("name").eq("id", id).maybeSingle();
  return { title: data?.name ?? "Partenaire" };
}

/** « 2026-09-01 » → « 1 septembre 2026 » (date sans heure) */
const fmtYmd = (ymd: string) => new Date(`${ymd}T12:00:00Z`).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const euros = (n: number) => n.toLocaleString("fr-FR", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const v = await getViewer();
  const admin = !!v?.profile.is_admin;
  const supabase = await createClient();

  const [{ data }, { data: sponsored }, { data: privData }] = await Promise.all([
    supabase.from("partners").select("*").eq("id", id).maybeSingle(),
    supabase
      .from("match_sponsors")
      .select("matches(id, team_id, kind, ends_at, opponent, is_home, kickoff, time_tbc, venue, competition, status, score_for, score_against, teams(short_name, name))")
      .eq("partner_id", id),
    // RLS : ne renvoie rien aux non-dirigeants
    admin ? supabase.from("partner_private").select("*").eq("partner_id", id).maybeSingle() : Promise.resolve({ data: null }),
  ]);
  if (!data) notFound();
  const p = data as Partner;
  const priv = privData as PartnerPrivate | null;
  await countPartnerViews([p.id], "fiche");
  // Liens sortants comptés au clic (bilan partenaire), puis redirection
  const tracked = (kind: string) => `/partenaires/${p.id}/lien/${kind}`;

  // Matchs à venir présentés par ce partenaire
  const since = nowMs() - 3 * 3600e3;
  const matches = ((sponsored ?? []) as unknown as { matches: MatchRow | null }[])
    .map((r) => r.matches)
    .filter((m): m is MatchRow => !!m && new Date(m.kickoff).getTime() >= since && m.status !== "cancelled")
    .sort((a, b) => a.kickoff.localeCompare(b.kickoff))
    .slice(0, 5);

  const contacts = [
    p.phone && { href: `tel:${p.phone.replace(/\s/g, "")}`, label: "Appeler", detail: p.phone },
    p.email && { href: `mailto:${p.email}`, label: "Écrire", detail: p.email },
    p.address && { href: tracked("plan"), label: "Y aller", detail: p.address, external: true },
    p.website && { href: tracked("site"), label: "Site web", detail: p.website.replace(/^https?:\/\/(www\.)?/i, "").replace(/\/$/, ""), external: true },
    p.facebook && { href: tracked("facebook"), label: "Facebook", detail: "Page Facebook", external: true },
    p.instagram && { href: tracked("instagram"), label: "Instagram", detail: "Compte Instagram", external: true },
  ].filter(Boolean) as { href: string; label: string; detail: string; external?: boolean }[];

  const today = parisToday();
  const expired = !!priv?.contract_end && priv.contract_end < today;
  const hasPriv = !!priv && [priv.contact_name, priv.contact_phone, priv.contact_email, priv.amount, priv.contract_start, priv.contract_end, priv.notes].some((x) => x !== null && x !== "");

  return (
    <main>
      <Header title={p.name} subtitle={p.activity ?? undefined} back="/partenaires" />
      <div className="space-y-4 p-4">
        <section className="card flex flex-col items-center gap-3 text-center">
          <span className="flex items-center justify-center rounded-xl bg-white px-3 py-2" style={{ width: 280, maxWidth: "100%", aspectRatio: "23 / 8" }}>
            <PartnerMark p={p} />
          </span>
          <div className="flex flex-wrap justify-center gap-2">
            <span className="chip bg-line text-ink">{TIER_SHORT[p.tier]}</span>
            {p.sponsor_of_week && <span className="chip bg-accent text-club">Sponsor de la semaine</span>}
          </div>
        </section>

        {p.member_offer && (
          <section className="card space-y-1 border-accent">
            <h2 className="h2">Offre licenciés</h2>
            <p className="text-sm whitespace-pre-line">{p.member_offer}</p>
          </section>
        )}

        {p.description && (
          <section className="card space-y-1">
            <h2 className="h2">Présentation</h2>
            <p className="text-sm whitespace-pre-line text-muted">{p.description}</p>
          </section>
        )}

        {(contacts.length > 0 || p.hours) && (
          <section className="card space-y-3">
            <h2 className="h2">Contact</h2>
            {p.hours && (
              <p className="text-sm">
                <span className="text-muted">Horaires · </span>
                <span className="whitespace-pre-line">{p.hours}</span>
              </p>
            )}
            <ul className="divide-y divide-line">
              {contacts.map((c) => (
                <li key={c.label}>
                  <a
                    href={c.href}
                    {...(c.external ? { target: "_blank", rel: "noreferrer" } : {})}
                    className="flex items-center justify-between gap-3 py-2.5 hover:text-club dark:hover:text-accent"
                  >
                    <span className="min-w-0">
                      <span className="block text-sm font-semibold">{c.label}</span>
                      <span className="block truncate text-xs text-muted">{c.detail}</span>
                    </span>
                    <span aria-hidden className="text-muted">›</span>
                  </a>
                </li>
              ))}
            </ul>
          </section>
        )}

        {matches.length > 0 && (
          <section className="space-y-2">
            <h2 className="h2">Matchs présentés</h2>
            {matches.map((m) => (
              <MatchCard key={m.id} m={m} />
            ))}
          </section>
        )}

        {admin && (
          <section className="card space-y-3 border-dashed">
            <div className="flex items-center justify-between gap-2">
              <h2 className="h2">Suivi interne</h2>
              <span className="chip bg-line text-muted">Dirigeants</span>
            </div>
            {!hasPriv && <p className="text-sm text-muted">Aucune information de suivi.</p>}
            {hasPriv && priv && (
              <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5 text-sm">
                {priv.contact_name && (
                  <>
                    <dt className="text-muted">Interlocuteur</dt>
                    <dd>
                      {priv.contact_name}
                      {priv.contact_role ? ` (${priv.contact_role})` : ""}
                    </dd>
                  </>
                )}
                {priv.contact_phone && (
                  <>
                    <dt className="text-muted">Téléphone</dt>
                    <dd>
                      <a className="underline" href={`tel:${priv.contact_phone.replace(/\s/g, "")}`}>{priv.contact_phone}</a>
                    </dd>
                  </>
                )}
                {priv.contact_email && (
                  <>
                    <dt className="text-muted">E-mail</dt>
                    <dd className="truncate">
                      <a className="underline" href={`mailto:${priv.contact_email}`}>{priv.contact_email}</a>
                    </dd>
                  </>
                )}
                {priv.amount !== null && (
                  <>
                    <dt className="text-muted">Montant</dt>
                    <dd>{euros(Number(priv.amount))} / an</dd>
                  </>
                )}
                {(priv.contract_start || priv.contract_end) && (
                  <>
                    <dt className="text-muted">Contrat</dt>
                    <dd>
                      {priv.contract_start ? `du ${fmtYmd(priv.contract_start)} ` : ""}
                      {priv.contract_end ? `au ${fmtYmd(priv.contract_end)}` : ""}
                      {expired && <span className="chip ml-2 bg-red-100 text-red-700">Échu</span>}
                    </dd>
                  </>
                )}
                {priv.notes && (
                  <>
                    <dt className="text-muted">Notes</dt>
                    <dd className="whitespace-pre-line">{priv.notes}</dd>
                  </>
                )}
              </dl>
            )}
            <Link href={`/admin/partenaires/${p.id}/bilan`} className="btn-ghost w-full">
              Bilan à envoyer au partenaire
            </Link>
            <Link href="/admin/partenaires" className="btn-ghost w-full">
              Modifier la fiche
            </Link>
          </section>
        )}
      </div>
    </main>
  );
}
