import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Header, Empty } from "@/components/ui";
import { Icon } from "@/components/Icon";
import { fmtDateTime, fmtDayShort, nowMs } from "@/lib/dates";
import { getClub } from "@/lib/club";
import { isComplete, type Licence } from "@/lib/licences";
import { fixtureLabel } from "@/lib/matches";
import { OFFICIAL_LABELS, OFFICIAL_ROLES, type OfficialRole } from "@/lib/officials";
import { awaitingAnswers, convocationStats, volunteerGroups, type ConvRow, type SlotRow } from "@/lib/dashboard";

export const metadata = { title: "Tableau de bord" };

const DAY = 86400e3;

function Rate({ value }: { value: number | null }) {
  if (value == null) return <span className="text-muted">—</span>;
  const color = value >= 80 ? "text-emerald-700 dark:text-emerald-400" : value >= 50 ? "text-amber-700 dark:text-amber-400" : "text-red-600";
  return <span className={`font-bold tabular-nums ${color}`}>{value} %</span>;
}

export default async function Page() {
  const club = await getClub();
  const v = await requireStaff();
  const isAdmin = v.profile.is_admin;
  const supabase = await createClient();
  const now = nowMs();
  const iso = (t: number) => new Date(t).toISOString();

  let tq = supabase.from("teams").select("id, name, short_name").order("sort_order");
  if (!isAdmin) tq = tq.in("id", v.staffTeamIds);
  const { data: teamRows } = await tq;
  const teams = teamRows ?? [];
  const teamIds = teams.map((t) => t.id);
  const short = new Map(teams.map((t) => [t.id, t.short_name]));

  // Les règles d'accès limitent d'elles-mêmes un éducateur à ses équipes
  const [convs, pending, roster, licences, slots, homeMatches] = await Promise.all([
    supabase
      .from("convocations")
      .select("matches!inner(id, team_id, kind, opponent, is_home, kickoff, status), convocation_players(response)")
      .eq("published", true)
      .gte("matches.kickoff", iso(now - 30 * DAY))
      .lte("matches.kickoff", iso(now + 14 * DAY))
      .in("matches.team_id", teamIds.length ? teamIds : ["00000000-0000-0000-0000-000000000000"])
      .neq("matches.status", "cancelled"),
    isAdmin
      ? supabase.from("club_members").select("request_note, created_at, profiles(id, first_name, last_name)").eq("status", "pending").order("created_at")
          .then(({ data }) => ({
            data: ((data ?? []) as unknown as { request_note: string | null; created_at: string; profiles: { id: string; first_name: string; last_name: string } }[])
              .map(({ profiles: p, ...m }) => ({ ...p, ...m })),
          }))
      : Promise.resolve({ data: [] }),
    teamIds.length ? supabase.from("team_players").select("team_id, player_id").in("team_id", teamIds) : Promise.resolve({ data: [] }),
    supabase.from("player_licences").select("player_id, licence_ok, fee_paid, health").eq("season", club.season),
    isAdmin
      ? supabase
          .from("volunteer_slots")
          .select("id, title, starts_at, needed, event_id, match_id, volunteer_signups(user_id), club_events(title, starts_at), matches(opponent, kind, is_home, kickoff, teams(short_name))")
          .gte("starts_at", iso(now))
          .lte("starts_at", iso(now + 60 * DAY))
          .order("starts_at")
      : Promise.resolve({ data: [] }),
    supabase
      .from("matches")
      .select("id, team_id, opponent, kind, is_home, kickoff, match_officials(role)")
      .in("team_id", teamIds.length ? teamIds : ["00000000-0000-0000-0000-000000000000"])
      .eq("is_home", true)
      .eq("kind", "match")
      .eq("status", "scheduled")
      .gte("kickoff", iso(now))
      .lte("kickoff", iso(now + 14 * DAY))
      .order("kickoff"),
  ]);

  // 1. Convocations
  type ConvData = {
    matches: { id: string; team_id: string; kind: string; opponent: string; is_home: boolean; kickoff: string };
    convocation_players: { response: "pending" | "present" | "absent" }[];
  };
  const convRows: ConvRow[] = ((convs.data ?? []) as unknown as ConvData[]).map((c) => ({
    team_id: c.matches.team_id,
    match_id: c.matches.id,
    label: `${short.get(c.matches.team_id) ?? ""} · ${fixtureLabel(c.matches, club)}`,
    kickoff: c.matches.kickoff,
    responses: c.convocation_players.map((p) => p.response),
  }));
  const upcomingStats = convocationStats(convRows.filter((r) => Date.parse(r.kickoff) > now));
  const pastStats = convocationStats(convRows.filter((r) => Date.parse(r.kickoff) <= now));
  const awaiting = awaitingAnswers(convRows, now);

  // 3. Dossiers de licence
  const licByPlayer = new Map((licences.data ?? []).map((l) => [l.player_id, l as Licence]));
  const licStats = teams.map((t) => {
    const players = (roster.data ?? []).filter((r) => r.team_id === t.id).map((r) => r.player_id);
    return { team: t, total: players.length, incomplete: players.filter((p) => !isComplete(licByPlayer.get(p))).length };
  });
  const totalIncomplete = new Set(
    (roster.data ?? []).map((r) => r.player_id).filter((p) => !isComplete(licByPlayer.get(p))),
  ).size;

  // 4. Bénévoles
  type SlotData = {
    id: string;
    title: string;
    starts_at: string;
    needed: number;
    event_id: string | null;
    match_id: string | null;
    volunteer_signups: { user_id: string }[];
    club_events: { title: string; starts_at: string } | null;
    matches: { opponent: string; kind: string; is_home: boolean; kickoff: string; teams: { short_name: string } | null } | null;
  };
  const groups = volunteerGroups(
    ((slots.data ?? []) as unknown as SlotData[]).map(
      (s): SlotRow => ({
        id: s.id,
        title: s.title,
        starts_at: s.starts_at,
        needed: s.needed,
        signed: s.volunteer_signups.length,
        group: s.club_events
          ? { key: `e-${s.event_id}`, label: s.club_events.title, date: s.club_events.starts_at }
          : s.matches
            ? { key: `m-${s.match_id}`, label: `${s.matches.teams?.short_name ?? ""} · ${fixtureLabel(s.matches, club)}`, date: s.matches.kickoff }
            : { key: `d-${s.starts_at.slice(0, 10)}`, label: `Créneaux du ${fmtDayShort(s.starts_at)}`, date: s.starts_at },
      }),
    ),
  );

  // Bonus : matchs à domicile sans arbitre ou délégué désigné
  const missingOfficials = ((homeMatches.data ?? []) as unknown as {
    id: string; team_id: string; opponent: string; kind: string; is_home: boolean; kickoff: string; match_officials: { role: OfficialRole }[];
  }[])
    .map((m) => ({ ...m, missing: OFFICIAL_ROLES.filter((r) => !m.match_officials.some((o) => o.role === r)) }))
    .filter((m) => m.missing.length);

  const pendingAccounts = (pending.data ?? []) as { id: string; first_name: string; last_name: string; request_note: string | null; created_at: string }[];
  const upcomingTotal = [...upcomingStats.values()].reduce((a, s) => ({ c: a.c + s.convoked, r: a.r + s.answered }), { c: 0, r: 0 });

  const tiles = [
    { label: "Réponses aux convocations à venir", value: upcomingTotal.c ? `${Math.round((100 * upcomingTotal.r) / upcomingTotal.c)} %` : "—", href: "#convocations" },
    ...(isAdmin ? [{ label: "Comptes en attente", value: String(pendingAccounts.length), href: "#comptes" }] : []),
    { label: `Dossiers de licence incomplets`, value: String(totalIncomplete), href: "#licences" },
    ...(isAdmin ? [{ label: "Places de bénévoles à pourvoir", value: String(groups.reduce((a, g) => a + g.missing, 0)), href: "#benevoles" }] : []),
  ];

  // Les rubriques sans rien à traiter sont regroupées en bas, une ligne chacune
  const hasLicences = licStats.some((l) => l.total > 0);
  const quiet = [
    ...(!convRows.length && !awaiting.length ? [{ id: "convocations", text: "Aucune convocation publiée sur la période." }] : []),
    ...(isAdmin && !pendingAccounts.length ? [{ id: "comptes", text: "Aucun compte en attente de validation." }] : []),
    ...(!hasLicences ? [{ id: "licences", text: "Aucun joueur dans les effectifs : pas de dossier de licence à suivre." }] : []),
    ...(isAdmin && !groups.length ? [{ id: "benevoles", text: "Aucun créneau de bénévole à venir.", href: "/admin/benevoles", link: "Gérer les créneaux" }] : []),
  ];
  const calm = new Set(quiet.map((q) => q.id));

  return (
    <main className="admin-wide">
      <Header title="Tableau de bord" subtitle={isAdmin ? "Tout le club" : "Mes équipes"} back="/admin" />
      {/* Grand écran : chiffres sur une ligne, puis les rubriques sur deux colonnes */}
      <div className="space-y-6 p-4 sm:px-7 lg:grid lg:grid-cols-2 lg:items-start lg:gap-6 lg:space-y-0">
        <div className="grid grid-cols-2 gap-2 lg:col-span-2 lg:grid-cols-4">
          {tiles.map((t) => (
            <a key={t.label} href={t.href} className="kpi">
              <div className="kpi-value">{t.value}</div>
              <div className="kpi-label">{t.label}</div>
            </a>
          ))}
        </div>

        {!calm.has("convocations") && (
        <section id="convocations" className="scroll-mt-4 space-y-2">
          <h2 className="h2">Réponses aux convocations</h2>
          <p className="text-xs text-muted">Convocations publiées : 14 prochains jours et 30 derniers jours.</p>
          {!convRows.length ? (
            <Empty>Aucune convocation publiée sur la période.</Empty>
          ) : (
            <div className="card overflow-x-auto py-2">
              <table className="w-full text-sm">
                <thead className="text-left text-xs text-muted">
                  <tr>
                    <th className="py-1 font-semibold">Équipe</th>
                    <th className="py-1 text-right font-semibold">À venir</th>
                    <th className="py-1 text-right font-semibold">En attente</th>
                    <th className="py-1 text-right font-semibold">30 derniers j.</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {teams
                    .filter((t) => upcomingStats.has(t.id) || pastStats.has(t.id))
                    .map((t) => (
                      <tr key={t.id}>
                        <td className="py-2">{t.short_name}</td>
                        <td className="py-2 text-right"><Rate value={upcomingStats.get(t.id)?.rate ?? null} /></td>
                        <td className="py-2 text-right tabular-nums">{upcomingStats.get(t.id)?.pending ?? 0}</td>
                        <td className="py-2 text-right"><Rate value={pastStats.get(t.id)?.rate ?? null} /></td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          )}
          {awaiting.length > 0 && (
            <ul className="card divide-y divide-line py-1 text-sm">
              {awaiting.map((a) => (
                <li key={a.match_id}>
                  <Link href={`/matchs/${a.match_id}#convocation`} className="flex items-center justify-between gap-2 py-2">
                    <span className="min-w-0">
                      <span className="block truncate font-semibold">{a.label}</span>
                      <span className="text-xs text-muted">{fmtDateTime(a.kickoff)}</span>
                    </span>
                    <span className="chip shrink-0 bg-amber-100 text-amber-800">{a.pending}/{a.total} sans réponse</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
        )}

        {isAdmin && !calm.has("comptes") && (
          <section id="comptes" className="scroll-mt-4 space-y-2">
            <h2 className="h2">Comptes en attente de validation ({pendingAccounts.length})</h2>
            {!pendingAccounts.length ? (
              <Empty>Aucun compte en attente.</Empty>
            ) : (
              <>
                <ul className="card divide-y divide-line py-1 text-sm">
                  {pendingAccounts.slice(0, 8).map((p) => (
                    <li key={p.id} className="py-2">
                      <div className="flex justify-between gap-2">
                        <span className="font-semibold">{p.first_name} {p.last_name}</span>
                        <span className={`text-xs ${now - Date.parse(p.created_at) > 3 * DAY ? "font-semibold text-red-600" : "text-muted"}`}>
                          depuis le {fmtDayShort(p.created_at)}
                        </span>
                      </div>
                      {p.request_note && <p className="text-xs text-muted">{p.request_note}</p>}
                    </li>
                  ))}
                </ul>
                <Link href="/admin/membres" className="btn-primary w-full">Valider les comptes</Link>
              </>
            )}
          </section>
        )}

        {hasLicences && (
        <section id="licences" className="scroll-mt-4 space-y-2">
          <h2 className="h2">Dossiers de licence {club.season}</h2>
          <ul className="card divide-y divide-line py-1 text-sm">
            {licStats.filter((l) => l.total > 0).map((l) => (
              <li key={l.team.id}>
                <Link href={`/admin/equipes/${l.team.id}/licences`} className="flex items-center justify-between gap-2 py-2">
                  <span>{l.team.short_name}</span>
                  <span className="flex items-center gap-2 tabular-nums">
                    <span className="h-1.5 w-20 overflow-hidden rounded-full bg-line">
                      <span className="block h-full bg-club dark:bg-accent" style={{ width: `${(100 * (l.total - l.incomplete)) / l.total}%` }} />
                    </span>
                    <span className={`w-24 text-right ${l.incomplete ? "text-amber-700 dark:text-amber-400" : "text-muted"}`}>
                      {l.incomplete ? `${l.incomplete} incomplet${l.incomplete > 1 ? "s" : ""}` : "complet"}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
        )}

        {isAdmin && !calm.has("benevoles") && (
          <section id="benevoles" className="scroll-mt-4 space-y-2">
            <h2 className="h2">Bénévoles · 60 prochains jours</h2>
            {!groups.length ? (
              <Empty>Aucun créneau de bénévole à venir.</Empty>
            ) : (
              <ul className="card divide-y divide-line py-1 text-sm">
                {groups.map((g) => (
                  <li key={g.key} className="py-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="min-w-0">
                        <span className="block truncate font-semibold">{g.label}</span>
                        <span className="text-xs text-muted">{fmtDayShort(g.date)} · {g.slots.map((s) => `${s.title} ${Math.min(s.signed, s.needed)}/${s.needed}`).join(" · ")}</span>
                      </span>
                      <span className={`chip shrink-0 ${g.missing ? "bg-amber-100 text-amber-800" : "bg-green-100 text-green-800"}`}>
                        {g.signed}/{g.needed}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
            <Link href="/admin/benevoles" className="btn-ghost w-full">Gérer les créneaux</Link>
          </section>
        )}

        {missingOfficials.length > 0 && (
          <section className="space-y-2">
            <h2 className="h2">Matchs à domicile sans officiels (14 j)</h2>
            <ul className="card divide-y divide-line py-1 text-sm">
              {missingOfficials.map((m) => (
                <li key={m.id}>
                  <Link href={`/admin/matchs/${m.id}`} className="block py-2">
                    <span className="block truncate font-semibold">{short.get(m.team_id)} · {fixtureLabel(m, club)}</span>
                    <span className="block text-xs text-muted">{fmtDateTime(m.kickoff)}</span>
                    <span className="mt-0.5 block text-xs text-amber-700 dark:text-amber-400">
                      {`À désigner : ${m.missing.map((r) => OFFICIAL_LABELS[r]).join(", ")}`}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        {quiet.length > 0 && (
          <section className="space-y-2">
            <h2 className="h2">Rien à signaler</h2>
            <ul className="card divide-y divide-line !py-1 text-sm text-muted">
              {quiet.map((q) => (
                <li key={q.id} id={q.id} className="flex scroll-mt-4 items-start gap-2.5 py-2.5">
                  <Icon name="check" className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>
                    {q.text}
                    {"href" in q && q.href && <> <Link href={q.href} className="font-semibold text-ink underline underline-offset-4">{q.link}</Link></>}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </main>
  );
}
