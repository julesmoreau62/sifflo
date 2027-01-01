import Link from "next/link";
import { notFound } from "next/navigation";
import { getViewer, canManageTeam } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Header, StatusChip, TeamBadge, MorphMatch } from "@/components/ui";
import { fmtDay, fmtTime } from "@/lib/dates";
import { getClub } from "@/lib/club";
import { respondConvocation } from "@/actions/matches";
import { AutoRefresh } from "@/components/live/AutoRefresh";
import { liveVersion, publicLiveVersion } from "@/lib/live-version";
import { LiveClock } from "@/components/live/LiveClock";
import { LiveControls } from "@/components/live/LiveControls";
import { ScrollToHash } from "@/components/ScrollToHash";
import { GoalReactions } from "@/components/live/GoalReactions";
import { isClubGoal, type ReactionCount } from "@/lib/reactions";
import { Motm } from "@/components/Motm";
import { Prediction } from "@/components/Prediction";
import { Carpool } from "@/components/Carpool";
import { MatchDuties } from "@/components/MatchDuties";
import { Icon } from "@/components/Icon";
import { liveLabel, EVENT_ICON, EVENT_LABEL, type LiveState } from "@/lib/live";
import { nowMs } from "@/lib/dates";
import { isPlateau } from "@/lib/matches";
import { LiveSubs } from "@/components/live/LiveSubs";
import { loadMatchSubs } from "@/lib/sport-data";
import { tracksFairPlay } from "@/lib/lineup";
import { matchSponsors } from "@/lib/sponsor";
import { countPartnerViews } from "@/lib/partner-stats";
import { MatchSponsor } from "@/components/MatchSponsor";
import { OFFICIAL_LABELS, OFFICIAL_ROLES, type OfficialRole } from "@/lib/officials";
import { SubmitButton } from "@/components/SubmitButton";
import { ActionForm } from "@/components/ActionForm";
import { MatchTabs } from "@/components/MatchTabs";
import { responseCheer } from "@/lib/celebrate";
import { sharedRead, must } from "@/lib/public-cache";
import type { SupabaseClient } from "@supabase/supabase-js";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** Ligne du match (avec son équipe) et chronologie publique ; lève une erreur si une lecture échoue. */
async function readMatch(db: SupabaseClient, id: string) {
  if (!UUID.test(id)) return { match: null, timeline: [] };
  const [match, timeline] = await Promise.all([
    db.from("matches").select("*, teams(id, name, short_name, category, half_minutes)").eq("id", id).maybeSingle(),
    db.rpc("match_timeline", { p_match: id }),
  ]);
  return { match: must(match, "Match"), timeline: must(timeline, "Chronologie") as unknown[] | null };
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const club = await getClub();
  const { id } = await params;
  const supabase = await createClient();
  const v = await getViewer();
  // Match et chronologie : lisibles par tous dans le club, donc partagés entre les visiteurs (src/lib/public-cache.ts).
  // La clé contient l'empreinte publique du match (src/lib/live-version.ts : ligne du match, buts, cartons,
  // changements) : un but change la clé, et une seule lecture par club sert tous les spectateurs qui rechargent.
  const publicVersion = UUID.test(id) ? await publicLiveVersion([id]) : "aucun";
  const shared = await sharedRead(`match/${id}/${publicVersion}`, 300, supabase, (db) => readMatch(db, id));
  if (!shared.match) notFound();
  const staff = canManageTeam(v, shared.match.team_id);
  // Encadrement : relu avec sa session, sans attendre l'empreinte partagée (voit tout de suite sa saisie)
  const { match: m, timeline } = staff ? await readMatch(supabase, id) : shared;
  if (!m) notFound();

  const active = v?.profile.status === "active";

  // Convocation (la RLS ne la renvoie qu'aux membres de l'équipe)
  const { data: conv } = active
    ? await supabase.from("convocations").select("*").eq("match_id", id).maybeSingle()
    : { data: null };
  let responses: { player_id: string; response: "pending" | "present" | "absent"; responded_by: string | null }[] = [];
  let roster: { player_id: string; display_name: string; shirt_number: number | null; is_mine: boolean }[] = [];
  if (conv) {
    const [r1, r2] = await Promise.all([
      supabase.from("convocation_players").select("player_id, response, responded_by").eq("convocation_id", conv.id),
      supabase.rpc("team_roster", { p_team: m.team_id }),
    ]);
    responses = r1.data ?? [];
    roster = r2.data ?? [];
  }
  // Direct : chronologie publique, effectif complet pour la saisie du staff
  const live = m.status === "live";
  const [staffRoster, { data: reactionRows }, sponsors, version] = await Promise.all([
    staff && !conv ? supabase.rpc("team_roster", { p_team: m.team_id }) : Promise.resolve({ data: roster }),
    supabase.rpc("goal_reaction_counts", { p_match: id }),
    matchSponsors(supabase, m.status === "cancelled" ? [] : [id]),
    // Encadrement : avec sa session (changements de joueurs) ; les autres : empreinte publique partagée
    !live ? Promise.resolve(undefined) : staff ? liveVersion(supabase, [id]) : Promise.resolve(publicVersion),
  ]);
  const sponsor = sponsors.get(id);
  await countPartnerViews([sponsor?.id], "match");
  const reactions = new Map<string, ReactionCount[]>();
  for (const r of (reactionRows ?? []) as (ReactionCount & { event_id: string })[]) {
    reactions.set(r.event_id, [...(reactions.get(r.event_id) ?? []), { reaction: r.reaction, total: Number(r.total), mine: r.mine }]);
  }
  const events = (timeline ?? []) as { id: string; kind: string; side: string; minute: number | null; player_name: string | null; assist_name: string | null }[];
  const liveState: LiveState = {
    status: m.status,
    period: m.period,
    live_started_at: m.live_started_at,
    second_half_at: m.second_half_at,
    half_minutes: m.teams?.half_minutes ?? 45,
  };
  const kickoffMs = new Date(m.kickoff).getTime();
  const now = nowMs();
  const plateau = isPlateau(m);
  const showControls = staff && !plateau && (live || (m.status === "scheduled" && now > kickoffMs - 2 * 3600e3 && now < kickoffMs + 4 * 3600e3));

  // Composition et changements (encadrement), désignations des matchs à domicile (comptes validés)
  const staffPlayers = (staffRoster.data ?? []) as { player_id: string; display_name: string; shirt_number: number | null }[];
  const subsPanel =
    staff && !plateau && (live || m.status === "played")
      ? await loadMatchSubs(supabase, m, m.teams?.half_minutes ?? 45, (pid) => staffPlayers.find((p) => p.player_id === pid)?.display_name ?? "Joueur")
      : null;
  let officials: { role: OfficialRole; name: string }[] = [];
  if (active && m.is_home && !plateau) {
    const { data: off } = await supabase.from("match_officials").select("role, user_id").eq("match_id", id);
    if (off?.length) {
      const { data: names } = await supabase.rpc("display_names", { p_ids: off.map((o) => o.user_id) });
      const byId = new Map(((names ?? []) as { id: string; display_name: string }[]).map((n) => [n.id, n.display_name]));
      officials = OFFICIAL_ROLES.flatMap((r) => {
        const o = off.find((x) => x.role === r);
        return o ? [{ role: r, name: byId.get(o.user_id) ?? "Membre" }] : [];
      });
    }
  }

  const nameOf = (pid: string) => roster.find((r) => r.player_id === pid);
  const counts = {
    present: responses.filter((r) => r.response === "present").length,
    absent: responses.filter((r) => r.response === "absent").length,
    pending: responses.filter((r) => r.response === "pending").length,
  };
  const mine = responses.filter((r) => nameOf(r.player_id)?.is_mine);
  // Qui a répondu pour ses joueurs (parent et ado répondent tous les deux, la dernière réponse compte).
  // Lu avec la session (RLS) : le compte du joueur (ses propres joueurs) et l'encadrement de l'équipe.
  const others = mine.some((r) => r.responded_by && r.responded_by !== v?.profile.id);
  const [{ data: minePlayers }, { data: teamStaff }] = others
    ? await Promise.all([
        supabase.from("players").select("id, first_name, user_id").in("id", mine.map((r) => r.player_id)),
        supabase.from("team_staff").select("user_id").eq("team_id", m.team_id),
      ])
    : [{ data: [] }, { data: [] }];
  const answeredBy = (r: (typeof mine)[number]) => {
    if (!r.responded_by || r.response === "pending") return null;
    if (r.responded_by === v?.profile.id) return "toi";
    const p = (minePlayers ?? []).find((x) => x.id === r.player_id);
    if (p?.user_id === r.responded_by) return p.first_name;
    if ((teamStaff ?? []).some((x) => x.user_id === r.responded_by)) return "l'encadrement";
    return "un parent";
  };
  const closed = new Date() >= new Date(m.kickoff);

  const home = m.is_home ? club.name : m.opponent;
  const away = m.is_home ? m.opponent : club.name;
  const played = m.status === "played" || live;
  const where = m.address || m.venue || (m.is_home ? club.stadium.address : "");
  const q = encodeURIComponent(where);

  // Mes joueurs de l'équipe que la convocation publiée ne cite pas : on le leur dit clairement
  const notConvoked = conv?.published ? roster.filter((p) => p.is_mine && !responses.some((r) => r.player_id === p.player_id)) : [];
  // La convocation passe juste sous l'affiche, sauf pour l'encadrement pendant la saisie du direct
  const convFirst = !showControls;
  const convocationBlock = conv && (
    <section id="convocation" className="card scroll-mt-4 space-y-4">
      <div>
        <h2 className="h2">Convocation {!conv.published && "(brouillon)"}</h2>
        <p className="font-semibold">
          Rendez-vous {fmtTime(conv.meet_at)}
          {conv.meet_place ? ` · ${conv.meet_place}` : ""}
        </p>
        {conv.message && <p className="mt-1 whitespace-pre-line text-sm text-muted">{conv.message}</p>}
      </div>

      {mine.length > 0 && (
        <div className="space-y-2">
          {mine.map((r) => (
            <div key={r.player_id} className="rounded-xl bg-surface p-3">
              <div className="mb-2 flex items-baseline justify-between gap-2">
                <span className="text-sm font-semibold">{nameOf(r.player_id)?.display_name}</span>
                {answeredBy(r) && <span className="text-xs text-muted">Répondu par {answeredBy(r)}</span>}
              </div>
              {closed && !staff ? (
                <p className="text-sm text-muted">
                  Réponses closes ·{" "}
                  {r.response === "present" ? "Présent" : r.response === "absent" ? "Absent" : "Sans réponse"}
                </p>
              ) : (
                <ActionForm action={respondConvocation} done={responseCheer(r.response === "pending" ? 10 : undefined)} className="grid grid-cols-2 gap-2">
                  <input type="hidden" name="match_id" value={id} />
                  <input type="hidden" name="convocation_id" value={conv.id} />
                  <input type="hidden" name="player_id" value={r.player_id} />
                  <SubmitButton
                    name="response"
                    value="present"
                    className={r.response === "present" ? "btn bg-emerald-600 text-white" : "btn-ghost"}
                  >
                    ✓ Présent
                  </SubmitButton>
                  <SubmitButton
                    name="response"
                    value="absent"
                    className={r.response === "absent" ? "btn bg-red-600 text-white" : "btn-ghost"}
                  >
                    ✗ Absent
                  </SubmitButton>
                </ActionForm>
              )}
            </div>
          ))}
          <p className="text-xs text-muted">
            Absent plusieurs week-ends ?{" "}
            <Link href="/absences" className="underline">Préviens à l&apos;avance</Link>.
          </p>
        </div>
      )}

      {notConvoked.length > 0 && (
        <p className="rounded-xl bg-surface p-3 text-sm">
          <span className="font-semibold">Pas convoqué pour ce match : </span>
          {notConvoked.map((p) => p.display_name).join(", ")}.
          <span className="block text-xs text-muted">Pas de réponse à donner. Une question ? Écris à l&apos;éducateur depuis Messages.</span>
        </p>
      )}

      <div className="grid grid-cols-3 gap-2 text-center">
        <div className="rounded-xl bg-emerald-50 p-2 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300">
          <div className="text-xl font-bold">{counts.present}</div>
          <div className="text-xs">présents</div>
        </div>
        <div className="rounded-xl bg-red-50 p-2 text-red-700 dark:bg-red-950/50 dark:text-red-300">
          <div className="text-xl font-bold">{counts.absent}</div>
          <div className="text-xs">absents</div>
        </div>
        <div className="rounded-xl bg-line/60 p-2">
          <div className="text-xl font-bold">{counts.pending}</div>
          <div className="text-xs text-muted">en attente</div>
        </div>
      </div>

      <ul className="divide-y divide-line text-sm">
        {responses
          .map((r) => ({ ...r, p: nameOf(r.player_id) }))
          .sort((a, b) => (a.p?.shirt_number ?? 99) - (b.p?.shirt_number ?? 99))
          .map((r) => (
            <li key={r.player_id} className="flex justify-between py-2">
              <span>
                <span className="mr-2 inline-block w-5 text-right text-muted">{r.p?.shirt_number ?? ""}</span>
                {r.p?.display_name ?? "Joueur"}
              </span>
              <span className={r.response === "present" ? "text-emerald-600" : r.response === "absent" ? "text-red-600" : "text-muted"}>
                {r.response === "present" ? "Présent" : r.response === "absent" ? "Absent" : "…"}
              </span>
            </li>
          ))}
      </ul>
    </section>
  );

  // Onglets : « Pronos et vote » s'il y a un prono possible ou un vote, « Entre familles » pour l'équipe
  const gameTab = (!plateau && m.status !== "cancelled") || (m.status === "played" && !!m.ended_at);
  const familyTab = !!(v && active && (staff || v.memberTeamIds.includes(m.team_id)));
  const miniScore = plateau
    ? `Plateau · ${m.time_tbc ? "À conf." : fmtTime(m.kickoff)}`
    : `${m.is_home ? club.shortName : m.opponent} ${played ? `${m.is_home ? m.score_for : m.score_against} – ${m.is_home ? m.score_against : m.score_for}` : m.time_tbc ? "·" : fmtTime(m.kickoff)} ${m.is_home ? m.opponent : club.shortName}`;

  return (
    <main>
      <ScrollToHash />
      <Header title={m.teams?.name ?? "Match"} subtitle={m.competition ?? undefined} back="/matchs" />
      <div className="space-y-4 p-4">
        <MorphMatch id={id}>
        <section className="card text-center">
          {live && <AutoRefresh seconds={15} ids={[id]} version={version} personal={staff} />}
          <div className="mb-3 flex items-center justify-center gap-2 text-sm text-muted">
            {!live && <StatusChip status={m.status} />}
            {live && (
              <span className="chip gap-1.5 bg-red-600 text-white">
                <span aria-hidden="true" className="live-dot" />En direct · <LiveClock state={liveState} initial={liveLabel(liveState, now)} />
              </span>
            )}
            <span className="first-letter:uppercase">{fmtDay(m.kickoff)}</span>
          </div>
          {plateau ? (
            <div className="space-y-2">
              <div className="eyebrow text-muted">Plateau{m.competition ? ` · ${m.competition}` : ""}</div>
              <div className="text-3xl font-bold tabular-nums">
                {m.time_tbc ? "À conf." : `${fmtTime(m.kickoff)}${m.ends_at ? ` – ${fmtTime(m.ends_at)}` : ""}`}
              </div>
              <div className="font-bold">{m.is_home ? `Chez nous, à ${club.stadium.name}` : m.venue || "À l'extérieur"}</div>
              {m.opponent && <p className="text-sm text-muted">Avec {m.opponent}</p>}
              <p className="text-xs text-muted">Football d&apos;animation : on joue pour le plaisir, sans score ni classement.</p>
            </div>
          ) : (
          <div className="-mx-2 grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-start gap-1.5">
            <HeroSide name={home} ours={m.is_home} />
            <div className="pt-3 text-center">
              <div className="font-sport text-[42px] leading-none font-bold tabular-nums">
                {played
                  ? `${m.is_home ? m.score_for : m.score_against} – ${m.is_home ? m.score_against : m.score_for}`
                  : m.time_tbc
                    ? "À conf."
                    : fmtTime(m.kickoff)}
              </div>
              <div className="mt-1.5 text-[11px] text-muted uppercase tracking-wide">
                {live ? "En cours" : m.status === "played" ? "Terminé" : m.time_tbc ? "Horaire" : "Coup d’envoi"}
              </div>
            </div>
            <HeroSide name={away} ours={!m.is_home} />
          </div>
          )}
          {m.notes && <p className="mt-3 text-sm text-muted">{m.notes}</p>}
          {!!events.length && (
            <ul className="mt-4 space-y-1 border-t border-line pt-3 text-left text-sm">
              {events.map((e) => {
                const ours = e.side === "club";
                const leftSide = ours === m.is_home;
                return (
                  <li key={e.id} className={`flex gap-2 ${leftSide ? "" : "flex-row-reverse text-right"}`}>
                    <span className="w-8 shrink-0 text-muted tabular-nums">{e.minute != null ? `${e.minute}'` : ""}</span>
                    <div className="min-w-0">
                      <span>
                        {EVENT_ICON[e.kind]} {e.player_name ?? (e.kind === "own_goal" ? "CSC" : ours ? EVENT_LABEL[e.kind] : m.opponent)}
                      </span>
                      {e.assist_name && <span className="block text-xs text-muted">passe de {e.assist_name}</span>}
                      {isClubGoal(e) && (
                        <GoalReactions
                          matchId={id}
                          eventId={e.id}
                          counts={reactions.get(e.id) ?? []}
                          canReact={!!active}
                          alignRight={!leftSide}
                        />
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
        </MorphMatch>

        {/* Actions de l'encadrement : juste sous l'affiche, avant tout le reste */}
        {staff && (
          <div className="grid grid-cols-2 gap-2">
            <Link href={`/matchs/${id}/convocation`} className="btn-accent">
              {conv ? "Modifier la convocation" : "Convoquer"}
            </Link>
            <Link href={`/admin/matchs/${id}`} className="btn-ghost">
              {plateau ? "Gérer le plateau" : "Gérer le match"}
            </Link>
            {!plateau && (
              <Link href={`/matchs/${id}/compo`} className="btn-ghost col-span-2">
                Composition{m.formation ? ` (${m.formation})` : ""}
              </Link>
            )}
            {plateau && m.is_home && (
              <Link href={`/admin/matchs/${id}/rencontres`} className="btn-primary col-span-2">
                Rencontres et classement (encadrement)
              </Link>
            )}
          </div>
        )}

        {convFirst && convocationBlock}

        {showControls && (
          <div id="saisie" className="scroll-mt-4">
          <LiveControls
            matchId={id}
            status={m.status}
            period={m.period}
            players={staffPlayers}
            events={events}
            opponent={m.opponent}
          />
          </div>
        )}

        {subsPanel && <div id="changements" className="scroll-mt-4"><LiveSubs matchId={id} {...subsPanel} askMinute={!live} live={live} fairPlay={!!m.teams && tracksFairPlay(m.teams)} /></div>}

        {/* La suite en onglets, comme les applis de score : infos pratiques, jeu, entraide entre familles */}
        <MatchTabs
          mini={miniScore}
          tabs={[
            {
              id: "infos",
              label: "Infos",
              content: (
                <>
                  {sponsor && <MatchSponsor partner={sponsor} />}
              {officials.length > 0 && (
                <section className="card space-y-1 text-sm">
                  <h2 className="h2">Officiels du club</h2>
                  {officials.map((o) => (
                    <p key={o.role} className="flex justify-between">
                      <span className="text-muted">{OFFICIAL_LABELS[o.role]}</span>
                      <span className="font-semibold">{o.name}</span>
                    </p>
                  ))}
                </section>
              )}
              {where && (
                <section className="card space-y-3">
                  <div>
                    <div className="font-semibold">{m.venue || (m.is_home ? club.stadium.name : plateau ? "Lieu du plateau" : "Lieu du match")}</div>
                    <div className="text-sm text-muted">{where}</div>
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-sm">
                    <a className="btn-ghost" href={`https://www.google.com/maps/dir/?api=1&destination=${q}`} target="_blank" rel="noreferrer">
                      Maps
                    </a>
                    <a className="btn-ghost" href={`https://waze.com/ul?q=${q}&navigate=yes`} target="_blank" rel="noreferrer">
                      Waze
                    </a>
                    <a className="btn-ghost" href={`https://maps.apple.com/?daddr=${q}`} target="_blank" rel="noreferrer">
                      Plans
                    </a>
                  </div>
                </section>
              )}
              <a href={`/matchs/${id}/ics`} className="btn-ghost w-full">
                <Icon name="calendar" className="h-4 w-4 shrink-0" /> Ajouter à mon calendrier
              </a>
                  {!convFirst && convocationBlock}
                </>
              ),
            },
            ...(gameTab
              ? [{
                  id: "jeu",
                  label: "Pronos et vote",
                  content: (
                    <>
                    {!plateau && m.status !== "cancelled" && (
                      <Prediction matchId={id} clubName={club.shortName} opponent={m.opponent} isHome={m.is_home} status={m.status} kickoff={m.kickoff}
                        scoreFor={m.score_for} scoreAgainst={m.score_against} viewerId={v?.profile.id ?? null} active={!!active} timeTbc={m.time_tbc} />
                    )}
                    {m.status === "played" && m.ended_at && (
                      <div id="homme-du-match" className="scroll-mt-4"><Motm matchId={id} endedAt={m.ended_at} viewerId={v?.profile.id ?? null} active={!!active} /></div>
                    )}
                    </>
                  ),
                }]
              : []),
            ...(familyTab
              ? [{
                  id: "familles",
                  label: "Entre familles",
                  content: (
                    <>
                      <Carpool match={m} viewer={v!} staff={staff} />
                      <MatchDuties match={m} staff={staff} />
                    </>
                  ),
                }]
              : []),
          ]}
        />
      </div>
    </main>
  );
}

/** Un côté du bandeau de match : écusson (ou initiales) puis nom, sur deux lignes au plus. */
function HeroSide({ name, ours }: { name: string; ours: boolean }) {
  return (
    <div className="flex min-w-0 flex-col items-center gap-2">
      <TeamBadge name={name} ours={ours} size={56} />
      <span className={`line-clamp-3 text-[13px] leading-tight font-semibold ${ours ? "text-club dark:text-accent" : ""}`}>{name}</span>
    </div>
  );
}
