import Link from "next/link";
import { getViewer } from "@/lib/auth";
import { getClub } from "@/lib/club";
import { createClient } from "@/lib/supabase/server";
import { Header, Empty } from "@/components/ui";
import { Icon } from "@/components/Icon";
import { fmtDayShort, fmtTime, isoToParisLocal, nowMs, parisLocalToISO } from "@/lib/dates";
import { seasonStart } from "@/lib/sport-data";
import { closesIn, myTally, predictionBadges, predictionPoints, pointsLabel, streaks, EXACT_POINTS, RESULT_POINTS, SCORER_POINTS } from "@/lib/predictions";
import { ActionForm } from "@/components/ActionForm";
import { createLeague, joinLeague, leaveLeague } from "@/actions/predictions";

export const metadata = { title: "Pronostics" };

type Past = { id: string; opponent: string; is_home: boolean; kickoff: string; status: string; score_for: number | null; score_against: number | null; teams: { short_name: string } | null };
type Mine = { match_id: string; score_for: number; score_against: number; scorer_id?: string | null; matches: Past | null };
type BoardRow = { rank: number; display_name: string; points: number; exact: number; played: number; is_me: boolean; players: number };
const LIMIT = 10;
type League = { id: string; name: string; code: string; is_owner: boolean; members: number };
type Upcoming = { id: string; team_id: string; opponent: string; is_home: boolean; kickoff: string; time_tbc: boolean; teams: { short_name: string } | null };

/** Le jeu des pronostics : les matchs à pronostiquer et le classement de la saison (membres validés). */
export default async function Page({ searchParams }: { searchParams: Promise<{ periode?: string; ligue?: string }> }) {
  const [club, v, { periode, ligue }] = await Promise.all([getClub(), getViewer(), searchParams]);
  const month = periode === "mois";
  const leagueId = ligue && /^[0-9a-f-]{36}$/i.test(ligue) ? ligue : null;
  // Lien du classement : garde la période et la ligue choisies
  const boardHref = (m: boolean, l: string | null) => {
    const q = new URLSearchParams();
    if (m) q.set("periode", "mois");
    if (l) q.set("ligue", l);
    return `/pronostics${q.size ? `?${q}` : ""}#classement`;
  };
  const active = v?.profile.status === "active";
  const rules = `${EXACT_POINTS} points le score exact, ${RESULT_POINTS} point le bon résultat (victoire, nul ou défaite), +${SCORER_POINTS} si ton buteur marque.`;

  if (!active) {
    return (
      <main>
        <Header title="Pronostics" subtitle="Donne ton score avant chaque match du club." back="/" />
        <div className="space-y-4 p-4 sm:p-7">
          <div className="soft-panel">
            <span aria-hidden="true" className="soft-panel-icon"><Icon name="scoreboard" /></span>
            <div>
              <p className="font-bold">Un jeu entre membres du club</p>
              <p className="mt-0.5 text-sm text-muted">{rules}</p>
            </div>
          </div>
          {!v && <Link href="/connexion" className="btn-primary w-full">Se connecter pour jouer <Icon name="arrow" className="ml-auto h-4 w-4" /></Link>}
        </div>
      </main>
    );
  }

  const supabase = await createClient();
  const since = seasonStart(club.season);
  // Classement du mois : depuis le 1er du mois (heure de Paris), sans remonter avant la saison
  const monthStart = parisLocalToISO(`${isoToParisLocal(new Date(nowMs()).toISOString()).slice(0, 7)}-01T00:00`);
  const boardSince = month && monthStart > since ? monthStart : since;
  const [board, barredRes, upcomingRes, mineRes, leaguesRes] = await Promise.all([
    // Seulement les premiers et ma ligne, rang et nombre de classés calculés par la base (0042) ; ligue en option (0043)
    supabase.rpc("prediction_board", { p_since: boardSince, p_limit: LIMIT, p_league: leagueId }),
    supabase.rpc("prediction_barred_teams"),
    supabase
      .from("matches")
      .select("id, team_id, opponent, is_home, kickoff, time_tbc, teams(short_name)")
      .eq("kind", "match")
      .eq("status", "scheduled")
      .gt("kickoff", new Date(nowMs()).toISOString())
      .order("kickoff")
      .limit(10),
    // Mes pronostics de la saison avec leur match, en une seule lecture (chacun ne lit que les siens)
    supabase
      .from("predictions")
      .select("match_id, score_for, score_against, scorer_id, matches!inner(id, opponent, is_home, kickoff, status, score_for, score_against, teams(short_name))")
      .eq("user_id", v.profile.id)
      .gte("matches.kickoff", since),
    supabase.rpc("my_prediction_leagues"),
  ]);
  const leagues = (leaguesRes.data ?? []) as League[];
  const league = leagues.find((l) => l.id === leagueId) ?? null;
  const upcoming = (upcomingRes.data ?? []) as unknown as Upcoming[];
  const mineRows = (mineRes.data ?? []) as unknown as Mine[];
  const mine = new Map(mineRows.map((p) => [p.match_id, p]));
  const past = mineRows
    .filter((p) => p.matches?.status === "played" && p.matches.score_for != null && p.matches.score_against != null)
    .map((p) => {
      const m = p.matches! as Past & { score_for: number; score_against: number };
      return { ...m, p, points: predictionPoints(p.score_for, p.score_against, m.score_for, m.score_against) };
    })
    .sort((a, b) => b.kickoff.localeCompare(a.kickoff));
  // Buteurs trouvés (migration 0048) : buts du club marqués par le joueur choisi, sur mes matchs joués
  const withScorer = past.filter((m) => m.p.scorer_id).slice(0, 200); // 200 au plus : la liste passe dans l'adresse de la requête
  const { data: scorerGoals } = withScorer.length
    ? await supabase
        .from("match_events")
        .select("match_id, player_id")
        .in("match_id", withScorer.map((m) => m.id))
        .in("kind", ["goal", "penalty_goal"])
        .eq("side", "club")
    : { data: [] as { match_id: string; player_id: string | null }[] };
  const scorerHit = new Set((scorerGoals ?? []).filter((e) => withScorer.some((m) => m.id === e.match_id && m.p.scorer_id === e.player_id)).map((e) => e.match_id));
  const tally = myTally(past.map((m) => m.points));
  const chrono = past.map((m) => m.points).reverse();
  const badges = predictionBadges(chrono);
  const streak = streaks(chrono).current;
  const now = nowMs();
  // Équipes où je joue ou que j'encadre : leurs matchs me sont fermés
  const barred = new Set(((barredRes.data ?? []) as (string | { prediction_barred_teams: string })[]).map((r) => (typeof r === "string" ? r : r.prediction_barred_teams)));
  const shown = (board.data ?? []) as BoardRow[];
  const players = shown[0]?.players ?? 0;
  const me = shown.find((r) => r.is_me);
  // Ma ligne, ajoutée sous les premiers quand je suis plus bas : séparée si elle ne les suit pas directement
  const gapAt = shown.length > LIMIT && me && me.rank > LIMIT + 1 ? LIMIT : -1;
  const score = (isHome: boolean, f: number, a: number) => (isHome ? `${f} – ${a}` : `${a} – ${f}`);

  return (
    <main>
      <Header title="Pronostics" subtitle={`Saison ${club.season} · ${rules}`} back="/" />
      <div className="space-y-7 p-4 sm:p-7">
        <div className="soft-panel">
          <span aria-hidden="true" className="soft-panel-icon"><Icon name="scoreboard" /></span>
          <div>
            <p className="font-bold">{me ? `${me.rank}${me.rank === 1 ? "er" : "e"} ${month ? "ce mois-ci" : "de la saison"}${league ? ` dans « ${league.name} »` : ""} · ${me.points} point${me.points > 1 ? "s" : ""}` : `Pas encore classé${month ? " ce mois-ci" : ""}`}</p>
            <p className="mt-0.5 text-sm text-muted">
              {me ? `${me.exact} score${me.exact > 1 ? "s" : ""} exact${me.exact > 1 ? "s" : ""} sur ${me.played} match${me.played > 1 ? "s" : ""} joué${me.played > 1 ? "s" : ""}${players > 1 ? ` · ${players} joueurs classés` : ""}.` : "Ton premier pronostic compte dès que le match est joué."}
            </p>
          </div>
        </div>

        <section>
          <h2 className="h2">À pronostiquer</h2>
          {!upcoming.length ? <Empty>Aucun match programmé pour le moment.</Empty> : (
            <ul className="space-y-2">
              {upcoming.map((m) => {
                const p = mine.get(m.id);
                const closing = closesIn(new Date(m.kickoff).getTime(), now, m.time_tbc);
                return (
                  <li key={m.id}>
                    <Link href={`/matchs/${m.id}#pronostic`} className="card flex items-center gap-3">
                      <span className="min-w-0 flex-1">
                        <span className="eyebrow block text-muted">{m.teams?.short_name} · {fmtDayShort(m.kickoff)}{m.time_tbc ? "" : ` · ${fmtTime(m.kickoff)}`}</span>
                        <span className="mt-1 block truncate font-bold">{m.is_home ? `${club.shortName} – ${m.opponent}` : `${m.opponent} – ${club.shortName}`}</span>
                        {closing && !p && !barred.has(m.team_id) && <span className="mt-0.5 block text-xs font-semibold" style={{ color: "var(--club-readable)" }}>{closing}</span>}
                      </span>
                      {p ? (
                        <span className="font-sport text-2xl leading-none font-bold tabular-nums" aria-label={`Ton pronostic : ${score(m.is_home, p.score_for, p.score_against)}`}>
                          {score(m.is_home, p.score_for, p.score_against)}
                        </span>
                      ) : barred.has(m.team_id) ? <span className="chip bg-surface text-muted">Ton équipe</span>
                        : <span className="chip pill-on">À faire</span>}
                      <Icon name="arrow" className="h-4 w-4 shrink-0" />
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
          {upcoming.some((m) => barred.has(m.team_id)) && (
            <p className="mt-2 text-xs text-muted">« Ton équipe » : pas de pronostic sur les matchs d&apos;une équipe où tu joues ou que tu encadres.</p>
          )}
        </section>

        <section id="classement" className="scroll-mt-4">
          <div className="mb-3 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="h2 !mb-0">Classement</h2>
              <nav className="flex gap-1 text-sm font-semibold" aria-label="Période du classement">
                <Link href={boardHref(false, leagueId)} className={`chip ${month ? "bg-surface text-muted" : "pill-on"}`} aria-current={month ? undefined : "page"}>Saison</Link>
                <Link href={boardHref(true, leagueId)} className={`chip ${month ? "pill-on" : "bg-surface text-muted"}`} aria-current={month ? "page" : undefined}>Ce mois-ci</Link>
              </nav>
            </div>
            {leagues.length > 0 && (
              <nav className="flex flex-wrap gap-1 text-sm font-semibold" aria-label="Classement du club ou d'une ligue">
                <Link href={boardHref(month, null)} className={`chip ${league ? "bg-surface text-muted" : "pill-on"}`} aria-current={league ? undefined : "page"}>Tout le club</Link>
                {leagues.map((l) => (
                  <Link key={l.id} href={boardHref(month, l.id)} className={`chip ${league?.id === l.id ? "pill-on" : "bg-surface text-muted"}`} aria-current={league?.id === l.id ? "page" : undefined}>{l.name}</Link>
                ))}
              </nav>
            )}
          </div>
          {!shown.length ? <Empty>{league ? `Personne n'a encore marqué de point dans « ${league.name} »${month ? " ce mois-ci" : ""}.` : month ? "Aucun match joué ce mois-ci pour le moment." : "Le classement démarre au premier match joué."}</Empty> : (
            <ol className="card divide-y divide-line !p-0">
              {shown.map((r, i) => (
                <li key={i} className={`flex items-center gap-3 px-4 py-3 ${r.is_me ? "bg-club-soft font-bold" : ""} ${i === gapAt ? "border-t-2 border-dashed" : ""}`} aria-current={r.is_me ? "true" : undefined}>
                  <span className="w-7 font-sport text-xl leading-none font-bold tabular-nums" style={{ color: "var(--club-readable)" }}>
                    {r.rank <= 3 ? <span aria-label={`${r.rank}${r.rank === 1 ? "er" : "e"}`}>{["🥇", "🥈", "🥉"][r.rank - 1]}</span> : r.rank}
                  </span>
                  <span className="min-w-0 flex-1 truncate">{r.display_name}{r.is_me ? " (toi)" : ""}</span>
                  <span className="text-xs font-normal text-muted">{r.exact} exact{r.exact > 1 ? "s" : ""}</span>
                  <span className="w-14 text-right font-sport text-xl leading-none font-bold tabular-nums">{r.points} pt{r.points > 1 ? "s" : ""}</span>
                </li>
              ))}
            </ol>
          )}
          {players > LIMIT && (
            <p className="mt-2 text-xs text-muted">Les {LIMIT} premiers sur {players} joueurs classés.</p>
          )}
        </section>

        <section id="ligues" className="scroll-mt-4">
          <h2 className="h2">Mes ligues</h2>
          <p className="-mt-1 mb-3 text-sm text-muted">Un classement rien qu&apos;entre vous : amis, parents d&apos;une équipe, collègues… Partage le code pour inviter.</p>
          {leagues.length > 0 && (
            <ul className="card mb-3 divide-y divide-line !p-0">
              {leagues.map((l) => (
                <li key={l.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                  <Link href={boardHref(month, l.id)} className="min-w-0 flex-1">
                    <span className="block truncate font-bold">{l.name}</span>
                    <span className="block text-xs text-muted">{l.members} membre{l.members > 1 ? "s" : ""}{l.is_owner ? " · tu l'as créée" : ""}</span>
                  </Link>
                  <span className="chip bg-surface font-mono tracking-widest" aria-label={`Code d'invitation : ${l.code.split("").join(" ")}`}>{l.code}</span>
                  <ActionForm action={leaveLeague}>
                    <input type="hidden" name="league_id" value={l.id} />
                    <button className="text-xs text-muted underline underline-offset-4">{l.is_owner ? "Supprimer" : "Quitter"}</button>
                  </ActionForm>
                </li>
              ))}
            </ul>
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            <ActionForm action={createLeague} className="card flex flex-wrap items-end gap-2">
              <label className="min-w-0 flex-1">
                <span className="label">Créer une ligue</span>
                <input className="input" name="name" required maxLength={40} placeholder="Les parents des U11" />
              </label>
              <button className="btn-primary">Créer</button>
            </ActionForm>
            <ActionForm action={joinLeague} className="card flex flex-wrap items-end gap-2">
              <label className="min-w-0 flex-1">
                <span className="label">Rejoindre avec un code</span>
                <input className="input font-mono uppercase tracking-widest" name="code" required minLength={6} maxLength={6} placeholder="A1B2C3" autoCapitalize="characters" autoComplete="off" spellCheck={false} />
              </label>
              <button className="btn-ghost">Rejoindre</button>
            </ActionForm>
          </div>
        </section>

        {past.length > 0 && (
          <section>
            <h2 className="h2">Mes pronostics</h2>
            <p className="-mt-1 mb-3 text-sm text-muted">
              {/* Mêmes points que le classement : score + bonus des buteurs trouvés */}
              {tally.points + SCORER_POINTS * scorerHit.size} point{tally.points + SCORER_POINTS * scorerHit.size > 1 ? "s" : ""} cette saison · {tally.exact} exact{tally.exact > 1 ? "s" : ""}, {tally.result} bon{tally.result > 1 ? "s" : ""} résultat{tally.result > 1 ? "s" : ""}, {tally.missed} raté{tally.missed > 1 ? "s" : ""}
              {scorerHit.size > 0 && `, ${scorerHit.size} buteur${scorerHit.size > 1 ? "s" : ""} trouvé${scorerHit.size > 1 ? "s" : ""}`}
              {streak >= 2 && ` · 🔥 ${streak} d'affilée`}
            </p>
            {badges.length > 0 && (
              <ul className="mb-3 flex flex-wrap gap-2" aria-label="Mes badges">
                {badges.map((b) => (
                  <li key={b.label} className="chip pill-on" title={b.hint}>
                    <span aria-hidden="true" className="mr-1">{b.icon}</span>{b.label}
                    <span className="sr-only"> : {b.hint}</span>
                  </li>
                ))}
              </ul>
            )}
            <ul className="card divide-y divide-line !p-0">
              {past.slice(0, 8).map((m) => (
                <li key={m.id}>
                  <Link href={`/matchs/${m.id}`} className="flex items-center gap-3 px-4 py-3">
                    <span className="min-w-0 flex-1">
                      <span className="eyebrow block text-muted">{m.teams?.short_name} · {fmtDayShort(m.kickoff)}</span>
                      <span className="mt-1 block truncate font-bold">{m.is_home ? `${club.shortName} – ${m.opponent}` : `${m.opponent} – ${club.shortName}`}</span>
                      <span className="mt-0.5 block text-xs text-muted">
                        Score {score(m.is_home, m.score_for, m.score_against)} · ton prono {score(m.is_home, m.p.score_for, m.p.score_against)}
                      </span>
                    </span>
                    <span className="flex shrink-0 flex-col items-end gap-1">
                      <span className={`chip ${m.points > 0 ? "pill-on" : "bg-surface text-muted"}`}>{pointsLabel(m.points)}</span>
                      {scorerHit.has(m.id) && <span className="chip pill-on">🎯 Buteur +{SCORER_POINTS}</span>}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
            {past.length > 8 && <p className="mt-2 text-xs text-muted">Les 8 derniers sur {past.length} matchs joués.</p>}
          </section>
        )}
      </div>
    </main>
  );
}
