import { requireActive } from "@/lib/auth";
import { Header } from "@/components/ui";
import { loadEngagement } from "@/lib/engagement-data";
import Link from "next/link";
import { kindsFor, levelsFor } from "@/lib/engagement";

export const metadata = { title: "Mon niveau" };

/** Détail de mes points de la saison : niveau, série, gestes qui rapportent. */
export default async function Page() {
  const v = await requireActive();
  const e = await loadEngagement();
  // Seuls les gestes à sa portée : un supporter n'a ni convocation ni séance
  const family = v.playerIds.length > 0;
  const staff = v.staffTeamIds.length > 0 || v.profile.is_admin;
  const kinds = kindsFor({ family, staff });
  return (
    <main>
      <Header title="Mon niveau" subtitle="Saison en cours" back="/" />
      <div className="space-y-5 p-4">
        {!e ? (
          <p className="empty-state">Les niveaux arrivent bientôt.</p>
        ) : (
          <>
            <section className="card space-y-3 text-center">
              <div className="text-5xl" aria-hidden="true">{e.level.icon}</div>
              <div className="font-sport text-3xl font-bold uppercase">{e.level.name}</div>
              <div className="text-sm text-muted">{e.xp} XP cette saison</div>
              <div className="h-2 overflow-hidden rounded-full bg-line">
                <div className="h-full bg-club dark:bg-accent" style={{ width: `${e.pct}%` }} />
              </div>
              <p className="text-sm">{e.next ? <>Plus que <b>{e.toNext} XP</b> avant {e.next.icon} {e.next.name}</> : "Tu as atteint le plus haut niveau. Respect !"}</p>
            </section>

            <section className="card space-y-2">
              <h2 className="h2">🔥 Ma série : {e.streak} semaine{e.streak > 1 ? "s" : ""}</h2>
              <p className="text-sm text-muted">
                {e.doneThisWeek
                  ? `Semaine validée (+${e.weekXp} XP). Rendez-vous la semaine prochaine !`
                  : "Un seul geste cette semaine suffit : répondre à une convocation, un prono, un vote…"}
              </p>
              <p className="text-xs text-muted">Un joker par mois : une semaine oubliée ne casse pas la série (deux de suite, si).</p>
            </section>

            {e.details.length > 0 && (
              <section className="card space-y-2">
                <h2 className="h2">Mes points</h2>
                <ul className="divide-y divide-line text-sm">
                  {e.details.map((d) => (
                    <li key={d.kind} className="flex justify-between py-1.5">
                      <span>{d.label} <span className="text-muted">×{d.n}</span></span>
                      <span className="tabular-nums">{d.xp} XP</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            <section className="card space-y-2">
              <h2 className="h2">Comment gagner des points</h2>
              <ul className="space-y-1 text-sm">
                {kinds.map(([k, kind]) => (
                  <li key={k} className="flex justify-between gap-3">
                    <span>{kind.one}</span>
                    <span className="tabular-nums text-muted">+{kind.xp}</span>
                  </li>
                ))}
              </ul>
              {family && <p className="text-xs text-muted">Les présences, buts et passes comptent pour le joueur et ses parents.</p>}
              {staff && <p className="text-xs text-muted">Encadrement : une fois par séance, par convocation ou par match, quel que soit le nombre de joueurs.</p>}
              {!family && !staff && (
                <p className="text-xs text-muted">
                  Le plus rapide : <Link href="/benevoles" className="text-link">donner un coup de main</Link> au club, et pronostiquer chaque match.
                </p>
              )}
              <div className="flex flex-wrap gap-2 pt-1 text-xs text-muted">
                {levelsFor(e.scale).map((l) => (
                  <span key={l.name} className="chip bg-surface">{l.icon} {l.name} · {l.min}</span>
                ))}
              </div>
            </section>
          </>
        )}
      </div>
    </main>
  );
}
