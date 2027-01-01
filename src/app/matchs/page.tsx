import Link from "next/link";
import { getViewer, myTeamIds } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Header, MatchCard, Empty, type MatchRow } from "@/components/ui";
import { fmtDay, fmtTime } from "@/lib/dates";
import { convocationNotes, myTrainings, type CalendarTraining } from "@/lib/calendar-personal";
import { CalendarSubscribe } from "@/components/CalendarSubscribe";
import { matchList, matchListTeams, MATCH_LIST_LIMIT } from "@/lib/match-list";

export const metadata = { title: "Matchs" };

export default async function Page({ searchParams }: { searchParams: Promise<{ equipe?: string; vue?: string }> }) {
  const { equipe, vue = "avenir" } = await searchParams;
  const v = await getViewer();
  const mine = myTeamIds(v);
  const filter = equipe ?? (mine.length ? "miennes" : "tout");
  const supabase = await createClient();

  // Équipes et matchs partagés entre visiteurs (src/lib/match-list.ts) : la base n'est relue
  // que si un match a changé. Un match commencé il y a moins de 3 h reste dans « À venir ».
  const [teams, matches]: [{ id: string; short_name: string }[], MatchRow[]] = await Promise.all([
    matchListTeams(supabase),
    matchList({
      vue: vue === "resultats" ? "resultats" : "avenir",
      teamIds: filter === "tout" ? null : filter === "miennes" ? mine : [filter],
    }, supabase),
  ]);

  // À venir, « Mes équipes » : l'état de mes convocations sur chaque match, et les entraînements
  const upcoming = vue !== "resultats";
  const [notes, trainings] = await Promise.all([
    upcoming ? convocationNotes(v, matches) : Promise.resolve(new Map()),
    upcoming && filter === "miennes" ? myTrainings(v) : Promise.resolve([] as CalendarTraining[]),
  ]);
  // Les entraînements ne dépassent pas le dernier match affiché (liste coupée plus loin)
  const lastKickoff = matches.at(-1)?.kickoff;
  type Item = { at: string; match?: MatchRow; training?: CalendarTraining };
  const items: Item[] = [
    ...matches.map((m) => ({ at: m.kickoff, match: m })),
    ...trainings.filter((t) => !lastKickoff || matches.length < MATCH_LIST_LIMIT || t.starts_at <= lastKickoff).map((t) => ({ at: t.starts_at, training: t })),
  ].sort((a, b) => a.at.localeCompare(b.at));

  // Regroupement par jour
  const groups = new Map<string, Item[]>();
  for (const it of items) {
    const k = fmtDay(it.at);
    groups.set(k, [...(groups.get(k) ?? []), it]);
  }

  const qs = (o: Record<string, string>) => "?" + new URLSearchParams({ equipe: filter, vue, ...o }).toString();
  const chip = (active: boolean) =>
    `chip min-h-10 shrink-0 justify-center px-3 py-2 text-xs ${active ? "pill-on" : "border border-line bg-card text-muted hover:border-club/40"}`;

  return (
    <main>
      <Header title="Matchs" subtitle="Le calendrier, les scores et les prochains défis." />
      <div className="space-y-5 p-4 sm:p-7">
        <div className="grid grid-cols-2 rounded-xl border border-line bg-card p-1 text-sm font-semibold">
          <Link href={qs({ vue: "avenir" })} aria-current={vue !== "resultats" ? "page" : undefined} className={`rounded-lg py-3 text-center ${vue !== "resultats" ? "pill-on" : "text-muted"}`}>
            À venir
          </Link>
          <Link href={qs({ vue: "resultats" })} aria-current={vue === "resultats" ? "page" : undefined} className={`rounded-lg py-3 text-center ${vue === "resultats" ? "pill-on" : "text-muted"}`}>
            Résultats
          </Link>
        </div>
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4">
          {v && mine.length > 0 && (
            <Link href={qs({ equipe: "miennes" })} className={chip(filter === "miennes")}>
              Mes équipes
            </Link>
          )}
          <Link href={qs({ equipe: "tout" })} className={chip(filter === "tout")}>
            Tout le club
          </Link>
          {teams?.map((t) => (
            <Link key={t.id} href={qs({ equipe: t.id })} className={chip(filter === t.id)}>
              {t.short_name}
            </Link>
          ))}
        </div>

        <CalendarSubscribe path={filter !== "tout" && filter !== "miennes" ? `/calendrier/${filter}.ics` : "/calendrier/club.ics"} label="S'abonner au calendrier" />

        {!items.length && <Empty>Aucun match {vue === "resultats" ? "joué" : "prévu"} pour ce filtre.</Empty>}
        {[...groups].map(([day, ms]) => (
          <section key={day} className="space-y-2">
            <h2 className="h2 first-letter:uppercase">{day}</h2>
            <div className="grid gap-3">{ms.map((it) => it.match ? (
              <MatchCard key={it.match.id} m={it.match} note={notes.get(it.match.id)} morph />
            ) : it.training && (
              <Link key={it.training.id} href={`/entrainements/${it.training.id}`} className="card flex items-center justify-between gap-3 py-3">
                <span className="min-w-0">
                  <span className="eyebrow block text-muted">{it.training.team} · Entraînement</span>
                  <span className={`mt-1 block font-semibold ${it.training.cancelled ? "line-through text-muted" : ""}`}>
                    {fmtTime(it.training.starts_at)}–{fmtTime(it.training.ends_at)}{it.training.place ? ` · ${it.training.place}` : ""}
                  </span>
                  {it.training.cancelled && <span className="text-xs font-semibold text-red-600">Séance annulée</span>}
                </span>
                <span aria-hidden="true" className="text-muted">›</span>
              </Link>
            ))}</div>
          </section>
        ))}
      </div>
    </main>
  );
}
