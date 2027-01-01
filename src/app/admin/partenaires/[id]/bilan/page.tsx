import Link from "next/link";
import { notFound } from "next/navigation";
import { requireBureau } from "@/lib/auth";
import { getClub } from "@/lib/club";
import { createClient } from "@/lib/supabase/server";
import { PrintButton } from "@/components/PrintButton";
import { PartnerMark, type Partner } from "@/components/PartnerCard";
import { ctr, fmtInt, monthLabel } from "@/lib/report-format";
import { periodStart, summarize, type PartnerStatRow } from "@/lib/partner-report";
import { fmtDateOnly, parisToday } from "@/lib/dates";

export const metadata = { title: "Bilan partenaire" };

/**
 * Bilan d'un partenaire du club : affichages, clics, matchs présentés. La page que le dirigeant
 * imprime (ou enregistre en PDF) et envoie à son sponsor. Chiffres de partner_stats (migration 0052).
 */
export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ periode?: string }> }) {
  await requireBureau("tresorier");
  const [{ id }, { periode }] = await Promise.all([params, searchParams]);
  const period = periode === "mois" ? "mois" : "saison";
  const club = await getClub();
  const supabase = await createClient();
  const today = parisToday();
  const from = periodStart(period, club.season, today);

  const [{ data: partner }, { data: stats, error }, { data: sponsored }, { count: members }] = await Promise.all([
    supabase.from("partners").select("*").eq("id", id).maybeSingle(),
    supabase.from("partner_stats").select("day, placement, views, clicks").eq("partner_id", id).gte("day", from).lte("day", today),
    supabase.from("match_sponsors").select("matches(id, kickoff, status)").eq("partner_id", id),
    supabase.from("club_members").select("user_id", { count: "exact", head: true }).eq("status", "active"),
  ]);
  if (!partner) notFound();
  if (error) throw new Error(error.message);
  const p = partner as Partner;
  const s = summarize((stats ?? []) as PartnerStatRow[]);
  const fromIso = `${from}T00:00:00Z`;
  const presented = ((sponsored ?? []) as unknown as { matches: { kickoff: string; status: string } | null }[])
    .map((r) => r.matches)
    .filter((m): m is { kickoff: string; status: string } => !!m && m.kickoff >= fromIso && m.status !== "cancelled");
  const played = presented.filter((m) => m.status === "played").length;
  const upcoming = presented.length - played;

  const kpis = [
    { label: "Affichages", value: fmtInt(s.views) },
    { label: "Clics vers lui", value: fmtInt(s.clicks) },
    { label: "Matchs présentés", value: fmtInt(presented.length) },
    ...(members ? [{ label: "Membres de l'appli", value: fmtInt(members) }] : []),
  ];

  return (
    <main className="mx-auto max-w-3xl space-y-6 p-4">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link href="/admin/partenaires" className="text-sm underline underline-offset-4">← Partenaires</Link>
        <div className="flex gap-2">
          <Link href={`?periode=${period === "saison" ? "mois" : "saison"}`} className="btn-ghost">
            {period === "saison" ? "30 derniers jours" : "Toute la saison"}
          </Link>
          <PrintButton />
        </div>
      </div>

      <div className="flex items-center gap-4">
        <span className="flex shrink-0 items-center justify-center rounded-xl bg-white px-2 py-1.5" style={{ width: 128, height: 56 }}>
          <PartnerMark p={p} />
        </span>
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-widest text-muted">Bilan partenaire · {club.name}</p>
          <h1 className="mt-1 font-sport text-3xl font-bold uppercase leading-tight">{p.name}</h1>
          <p className="mt-1 text-sm text-muted">
            {period === "saison" ? `Saison ${club.season}` : "30 derniers jours"} · du {fmtDateOnly(from)} au {fmtDateOnly(today)}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {kpis.map((k) => (
          <div key={k.label} className="card text-center">
            <p className="font-sport text-3xl font-bold tabular-nums">{k.value}</p>
            <p className="mt-1 text-xs font-semibold uppercase tracking-wide text-muted">{k.label}</p>
          </div>
        ))}
      </div>

      {s.views === 0 && s.clicks === 0 ? (
        <p className="card text-sm text-muted">Pas encore d&apos;affichage compté sur cette période.</p>
      ) : (
        <>
          <section className="card space-y-2 break-inside-avoid">
            <h2 className="font-semibold">Où le club l&apos;a montré</h2>
            <table className="w-full text-sm">
              <tbody className="divide-y divide-line">
                {s.placements.map((pl) => (
                  <tr key={pl.key}>
                    <td className="py-1.5">{pl.label}</td>
                    <td className="py-1.5 text-right tabular-nums">{fmtInt(pl.views)}</td>
                  </tr>
                ))}
                <tr>
                  <td className="py-1.5">Clics vers son site, ses réseaux ou l&apos;itinéraire</td>
                  <td className="py-1.5 text-right tabular-nums">{fmtInt(s.clicks)}</td>
                </tr>
              </tbody>
            </table>
          </section>

          <section className="card space-y-2 break-inside-avoid">
            <h2 className="font-semibold">Mois par mois</h2>
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-muted">
                  <th className="py-1 font-semibold">Mois</th>
                  <th className="py-1 text-right font-semibold">Affichages</th>
                  <th className="py-1 text-right font-semibold">Clics</th>
                  <th className="py-1 text-right font-semibold">Taux</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {s.months.map((m) => (
                  <tr key={m.month}>
                    <td className="py-1.5 capitalize">{monthLabel(m.month)}</td>
                    <td className="py-1.5 text-right tabular-nums">{fmtInt(m.views)}</td>
                    <td className="py-1.5 text-right tabular-nums">{fmtInt(m.clicks)}</td>
                    <td className="py-1.5 text-right tabular-nums">{ctr(m.views, m.clicks)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </>
      )}

      {presented.length > 0 && (
        <p className="card text-sm">
          <span className="font-semibold">« Match présenté par {p.name} »</span> : {played} match{played > 1 ? "s" : ""} joué{played > 1 ? "s" : ""}
          {upcoming > 0 ? `, ${upcoming} à venir` : ""} sur la période.
        </p>
      )}

      <p className="text-xs text-muted">
        Affichages de l&apos;accueil et des matchs comptés par échantillon (une page sur dix, comptée dix fois) : chiffre fiable à
        quelques pour cent près. Page des partenaires, fiche et clics comptés un par un. Aucune donnée sur les personnes : on ne
        sait pas qui a vu ni qui a cliqué. Arrêté au {fmtDateOnly(today)}.
      </p>
    </main>
  );
}
