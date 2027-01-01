import Link from "next/link";
import { getViewer, myTeamIds } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Header, Empty } from "@/components/ui";
import { fmtDayShort, fmtTime, nowMs } from "@/lib/dates";
import { isPlateau } from "@/lib/matches";
import { sharedRead, must } from "@/lib/public-cache";

export const metadata = { title: "Équipes" };

type Team = { id: string; name: string; short_name: string; category: string | null };
type NextMatch = { team_id: string; opponent: string; kickoff: string; time_tbc: boolean; is_home: boolean; kind: string | null };

const GROUPS = ["Seniors", "Jeunes", "École de foot", "Autres équipes"] as const;

/** Rubrique d'une équipe : seniors, jeunes (U12 et plus), école de foot (jusqu'aux U11), ou le reste (vétérans, loisirs…). */
function groupOf(t: Team): (typeof GROUPS)[number] {
  const label = `${t.short_name} ${t.category ?? ""}`;
  const u = /U\s?(\d{1,2})/i.exec(label);
  if (u) return Number(u[1]) <= 11 ? "École de foot" : "Jeunes";
  return /seniors?/i.test(label) ? "Seniors" : "Autres équipes";
}

export default async function Page() {
  const v = await getViewer();
  const mine = new Set(myTeamIds(v));
  const supabase = await createClient();
  const now = nowMs();
  // Équipes et prochains matchs : partagés 60 s entre les visiteurs (src/lib/public-cache.ts)
  const { data, upcoming } = await sharedRead("equipes", 60, supabase, async (db) => {
    const [teams, matches] = await Promise.all([
      db.from("teams").select("id, name, short_name, category").order("sort_order").order("name"),
      // Prochain match de chaque équipe (dans les deux mois) : le premier de la liste pour chacune
      db.from("matches").select("team_id, opponent, kickoff, time_tbc, is_home, kind")
        .eq("status", "scheduled").gte("kickoff", new Date(now).toISOString()).lte("kickoff", new Date(now + 60 * 864e5).toISOString())
        .order("kickoff").limit(500),
    ]);
    return { data: must(teams, "Équipes"), upcoming: must(matches, "Prochains matchs") };
  });
  const teams = (data ?? []) as Team[];
  const next = new Map<string, NextMatch>();
  for (const m of (upcoming ?? []) as NextMatch[]) if (!next.has(m.team_id)) next.set(m.team_id, m);

  const sections = [
    { title: "Mes équipes", teams: teams.filter((t) => mine.has(t.id)) },
    ...GROUPS.map((g) => ({ title: g as string, teams: teams.filter((t) => !mine.has(t.id) && groupOf(t) === g) })),
  ].filter((s) => s.teams.length);

  return (
    <main>
      <Header title="Équipes" subtitle="De l'école de foot aux vétérans" />
      <div className="space-y-6 p-4 sm:p-7">
        {!teams.length && <Empty>Aucune équipe pour l&apos;instant.</Empty>}
        {sections.map((s) => (
          <section key={s.title}>
            <h2 className="h2">{s.title}</h2>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
              {s.teams.map((t) => <TeamTile key={t.id} team={t} mine={mine.has(t.id)} next={next.get(t.id)} />)}
            </div>
          </section>
        ))}
      </div>
    </main>
  );
}

/** Maillot vu de dos, en filigrane de la carte. */
function Jersey() {
  return (
    <svg aria-hidden="true" viewBox="0 0 100 100" className="team-tile-jersey" fill="currentColor">
      <path d="M33 6 14 15 3 37l15 7 5-9v59h54V35l5 9 15-7-11-22-19-9c-3 7-9 11-17 11S36 13 33 6Z" />
    </svg>
  );
}

function TeamTile({ team: t, mine, next }: { team: Team; mine: boolean; next?: NextMatch }) {
  // Pas de sous-titre qui répète le sigle (« U18 » / « U18 ») : la catégorie ou la rubrique à la place
  const label = t.name.trim() !== t.short_name.trim() ? t.name : t.category && t.category.trim() !== t.short_name.trim() ? t.category : groupOf(t);
  return (
    <Link href={`/equipes/${t.id}`} className="team-tile">
      <Jersey />
      {mine && <span className="team-tile-mine">Mon équipe</span>}
      <span className="team-tile-label">{label}</span>
      <span className="team-tile-name">{t.short_name}</span>
      <span className="team-tile-next">
        {next ? (
          <>
            <span className="block truncate first-letter:uppercase">{fmtDayShort(next.kickoff)}{next.time_tbc ? "" : ` · ${fmtTime(next.kickoff)}`}</span>
            <span className="block truncate font-semibold text-white">
              {isPlateau(next) ? (next.is_home ? "Plateau à domicile" : "Plateau") : `${next.is_home ? "vs" : "à"} ${next.opponent}`}
            </span>
          </>
        ) : <span className="block truncate">Pas de match prévu</span>}
      </span>
    </Link>
  );
}
