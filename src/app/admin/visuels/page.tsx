/* eslint-disable @next/next/no-img-element -- aperçus PNG générés à la volée */
import { requireStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Header, Empty } from "@/components/ui";
import { fmtDayShort } from "@/lib/dates";
import { getClub } from "@/lib/club";
import { ImageConsentList } from "@/components/ImageConsentList";

export const metadata = { title: "Visuels réseaux" };

export default async function Page() {
  const club = await getClub();
  const v = await requireStaff();
  const supabase = await createClient();
  let q = supabase
    .from("matches")
    .select("id, opponent, kickoff, score_for, score_against, teams(short_name)")
    .eq("status", "played")
    .order("kickoff", { ascending: false })
    .limit(12);
  if (!v.profile.is_admin) q = q.in("team_id", v.staffTeamIds);
  const { data: results } = await q;

  return (
    <main>
      <Header title="Visuels réseaux" subtitle="Stories 1080 × 1920 aux couleurs du club" back="/admin" />
      <div className="space-y-5 p-4">
        <ImageConsentList />
        <p className="text-sm text-muted">
          Ouvre un visuel puis appui long (téléphone) ou clic droit (ordinateur) pour l&apos;enregistrer, et publie-le sur
          Instagram, Facebook, WhatsApp ou TikTok.
        </p>

        <section className="space-y-2">
          <h2 className="h2">Programme du week-end</h2>
          <a href="/visuels/weekend" target="_blank" rel="noreferrer" className="block w-40">
            <img src="/visuels/weekend" alt="Programme du week-end" className="w-40 rounded-xl border border-line" />
          </a>
          <p className="text-xs text-muted">Au-delà de 9 matchs : ajoute ?page=2 à l&apos;adresse du visuel.</p>
        </section>

        <section className="space-y-2">
          <h2 className="h2">Résultats</h2>
          {!results?.length && <Empty>Aucun résultat pour l&apos;instant.</Empty>}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {results?.map((m) => (
              <a key={m.id} href={`/visuels/resultat/${m.id}`} target="_blank" rel="noreferrer" className="space-y-1 text-xs">
                <img
                  src={`/visuels/resultat/${m.id}`}
                  alt={`Résultat ${club.shortName} – ${m.opponent}`}
                  loading="lazy"
                  className="w-full rounded-xl border border-line"
                />
                <div className="text-muted">
                  {(m.teams as unknown as { short_name: string } | null)?.short_name} · {m.opponent} · {fmtDayShort(m.kickoff)}
                </div>
              </a>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}
