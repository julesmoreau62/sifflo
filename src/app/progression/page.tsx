import Link from "next/link";
import { requireActive } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getClub } from "@/lib/club";
import { Header } from "@/components/ui";
import { Empty } from "@/components/ui-base";
import { BadgeMedal } from "@/components/BadgeMedal";
import { BadgeWatcher } from "@/components/Celebration";
import { HoloCard } from "@/components/HoloCard";
import { PlayerAvatar } from "@/components/PlayerAvatar";
import { Crest } from "@/components/ui";
import { playerPhotoUrl } from "@/lib/player-photo";
import { cachedImage } from "@/lib/images";
import { BADGE_ICONS, TIERS } from "@/lib/badge-icons";
import { ShareImage } from "@/components/ShareImage";
import { ActionForm } from "@/components/ActionForm";
import { SubmitButton } from "@/components/SubmitButton";
import { GoalList, PositionsForm, RatingInput, SkillsBook } from "@/components/Progression";
import { addGoal, saveFeedback } from "@/actions/progression";
import { cardBadges, cardStats } from "@/lib/player-card";
import { seasonStart } from "@/lib/sport-data";
import { fmtDayShort } from "@/lib/dates";
import { FATIGUES, FEELINGS } from "@/lib/progression";
import { loadFeedback, loadGoals, loadPositions, loadPrivateCard, loadRecentPlayed, loadSkills } from "@/lib/progression-data";

export const metadata = { title: "Ma progression" };

export default async function Page({ searchParams }: { searchParams: Promise<{ joueur?: string }> }) {
  const v = await requireActive();
  const { joueur } = await searchParams;
  const [club, supabase] = await Promise.all([getClub(), createClient()]);

  // Mes enfants et moi (un dirigeant voit tous les joueurs par la RLS : on filtre comme la page Profil)
  const { data: g } = await supabase.from("guardians").select("player_id").eq("user_id", v.profile.id);
  const childIds = (g ?? []).map((r) => r.player_id);
  const { data: kids } = await supabase
    .from("players")
    .select("id, first_name, last_name, user_id, team_players(team_id)")
    .or(`user_id.eq.${v.profile.id}${childIds.length ? `,id.in.(${childIds.join(",")})` : ""}`)
    .order("first_name");
  const list = kids ?? [];
  if (!list.length)
    return (
      <main>
        <Header title="Ma progression" back="/famille" />
        <div className="p-4">
          <Empty>Cette page suit la progression d&apos;un joueur. Un dirigeant doit d&apos;abord te rattacher à ton enfant, ou à ta fiche de joueur.</Empty>
        </div>
      </main>
    );

  const kid = list.find((k) => k.id === joueur) ?? list[0];
  const self = kid.user_id === v.profile.id;
  // « d'Inès », « de Léo »
  const of = (name: string) => (/^[aeiouyhàâäéèêëîïôöùûü]/i.test(name) ? `d'${name}` : `de ${name}`);
  const teamIds = ((kid.team_players as { team_id: string }[] | null) ?? []).map((t) => t.team_id);

  const [card, goals, feedback, skills, positions, recent] = await Promise.all([
    loadPrivateCard(supabase, kid.id, seasonStart(club.season)),
    loadGoals(supabase, [kid.id]),
    loadFeedback(supabase, [kid.id]),
    loadSkills(supabase, [kid.id]),
    loadPositions(supabase, [kid.id]),
    loadRecentPlayed(supabase, teamIds),
  ]);
  const s = card ? cardStats(card.season) : null;
  const badges = card ? [...cardBadges(card.career)].sort((a, b) => b.tier - a.tier) : [];
  const myGoals = goals.get(kid.id) ?? [];

  return (
    <main>
      <Header title="Ma progression" subtitle={self ? `${kid.first_name} ${kid.last_name}` : `Espace ${of(kid.first_name)}`} back="/famille" />
      <div className="space-y-5 p-4">
        {list.length > 1 && (
          <nav className="flex flex-wrap gap-2" aria-label="Joueur">
            {list.map((k) => (
              <Link key={k.id} href={`/progression?joueur=${k.id}`} className={`chip px-3 py-1.5 text-sm ${k.id === kid.id ? "pill-on" : "bg-line"}`}>
                {k.user_id === v.profile.id ? "Moi" : k.first_name}
              </Link>
            ))}
          </nav>
        )}

        {/* Carte à collectionner, privée : cadre bronze, argent ou or d'après le plus beau badge */}
        {card && s && (
          <HoloCard
            firstName={kid.first_name}
            lastName={kid.last_name}
            number={card.career.shirt_number}
            position={card.career.position}
            team={card.career.teams.map((t) => t.short_name).join(" · ") || club.shortName}
            season={club.season}
            tier={badges[0]?.tier === 3 ? "or" : badges[0]?.tier === 2 ? "argent" : "bronze"}
            crest={<Crest size={30} />}
            avatar={card.career.photo_path ? (
              // eslint-disable-next-line @next/next/no-img-element -- photo déjà réduite à l'envoi
              <img src={cachedImage(playerPhotoUrl(card.career.photo_path)) ?? undefined} alt="" />
            ) : <PlayerAvatar onDark initial={kid.first_name} size={150} />}
            stats={[
              { value: s.played, label: "MJ" },
              { value: s.goals, label: "But" },
              { value: s.assists, label: "Pas" },
              { value: s.starts, label: "Tit" },
              { value: s.minutes, label: "Min" },
              { value: s.motm, label: "HdM" },
            ]}
          />
        )}

        <section className="card space-y-3">
          <h2 className="h2">{self ? "Ma saison" : `Saison ${of(kid.first_name)}`} {club.season}</h2>
          {s && s.selections > 0 ? (
            <div className="grid grid-cols-3 gap-2 text-center">
              {(
                [
                  [s.played, "matchs"],
                  [s.goals, "buts"],
                  [s.assists, "passes déc."],
                  [s.minutes ? `${s.minutes}'` : "–", "minutes"],
                  [s.starts, "titulaire"],
                  [s.motm, "homme du match"],
                ] as [string | number, string][]
              ).map(([value, label]) => (
                <div key={label} className="rounded-xl bg-surface py-2">
                  <div className="font-display text-2xl font-extrabold tabular-nums">{value}</div>
                  <div className="text-[11px] text-muted">{label}</div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted">Les chiffres arrivent après le premier match joué avec une convocation ou une composition.</p>
          )}
          {badges.length > 0 && (
            <BadgeWatcher
              playerId={kid.id}
              who={self ? "toi" : kid.first_name}
              badges={badges.map((b) => ({
                key: `${b.id}:${b.label}:${b.tier}`,
                label: b.label,
                detail: b.detail,
                tierName: TIERS[b.tier].name,
                icon: (
                  <svg aria-hidden viewBox="0 0 24 24" className="h-16 w-16" fill="none" stroke={TIERS[b.tier].light} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
                    <path d={BADGE_ICONS[b.icon]} />
                  </svg>
                ),
              }))}
            />
          )}
          {badges.length > 0 && (
            <ul className="grid grid-cols-3 gap-3 pt-1">
              {badges.map((b) => (
                <BadgeMedal key={b.id} badge={b} />
              ))}
            </ul>
          )}
          {s && s.selections > 0 && (
            <ShareImage
              url={`/visuels/bilan/${kid.id}`}
              filename={`bilan-${kid.first_name.toLowerCase()}.png`}
              title={self ? `Ma saison au ${club.name}` : `La saison ${of(kid.first_name)} au ${club.name}`}
              label={self ? "📲 Ma story de saison" : "📲 Sa story de saison"}
            />
          )}
          <p className="text-xs text-muted">Visible seulement par {self ? "toi" : `${kid.first_name}, ses parents`} et l&apos;encadrement.</p>
        </section>

        {recent.length > 0 && (
          <section className="card space-y-3">
            <h2 className="h2">{self ? "Mon ressenti" : `Ressenti ${of(kid.first_name)}`} après match</h2>
            <p className="text-xs text-muted">10 secondes pour aider l&apos;éducateur. Une douleur le prévient tout de suite.</p>
            {recent.map((m) => {
              const fb = feedback.find((f) => f.match_id === m.id);
              return (
                <details key={m.id} className="rounded-xl border border-line p-3" open={!fb}>
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-sm">
                    <span>
                      <b>Contre {m.opponent}</b> · {fmtDayShort(m.kickoff)}
                      {m.score_for != null && ` · ${m.score_for}-${m.score_against}`}
                    </span>
                    <span className={`chip ${fb ? "bg-green-100 text-green-800" : "bg-amber-100 text-amber-800"}`}>{fb ? "✓ donné" : "à donner"}</span>
                  </summary>
                  <ActionForm key={fb?.updated_at ?? "nouveau"} action={saveFeedback} done={{ title: "Ressenti envoyé", detail: "L'éducateur le lira", xp: fb ? undefined : 10 }} className="mt-3 space-y-3">
                    <input type="hidden" name="match_id" value={m.id} />
                    <input type="hidden" name="player_id" value={kid.id} />
                    <div className="space-y-1">
                      <div className="text-sm">{self ? "Comment as-tu vécu le match ?" : `Comment s'est passé le match pour ${kid.first_name} ?`}</div>
                      <RatingInput name="feeling" labels={FEELINGS} defaultValue={fb?.feeling} />
                      <div className="flex justify-between text-[11px] text-muted"><span>Difficile</span><span>Super</span></div>
                    </div>
                    <div className="space-y-1">
                      <div className="text-sm">Fatigue</div>
                      <RatingInput name="fatigue" labels={FATIGUES} defaultValue={fb?.fatigue} />
                      <div className="flex justify-between text-[11px] text-muted"><span>En forme</span><span>Épuisé</span></div>
                    </div>
                    <label className="flex items-center gap-2 text-sm">
                      <input type="checkbox" name="pain" defaultChecked={fb?.pain} /> Une douleur (genou, cheville, dos…)
                    </label>
                    <input className="input" name="comment" maxLength={300} defaultValue={fb?.comment ?? ""} placeholder="Un mot pour l'éducateur (facultatif)" />
                    <SubmitButton className="btn-primary w-full">{fb ? "Mettre à jour" : "Envoyer"}</SubmitButton>
                  </ActionForm>
                </details>
              );
            })}
          </section>
        )}

        <section className="card space-y-3">
          <h2 className="h2">{self ? "Mes objectifs" : `Objectifs ${of(kid.first_name)}`}</h2>
          <p className="text-xs text-muted">
            Deux ou trois objectifs à travailler{self ? "" : ` avec ${kid.first_name}`}, notés de 1 à 5 de temps en temps. L&apos;éducateur peut aussi les noter.
          </p>
          <GoalList goals={myGoals} />
          {myGoals.filter((g) => !g.achieved_at).length < 3 && (
            <ActionForm action={addGoal} className="flex gap-2">
              <input type="hidden" name="player_id" value={kid.id} />
              <input className="input flex-1" name="title" maxLength={120} required placeholder="Ex. frapper du pied gauche" aria-label="Nouvel objectif" />
              <SubmitButton className="btn-ghost text-sm">Ajouter</SubmitButton>
            </ActionForm>
          )}
        </section>

        <section className="card space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="h2">Carnet de compétences</h2>
            <Link href={`/progression/diplome/${kid.id}`} className="text-link text-sm">
              Diplôme
            </Link>
          </div>
          <p className="text-xs text-muted">L&apos;éducateur coche les compétences acquises au fil de la saison.</p>
          <SkillsBook acquired={skills.get(kid.id) ?? new Set()} playerId={kid.id} />
        </section>

        <section className="card space-y-3">
          <h2 className="h2">{self ? "Mes postes préférés" : `Postes préférés ${of(kid.first_name)}`}</h2>
          <p className="text-xs text-muted">L&apos;éducateur les voit en préparant l&apos;équipe. Ce n&apos;est pas une promesse de jouer à ce poste !</p>
          <PositionsForm playerId={kid.id} positions={positions.get(kid.id) ?? []} />
        </section>

        <p className="text-center text-xs text-muted">Tout ce qui est noté ici n&apos;est vu que par le joueur, sa famille et l&apos;encadrement.</p>
      </div>
    </main>
  );
}
