import Link from "next/link";
import { PlayerAvatar } from "@/components/PlayerAvatar";
import { Crest, Empty } from "@/components/ui";
import { BadgeMedal } from "@/components/BadgeMedal";
import { fmtDayShort } from "@/lib/dates";
import { cardBadges, cardStats, cardStreaks, careerBySeason, highlightStreaks, type PlayerCard } from "@/lib/player-card";
import { BADGE_ICONS } from "@/lib/badge-icons";
import { getClub } from "@/lib/club";

function Stat({ value, label }: { value: string | number; label: string }) {
  return (
    <div className="rounded-xl bg-white/10 px-2 py-2 text-center">
      <div className="text-2xl font-bold tabular-nums">{value}</div>
      <div className="text-[11px] uppercase tracking-wide opacity-75">{label}</div>
    </div>
  );
}

const FOOT = { droit: "Droitier", gauche: "Gaucher", deux: "Deux pieds" } as const;

/** Carte d'un joueur (stats de la saison, profil, badges), son parcours et ses matchs de la saison. */
export async function PlayerCardView({ card, career, photo }: { card: PlayerCard; career: PlayerCard; photo: string | null }) {
  const club = await getClub();
  const s = cardStats(card);
  const badges = cardBadges(career);
  const seasons = careerBySeason(career);
  const total = cardStats(career);
  // Séries en cours sur la saison (une série de la saison passée n'est plus « en cours »).
  const streaks = highlightStreaks(cardStreaks(card).current);
  const facts = [card.strong_foot && FOOT[card.strong_foot], card.joined_year && `Au club depuis ${card.joined_year}`].filter(Boolean);
  return (
    <>
    <section className="mx-auto max-w-sm overflow-hidden rounded-3xl bg-club text-white shadow-lg ring-2 ring-accent">
      <div className={`relative bg-gradient-to-b from-white/10 to-black/30 ${photo ? "aspect-[4/5]" : "aspect-[3/2]"}`}>
        {photo ? (
          // eslint-disable-next-line @next/next/no-img-element -- photo déjà réduite à l'envoi (~40 Ko)
          <img src={photo} alt={`${card.first_name} ${card.last_name}`} className="h-full w-full object-cover" />
        ) : (
          <div className="flex h-full items-center justify-center pb-10">
            <PlayerAvatar onDark initial={card.first_name} size={140} />
          </div>
        )}
        <div className="absolute left-3 top-3 flex flex-col items-center gap-1">
          {card.shirt_number != null && <span className="text-4xl font-black leading-none text-accent drop-shadow">{card.shirt_number}</span>}
          {card.position && <span className="rounded bg-black/40 px-1.5 py-0.5 text-xs font-semibold uppercase">{card.position}</span>}
        </div>
        <div className="absolute right-3 top-3">
          <Crest size={44} />
        </div>
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent px-4 pb-3 pt-10">
          <div className="text-sm opacity-90">{card.first_name}</div>
          <div className="text-2xl font-black uppercase leading-tight">{card.last_name}</div>
          <div className="text-xs opacity-75">
            {card.teams.map((t) => t.short_name).join(" · ")} · Saison {club.season}
          </div>
        </div>
      </div>
      <div className="grid grid-cols-3 gap-2 p-3">
        <Stat value={s.played} label="Matchs joués" />
        <Stat value={s.goals} label="Buts" />
        <Stat value={s.assists} label="Passes déc." />
        <Stat value={s.selections} label="Sélections" />
        <Stat value={s.starts} label="Titulaire" />
        <Stat value={s.minutes ? `${s.minutes}'` : "–"} label="Minutes" />
        <Stat value={s.playRate != null ? `${s.playRate} %` : "–"} label="Temps de jeu" />
        <Stat value={s.motm} label="Homme du match" />
        <Stat value={`${s.yellow} · ${s.red}`} label="Jaunes · rouges" />
      </div>
      {s.keeperMatches > 0 && (
        <div className="space-y-2 px-3 pb-3">
          <div className="text-center text-[11px] font-semibold uppercase tracking-wide text-accent">Au but</div>
          <div className="grid grid-cols-3 gap-2">
            <Stat value={s.keeperMatches} label="Matchs gardien" />
            <Stat value={s.cleanSheets} label="Clean sheets" />
            <Stat value={s.conceded} label="Encaissés" />
          </div>
        </div>
      )}
      {(facts.length > 0 || card.bio) && (
        <div className="space-y-1 border-t border-white/15 px-4 py-3 text-sm">
          {facts.length > 0 && <div className="font-semibold text-accent">{facts.join(" · ")}</div>}
          {card.bio && <p className="whitespace-pre-line opacity-90">« {card.bio} »</p>}
        </div>
      )}
    </section>

    {streaks.length > 0 && (
      <section className="space-y-2">
        <h2 className="h2">Séries en cours</h2>
        <ul className="flex flex-wrap gap-2">
          {streaks.map((t) => (
            <li key={t} className="flex items-center gap-1.5 rounded-full bg-club px-3 py-1.5 text-sm font-semibold text-white shadow-sm">
              <svg aria-hidden viewBox="0 0 24 24" className="h-4 w-4 text-accent" fill="currentColor" stroke="currentColor" strokeWidth={2} strokeLinejoin="round">
                <path d={BADGE_ICONS.bolt} />
              </svg>
              {t}
            </li>
          ))}
        </ul>
      </section>
    )}

    {badges.length > 0 && (
      <section className="space-y-2">
        <h2 className="h2">Badges</h2>
        <ul className="card grid grid-cols-3 gap-x-2 gap-y-4 py-4">
          {badges.map((b) => (
            <BadgeMedal key={b.id} badge={b} />
          ))}
        </ul>
      </section>
    )}

    {seasons.length > 1 && (
      <section className="space-y-2">
        <h2 className="h2">Parcours au club</h2>
        <div className="card overflow-x-auto py-1">
          <table className="w-full text-sm tabular-nums">
            <thead className="text-xs text-muted">
              <tr>
                <th className="py-2 text-left font-normal">Saison</th>
                <th className="py-2 text-right font-normal">Matchs</th>
                <th className="py-2 text-right font-normal">Buts</th>
                <th className="py-2 text-right font-normal">Passes</th>
                {total.keeperMatches > 0 && <th className="py-2 text-right font-normal" title="Clean sheets">CS</th>}
                <th className="py-2 text-right font-normal" title="Homme du match">⭐</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {seasons.map((l) => (
                <tr key={l.season}>
                  <td className="py-2">
                    {l.season}
                    <span className="block text-xs text-muted">{l.teams.join(" · ")}</span>
                  </td>
                  <td className="py-2 text-right">{l.stats.played}</td>
                  <td className="py-2 text-right">{l.stats.goals}</td>
                  <td className="py-2 text-right">{l.stats.assists}</td>
                  {total.keeperMatches > 0 && <td className="py-2 text-right">{l.stats.cleanSheets}</td>}
                  <td className="py-2 text-right">{l.stats.motm}</td>
                </tr>
              ))}
              <tr className="font-semibold">
                <td className="py-2">Total</td>
                <td className="py-2 text-right">{total.played}</td>
                <td className="py-2 text-right">{total.goals}</td>
                <td className="py-2 text-right">{total.assists}</td>
                {total.keeperMatches > 0 && <td className="py-2 text-right">{total.cleanSheets}</td>}
                <td className="py-2 text-right">{total.motm}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    )}

    <section className="space-y-2">
      <h2 className="h2">Ses matchs de la saison</h2>
      {!s.lines.length && <Empty>Pas encore de match joué cette saison.</Empty>}
      {!!s.lines.length && (
        <ul className="card divide-y divide-line py-1 text-sm">
          {s.lines.map((l) => (
            <li key={l.id}>
              <Link href={`/matchs/${l.id}`} className="flex items-center justify-between gap-3 py-2">
                <span className="min-w-0">
                  <span className="font-semibold">
                    {l.is_home ? "vs" : "à"} {l.opponent}
                  </span>
                  <span className="block text-xs text-muted first-letter:uppercase">
                    {fmtDayShort(l.kickoff)} · {l.team}
                    {l.score_for != null && l.score_against != null ? ` · ${l.score_for}-${l.score_against}` : ""}
                  </span>
                </span>
                <span className="flex shrink-0 items-center gap-1.5 text-xs">
                  {l.motm && <span title="Homme du match">⭐</span>}
                  {l.goals > 0 && <span title="Buts">⚽{l.goals > 1 ? `×${l.goals}` : ""}</span>}
                  {l.assists > 0 && <span title="Passes décisives">👟{l.assists > 1 ? `×${l.assists}` : ""}</span>}
                  {l.yellow > 0 && <span className="inline-block h-3.5 w-2.5 rounded-lg bg-yellow-400" title="Carton jaune" />}
                  {l.red > 0 && <span className="inline-block h-3.5 w-2.5 rounded-lg bg-red-600" title="Carton rouge" />}
                  <span className="w-16 text-right text-muted tabular-nums">
                    {l.minutes != null ? (l.minutes ? `${l.minutes}'` : "banc") : l.role ? "" : "sélectionné"}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <p className="text-xs text-muted">
        Minutes et titularisations comptées sur les matchs suivis en direct avec une composition.
      </p>
    </section>
    </>
  );
}
