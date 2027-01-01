import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { Icon } from "@/components/Icon";
import { PredictionForm, type ScorerCandidate } from "@/components/PredictionForm";
import { ShareImage } from "@/components/ShareImage";
import { nowMs } from "@/lib/dates";
import { CelebrateOnce } from "@/components/Celebration";
import { predictionPoints, pointsLabel, trendShares, closesIn, EXACT_POINTS, RESULT_POINTS, SCORER_POINTS, type Trend } from "@/lib/predictions";

type Mine = { score_for: number; score_against: number; scorer_id: string | null };

/**
 * Pronostic d'un match : saisie jusqu'au coup d'envoi, puis mon pronostic, mes points et la tendance du club.
 * Rien ne s'affiche après le coup d'envoi si personne n'a pronostiqué.
 */
export async function Prediction({ matchId, clubName, opponent, isHome, status, kickoff, scoreFor, scoreAgainst, viewerId, active, timeTbc = false }: {
  matchId: string;
  clubName: string;
  opponent: string;
  isHome: boolean;
  status: string;
  kickoff: string;
  scoreFor: number | null;
  scoreAgainst: number | null;
  viewerId: string | null;
  active: boolean;
  timeTbc?: boolean;
}) {
  const supabase = await createClient();
  const [stats, mineRes] = await Promise.all([
    supabase.rpc("prediction_stats", { p_match: matchId }),
    viewerId
      ? supabase.from("predictions").select("score_for, score_against, scorer_id").eq("match_id", matchId).eq("user_id", viewerId).maybeSingle()
      : Promise.resolve({ data: null }),
  ]);
  const row = (stats.data as Record<keyof Trend, number | string>[] | null)?.[0];
  const trend: Trend = { total: Number(row?.total ?? 0), wins: Number(row?.wins ?? 0), draws: Number(row?.draws ?? 0), losses: Number(row?.losses ?? 0) };
  const mine = mineRes.data as Mine | null;
  const open = status === "scheduled" && new Date(kickoff).getTime() > nowMs();
  if (!open && !mine && trend.total === 0) return null;
  // Joueur ou éducateur de l'équipe : pas de pronostic sur ses propres matchs (la base le refuse aussi)
  const barred = open && active ? (await supabase.rpc("prediction_allowed", { p_match: matchId })).data === false : false;

  const home = isHome ? clubName : opponent;
  const away = isHome ? opponent : clubName;
  const played = status === "played" && scoreFor != null && scoreAgainst != null;
  const points = mine && played ? predictionPoints(mine.score_for, mine.score_against, scoreFor, scoreAgainst) : null;
  const shares = trendShares(trend);
  // Prono du buteur (migration 0048) : liste à la saisie, nom et bonus ensuite. Sans la migration, rien ne s'affiche.
  const needNames = (open && active && !barred) || !!mine?.scorer_id;
  const [candRes, bonusRes] = await Promise.all([
    needNames ? supabase.rpc("scorer_candidates", { p_match: matchId }) : Promise.resolve({ data: null }),
    played && mine?.scorer_id ? supabase.rpc("scorer_bonus", { p_match: matchId, p_scorer: mine.scorer_id }) : Promise.resolve({ data: null }),
  ]);
  const candidates = ((candRes.data ?? []) as ScorerCandidate[]);
  const scorerName = mine?.scorer_id ? candidates.find((c) => c.player_id === mine.scorer_id)?.display_name : null;
  const bonus = Number(bonusRes.data ?? 0);
  // Tant que je n'ai pas joué, la tendance reste cachée : on donne son score sans copier celui des autres
  const canPlay = open && active && !barred;
  const trendHidden = canPlay && !mine;
  const closing = open ? closesIn(new Date(kickoff).getTime(), nowMs(), timeTbc) : null;

  return (
    <section id="pronostic" className="card scroll-mt-4 space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="h2 !mb-0">Pronostic</h2>
        <Link href="/pronostics" className="text-link">Classement <Icon name="arrow" className="h-3.5 w-3.5" /></Link>
      </div>

      {open ? (
        <>
          {barred ? (
            <p className="rounded-xl bg-surface px-3 py-2 text-sm">
              Tu joues dans cette équipe ou tu l&apos;encadres : pas de pronostic sur tes propres matchs. Ceux des autres équipes du club te restent ouverts.
            </p>
          ) : active ? (
            <PredictionForm matchId={matchId} home={home} away={away} clubIsHome={isHome} initial={mine} candidates={candidates} />
          ) : !viewerId ? (
            <p className="text-sm">
              <Link href="/connexion" className="auth-link">Connecte-toi</Link> pour donner ton score.
            </p>
          ) : null}
          {!barred && <p className="text-xs text-muted">
            {closing ? <span className="font-semibold" style={{ color: "var(--club-readable)" }}>{closing}</span> : "Jusqu'au coup d'envoi"} · {EXACT_POINTS} points le score exact, {RESULT_POINTS} point le bon résultat{candidates.length > 0 && `, +${SCORER_POINTS} si ton buteur marque`}.
          </p>}
        </>
      ) : (
        mine && (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm">
              <span className="text-muted">Ton pronostic · </span>
              <span className="font-sport text-2xl leading-none font-bold tabular-nums">
                {isHome ? mine.score_for : mine.score_against} – {isHome ? mine.score_against : mine.score_for}
              </span>
            </p>
            {points !== null && (
              <span className={`chip ${points > 0 ? "pill-on" : "bg-surface text-muted"}`}>{pointsLabel(points)}</span>
            )}
            {/* Score exact : fêté une fois, la première fois que le résultat s'affiche */}
            {points !== null && points >= EXACT_POINTS && viewerId && (
              <CelebrateOnce
                id={`prono-exact-${matchId}-${viewerId}`}
                eyebrow="Pronostic"
                title="Score exact !"
                detail={`${isHome ? mine.score_for : mine.score_against} – ${isHome ? mine.score_against : mine.score_for}, pile ce que tu avais vu. +${EXACT_POINTS} points au classement.`}
                icon={<span className="text-6xl leading-none">🎯</span>}
                href="/pronostics"
                hrefLabel="Voir le classement"
              />
            )}
            {scorerName && (
              <p className="basis-full text-xs text-muted">
                Ton buteur : {scorerName}
                {played && (bonus > 0 ? <b className="ml-1" style={{ color: "var(--club-readable)" }}>🎯 +{bonus} pts</b> : " · n'a pas marqué")}
              </p>
            )}
          </div>
        )
      )}

      {/* Image à partager (story) quand le prono a rapporté des points */}
      {!open && mine && points !== null && points > 0 && (
        <ShareImage url={`/visuels/prono/${matchId}`} filename="mon-prono.png" title="Mon prono" label="Partager mon prono" />
      )}

      {trend.total > 0 && trendHidden && (
        <p className="text-xs text-muted">
          {trend.total} pronostic{trend.total > 1 ? "s" : ""} déjà donné{trend.total > 1 ? "s" : ""} · la tendance du club s&apos;affiche une fois ton score validé.
        </p>
      )}

      {trend.total > 0 && !trendHidden && (
        <div>
          <div className="flex h-2 overflow-hidden rounded-full bg-line" role="img" aria-label={`Victoire ${shares.wins} %, nul ${shares.draws} %, défaite ${shares.losses} %`}>
            <div className="bg-club" style={{ width: `${shares.wins}%` }} />
            <div style={{ width: `${shares.draws}%`, background: "var(--club-accent)" }} />
            <div className="bg-ink/30" style={{ width: `${shares.losses}%` }} />
          </div>
          <p className="mt-2 flex flex-wrap justify-between gap-x-3 text-xs text-muted">
            <span className="flex flex-wrap gap-x-3">
              <span><i aria-hidden="true" className="mr-1 inline-block h-2 w-2 rounded-full bg-club" />Victoire {shares.wins} %</span>
              <span><i aria-hidden="true" className="mr-1 inline-block h-2 w-2 rounded-full" style={{ background: "var(--club-accent)" }} />Nul {shares.draws} %</span>
              <span><i aria-hidden="true" className="mr-1 inline-block h-2 w-2 rounded-full bg-ink/30" />Défaite {shares.losses} %</span>
            </span>
            <span>{trend.total} pronostic{trend.total > 1 ? "s" : ""}</span>
          </p>
        </div>
      )}
    </section>
  );
}
