import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getClub } from "@/lib/club";
import { Header, Empty } from "@/components/ui";
import { fmtDateOnly, isoToParisLocal, parisLocalToISO, parisToday } from "@/lib/dates";
import { isPlateau, PLATEAU_DEFAULT_MS } from "@/lib/matches";
import { addDays, findConflicts, mondayOf, placeKey, places, plannedFromSlots, weekDays, type Booking, type Slot } from "@/lib/planning";

export const metadata = { title: "Planning des terrains" };

const DAYS = ["Lun.", "Mar.", "Mer.", "Jeu.", "Ven.", "Sam.", "Dim."];
const isDay = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s);
const short = (t: unknown) => (t as { short_name: string } | null)?.short_name ?? "";

export default async function Page({ searchParams }: { searchParams: Promise<{ semaine?: string }> }) {
  const club = await getClub();
  await requireStaff();
  const { semaine = "" } = await searchParams;
  const today = parisToday();
  const monday = mondayOf(isDay(semaine) ? semaine : today);
  const days = weekDays(monday);
  const from = parisLocalToISO(`${monday}T00:00`);
  const to = parisLocalToISO(`${addDays(monday, 7)}T00:00`);

  const supabase = await createClient();
  const [{ data: trainings }, { data: slots }, { data: matches }] = await Promise.all([
    supabase.from("trainings").select("id, team_id, starts_at, ends_at, place, cancelled, teams(short_name)").gte("starts_at", from).lt("starts_at", to),
    supabase.from("training_slots").select("id, team_id, weekday, start_time, end_time, place, teams(short_name)"),
    supabase
      .from("matches")
      .select("id, team_id, kind, opponent, kickoff, ends_at, time_tbc, venue, status, teams(short_name)")
      .eq("is_home", true)
      .in("status", ["scheduled", "live", "played"])
      .gte("kickoff", from)
      .lt("kickoff", to),
  ]);

  const local = (iso: string) => isoToParisLocal(iso);
  const taken = new Set((trainings ?? []).map((t) => `${t.team_id}|${local(t.starts_at).slice(0, 10)}|${local(t.starts_at).slice(11, 16)}`));
  const bookings: Booking[] = [
    ...(trainings ?? [])
      .filter((t) => !t.cancelled)
      .map((t) => ({
        id: t.id,
        kind: "training" as const,
        team: short(t.teams),
        label: "Entraînement",
        place: t.place ?? "",
        day: local(t.starts_at).slice(0, 10),
        start: local(t.starts_at).slice(11, 16),
        end: local(t.ends_at).slice(11, 16),
        href: `/entrainements/${t.id}`,
      })),
    ...plannedFromSlots(((slots ?? []) as unknown as (Omit<Slot, "team"> & { teams: unknown })[]).map((s) => ({ ...s, team: short(s.teams) })), days, taken, today),
    ...(matches ?? []).map((m) => {
      // Sans heure de fin : deux heures (échauffement et match)
      const end = m.ends_at ?? new Date(Date.parse(m.kickoff) + PLATEAU_DEFAULT_MS).toISOString();
      const sameDay = local(end).slice(0, 10) === local(m.kickoff).slice(0, 10);
      return {
        id: m.id,
        kind: isPlateau(m) ? ("plateau" as const) : ("match" as const),
        team: short(m.teams),
        label: isPlateau(m) ? "Plateau" : `Match · ${m.opponent}`,
        // Un match à domicile sans lieu saisi se joue au stade du club
        place: m.venue || club.stadium.name || "",
        day: local(m.kickoff).slice(0, 10),
        start: local(m.kickoff).slice(11, 16),
        end: sameDay ? local(end).slice(11, 16) : "23:59",
        href: `/matchs/${m.id}`,
        tbc: m.time_tbc,
      };
    }),
  ].sort((a, b) => a.start.localeCompare(b.start));

  const { ids: clashing, pairs } = findConflicts(bookings);
  const rows = places(bookings);
  const tiles = [
    { label: "Créneaux de la semaine", value: bookings.length },
    { label: "Terrains utilisés", value: rows.filter((p) => p.key).length },
    { label: "Matchs à domicile", value: bookings.filter((b) => b.kind !== "training").length },
    { label: "Conflits", value: pairs.length, alert: pairs.length > 0 },
  ];
  const week = (d: string) => `?semaine=${d}`;

  return (
    <main className="admin-wide">
      <Header
        title="Planning des terrains"
        subtitle={`Semaine du ${fmtDateOnly(monday)} au ${fmtDateOnly(days[6])}`}
        back="/admin"
        actions={
          <nav aria-label="Semaines" className="flex flex-wrap gap-2">
            <Link href={week(addDays(monday, -7))} className="btn-ghost">← Précédente</Link>
            {monday !== mondayOf(today) && <Link href="/admin/planning" className="btn-ghost">Cette semaine</Link>}
            <Link href={week(addDays(monday, 7))} className="btn-ghost">Suivante →</Link>
          </nav>
        }
      />
      <div className="space-y-5 p-4 sm:px-7">
        <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
          {tiles.map((t) => (
            <div key={t.label} className={t.alert ? "kpi border-red-300" : "kpi"}>
              <div className={`kpi-value ${t.alert ? "text-red-600" : ""}`}>{t.value}</div>
              <div className="kpi-label">{t.label}</div>
            </div>
          ))}
        </div>

        {pairs.length > 0 && (
          <section className="space-y-2">
            <h2 className="h2">Conflits à régler</h2>
            <ul className="card divide-y divide-line !py-1 text-sm">
              {pairs.map(([a, b]) => (
                <li key={`${a.id}-${b.id}`} className="py-2.5">
                  <span className="font-semibold">{a.place}</span> · {fmtDateOnly(a.day)} :{" "}
                  <span className="text-red-600">{a.team} ({a.start}–{a.end}) et {b.team} ({b.start}–{b.end})</span> se chevauchent.
                </li>
              ))}
            </ul>
          </section>
        )}

        {!bookings.length ? (
          <Empty>Aucun entraînement ni match à domicile cette semaine. Les créneaux se règlent dans la fiche de chaque équipe.</Empty>
        ) : (
          <div className="card overflow-x-auto !p-0">
            <table className="data-table min-w-[56rem] table-fixed">
              <thead>
                <tr>
                  <th className="w-40">Terrain</th>
                  {days.map((d, i) => (
                    <th key={d} className={d === today ? "text-ink" : ""}>
                      {DAYS[i]} {Number(d.slice(8))}
                      {d === today && <span className="ml-1.5 inline-block h-1.5 w-1.5 rounded-full bg-accent align-middle" aria-label="Aujourd'hui" />}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((p) => (
                  <tr key={p.key} className="align-top hover:!bg-transparent">
                    <td className="font-semibold">{p.name || <span className="font-normal text-muted">Lieu non précisé</span>}</td>
                    {days.map((d) => (
                      <td key={d} className="!px-1.5">
                        <ul className="space-y-1">
                          {bookings
                            .filter((b) => b.day === d && placeKey(b.place) === p.key)
                            .map((b) => {
                              const clash = clashing.has(b.id);
                              const tone = clash
                                ? "border-red-300 bg-red-50 text-red-800"
                                : b.kind === "training"
                                  ? b.planned ? "border-dashed border-line bg-card text-muted" : "border-line bg-surface"
                                  : "border-transparent bg-club/10 text-club";
                              const body = (
                                <>
                                  <span className="block font-bold tabular-nums">{b.tbc ? "À conf." : `${b.start}–${b.end}`}</span>
                                  <span className="block truncate font-semibold">{b.team}</span>
                                  <span className="block truncate opacity-80">{b.label}{b.planned ? " (prévu)" : ""}</span>
                                </>
                              );
                              return (
                                <li key={b.id}>
                                  {b.href ? (
                                    <Link href={b.href} className={`block rounded-lg border px-2 py-1.5 text-[11px] leading-tight ${tone}`} title={clash ? "En conflit avec un autre créneau" : undefined}>{body}</Link>
                                  ) : (
                                    <div className={`rounded-lg border px-2 py-1.5 text-[11px] leading-tight ${tone}`}>{body}</div>
                                  )}
                                </li>
                              );
                            })}
                        </ul>
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="text-xs text-muted">
          Entraînements (ceux en pointillés sont prévus par un créneau hebdomadaire et pas encore créés) et matchs à domicile. Deux créneaux sont en conflit
          quand ils se chevauchent le même jour sur un terrain du même nom : écris les lieux de la même façon dans les créneaux et les matchs.
        </p>
      </div>
    </main>
  );
}
