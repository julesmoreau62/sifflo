import Link from "next/link";
import { redirect } from "next/navigation";
import { getViewer } from "@/lib/auth";
import { getHomeData, getToConvoke } from "@/lib/home";
import type { Appointment } from "@/lib/home-appointment";
import { Crest, Empty, MatchCard, MorphMatch, TeamBadge } from "@/components/ui";
import { Icon } from "@/components/Icon";
import { ConvocationResponse, VolunteerSignup } from "@/components/HomeActions";
import { ActionForm } from "@/components/ActionForm";
import { respondTraining } from "@/actions/trainings";
import { InstallHint } from "@/components/InstallHint";
import { PushPrompt } from "@/components/PushPrompt";
import { LegalLinks } from "@/components/Legal";
import { HomeSponsor } from "@/components/HomeSponsor";
import { LiveHero } from "@/components/live/LiveHero";
import { BenchCard } from "@/components/live/BenchCard";
import { getBenchMatches } from "@/lib/bench";
import { AutoRefresh } from "@/components/live/AutoRefresh";
import { getClub } from "@/lib/club";
import { fmtDay, fmtDayShort, fmtTime, fmtDateTime, fmtDateOnly, nowMs } from "@/lib/dates";
import { cachedImage } from "@/lib/images";
import { countPartnerViews } from "@/lib/partner-stats";
import { responseCheer } from "@/lib/celebrate";

export default async function Home() {
  const club = await getClub();
  const viewer = await getViewer();
  if (viewer && viewer.profile.status !== "active") redirect("/en-attente");
  // Banc de touche de l'encadrement : son direct remplace le bandeau « supporter » du même match
  const [homeData, bench, toConvoke] = await Promise.all([getHomeData(viewer), getBenchMatches(viewer), getToConvoke(viewer)]);
  const { pending, appointment, vote, poll, volunteer, volunteerCall, news, newsUnavailable, event, announcement, sponsor, live, liveMine, personalAppointment, myAppointment, kickoffSoon, soonIds, version, consents, trainings, closures } = homeData;
  const benchIds = new Set(bench.map((m) => m.id));
  const liveFollowed = liveMine.filter((m) => !benchIds.has(m.id));
  await countPartnerViews([sponsor?.id, ...liveFollowed.map((m) => m.sponsor?.id)], "accueil");
  const actionCount = toConvoke.length + pending.length + trainings.length + Number(!!consents.length) + Number(!!vote) + Number(!!poll) + Number(!!volunteer);

  return (
    <main>
      <h1 className="sr-only">Accueil du club</h1>

      <div className="home-content">
        {/* Score en direct : actualisé pendant un match, ou en attendant le coup d'envoi d'une de mes équipes */}
        {(liveMine.length > 0 || live.length > 0 || bench.some((m) => m.status === "live"))
          ? <AutoRefresh seconds={20} ids={soonIds} version={version} />
          : kickoffSoon && <AutoRefresh seconds={45} ids={soonIds} version={version} />}
        {bench.length > 0 && (
          <section aria-label="Banc de touche" className="grid gap-3 sm:grid-cols-2">
            {bench.map((m) => <BenchCard key={m.id} m={m} now={nowMs()} />)}
          </section>
        )}
        {liveFollowed.length > 0 && (
          <section aria-label="Mes équipes en direct" className="grid gap-3 sm:grid-cols-2">
            {liveFollowed.map((m) => <LiveHero key={m.id} m={m} now={nowMs()} sponsor={m.sponsor} />)}
          </section>
        )}
        {closures.map((c) => (
          <div key={c.day} role="alert" className="card flex items-center gap-3 border-l-[3px] border-l-red-600">
            <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-red-50 text-red-600"><Icon name="alert" /></span>
            <div>
              <p className="font-bold">Terrains fermés {c.isToday ? "aujourd'hui" : "demain"} · {c.reason}</p>
              <p className="mt-1 text-sm text-muted">Les matchs à domicile et les entraînements du {fmtDateOnly(c.day)} sont annulés ou reportés. Vérifie le calendrier de ton équipe.</p>
            </div>
          </div>
        ))}
        {viewer && <PushPrompt />}
        <div className="home-grid">
          {/* Masqué quand un membre connecté n'a rien à faire : pas de place perdue */}
          {(!viewer || actionCount > 0) && (
          <section aria-labelledby="actions-title" className="min-w-0">
            <div className="section-heading">
              <h2 id="actions-title">À toi de jouer</h2>
              {actionCount > 0 && <span className="eyebrow text-muted">{actionCount} action{actionCount > 1 ? "s" : ""}</span>}
            </div>
            <div className="action-panel">
              {!viewer ? (
                <div className="card space-y-4">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-club/10 text-club dark:text-accent"><Icon name="teams" /></span>
                  <div><h3 className="text-base font-semibold">Retrouve tes équipes</h3><p className="mt-2 text-sm leading-relaxed text-muted">Connecte-toi pour tes convocations, tes messages et tes inscriptions.</p></div>
                  <Link href="/connexion" className="btn-primary w-full">Se connecter <Icon name="arrow" className="ml-auto h-4 w-4" /></Link>
                  <p className="text-center text-xs text-muted">Pas encore de compte ? <Link href="/inscription" className="font-semibold text-ink underline underline-offset-4">Nous rejoindre</Link></p>
                </div>
              ) : (
                <>
                  {toConvoke.map((item) => (
                    <div key={item.matchId} className="card space-y-3 border-l-[3px] border-l-accent">
                      <div>
                        <p className="eyebrow text-muted">Convocation à préparer · {item.team}</p>
                        <Link href={`/matchs/${item.matchId}`} className="mt-2 block font-bold">{item.versus} →</Link>
                        <p className="mt-1 text-sm text-muted first-letter:uppercase">{fmtDayShort(item.kickoff)} · {item.draft ? "brouillon pas encore publié" : "aucun joueur prévenu"}</p>
                      </div>
                      <Link href={`/matchs/${item.matchId}/convocation`} className="btn-primary w-full">{item.draft ? "Finir et publier" : "Convoquer"} <Icon name="arrow" className="h-4 w-4" /></Link>
                    </div>
                  ))}
                  {pending.map((item) => (
                    <div key={item.id} className="card space-y-3 border-l-[3px] border-l-accent">
                      <div>
                        <p className="eyebrow text-muted">Convocation à confirmer{item.player ? ` · ${item.player}` : ""}</p>
                        <Link href={`${item.href}#convocation`} className="mt-2 block font-bold">{item.team} · {item.versus} →</Link>
                        <p className="mt-1 text-sm text-muted">{fmtDayShort(item.kickoff)} · Rendez-vous {fmtTime(item.meetAt)}</p>
                      </div>
                      <ConvocationResponse matchId={item.matchId} convocationId={item.convocationId} playerId={item.playerId} />
                    </div>
                  ))}
                  {trainings.map((item) => (
                    <div key={item.id} className="card space-y-3">
                      <div>
                        <p className="eyebrow text-muted">Entraînement · {item.player}</p>
                        <Link href={`/entrainements/${item.trainingId}`} className="mt-2 block font-bold">{item.team} · {fmtDayShort(item.startsAt)} à {fmtTime(item.startsAt)} →</Link>
                      </div>
                      <ActionForm action={respondTraining} done={responseCheer(5)} className="grid grid-cols-2 gap-2">
                        <input type="hidden" name="training_id" value={item.trainingId} />
                        <input type="hidden" name="player_id" value={item.playerId} />
                        <button name="response" value="present" className="btn-primary">✓ Présent</button>
                        <button name="response" value="absent" className="btn-ghost">Absent</button>
                      </ActionForm>
                    </div>
                  ))}
                  {consents.length > 0 && (
                    <div className="card space-y-3">
                      <div>
                        <p className="eyebrow text-muted">Droit à l&apos;image</p>
                        <p className="mt-2 font-bold">
                          {consents.every((c) => !c.player)
                            ? "Acceptes-tu d'apparaître sur les photos du club ?"
                            : `Photos du club : ton accord pour ${consents.map((c) => c.player || "toi").join(" et ")} ?`}
                        </p>
                        <p className="mt-1 text-sm text-muted">Une réponse suffit, modifiable à tout moment.</p>
                      </div>
                      <Link href="/droit-image" className="btn-primary w-full">Répondre <Icon name="arrow" className="h-4 w-4" /></Link>
                    </div>
                  )}
                  {vote && (
                    <div className="card space-y-3">
                      <div><p className="eyebrow text-muted">Homme du match</p><p className="mt-2 font-bold">Qui a fait la différence ?</p><p className="mt-1 text-sm text-muted">{vote.teams?.short_name} · Face à {vote.opponent}</p></div>
                      <Link href={`/matchs/${vote.id}#homme-du-match`} className="btn-primary w-full">Je vote <Icon name="arrow" className="h-4 w-4" /></Link>
                    </div>
                  )}
                  {poll && (
                    <div className="card space-y-3">
                      <div><p className="eyebrow text-muted">Sondage · {poll.teams?.short_name ?? "Tout le club"}</p><p className="mt-2 font-bold">{poll.question}</p></div>
                      <Link href={`/sondages/${poll.id}`} className="btn-primary w-full">Répondre <Icon name="arrow" className="h-4 w-4" /></Link>
                    </div>
                  )}
                  {volunteer && (
                    <div className="card space-y-3">
                      <div><p className="eyebrow text-muted">Le club compte sur toi</p><p className="mt-2 font-bold">{volunteer.title} · {volunteer.remaining} place{volunteer.remaining > 1 ? "s" : ""} à prendre</p><p className="mt-1 text-sm text-muted">{fmtDateTime(volunteer.startsAt)}</p></div>
                      <VolunteerSignup slotId={volunteer.id} />
                    </div>
                  )}
                </>
              )}
            </div>
          </section>
          )}

          <section aria-labelledby="appointment-title" className="min-w-0">
            <div className="section-heading">
              <h2 id="appointment-title">
                {appointment && personalAppointment
                  ? appointment.players.length ? `Prochain match de ${appointment.players.join(" et ")}` : "Mon prochain match"
                  : `Prochain match de la ${club.homeTeamShortName}`}
              </h2>
              <Link href="/matchs" className="text-link" aria-label="Calendrier"><span className="hidden sm:inline">Calendrier</span> <Icon name="calendar" className="h-4 w-4 sm:hidden" /><Icon name="arrow" className="hidden h-3.5 w-3.5 sm:inline" /></Link>
            </div>
            {appointment ? <AppointmentCard appointment={appointment} /> : (
              <div className="soft-panel">
                <span aria-hidden="true" className="soft-panel-icon"><Icon name="calendar" /></span>
                <div>
                  <p className="font-bold">Pas de match programmé</p>
                  <p className="mt-0.5 text-sm text-muted">Le prochain rendez-vous de la {club.homeTeamShortName} s&apos;affichera ici.</p>
                </div>
              </div>
            )}
            {myAppointment && <MyNextMatch appointment={myAppointment} />}
          </section>
        </div>


        {sponsor && <HomeSponsor partner={sponsor} />}

        {live.length > 0 && <section aria-label="Matchs en direct" className="space-y-3"><div className="section-heading"><h2 className="flex items-center gap-2"><span className="h-2 w-2 rounded-full bg-red-600" />En direct</h2><span className="eyebrow text-muted">Au bord du terrain</span></div><div className="grid gap-3 sm:grid-cols-2">{live.map((match) => <MatchCard key={match.id} m={match} />)}</div></section>}

        <div className="home-grid">
          {/* Section masquée quand il n'y a rien à lire, sauf pour un dirigeant (lien « Publier ») */}
          {(news || newsUnavailable || viewer?.profile.is_admin) && (
          <section aria-labelledby="news-title" className="min-w-0">
            <div className="section-heading">
              <h2 id="news-title">Actualités</h2>
              <Link href="/actus" className="text-link">Les actus <Icon name="arrow" className="h-3.5 w-3.5" /></Link>
            </div>
            {news ? (
              <Link href={`/actus/${news.id}`} className="news-feature flex items-stretch">
                {news.image_url ? (
                  // eslint-disable-next-line @next/next/no-img-element -- photo publiée dans le stockage du club
                  <img src={cachedImage(news.image_url)} alt={news.title} width={400} height={400} className="w-28 shrink-0 object-cover sm:w-36" />
                ) : <div className="flex w-28 shrink-0 items-center justify-center sm:w-36" style={{ background: "linear-gradient(150deg, var(--club-primary), var(--club-deep))" }}><Crest size={56} /></div>}
                <div className="min-w-0 flex-1 space-y-2 p-4">
                  <p className="eyebrow text-muted">{news.category ? `${news.category} · ` : "À la une · "}{fmtDayShort(news.published_at)}</p>
                  <h3 className="line-clamp-2 !text-xl">{news.title}</h3>
                  <p className="line-clamp-2 text-sm leading-relaxed text-muted">{news.body}</p>
                  <span className="text-link">Lire <Icon name="arrow" className="h-4 w-4" /></span>
                </div>
              </Link>
            ) : newsUnavailable ? <Empty>Les actualités sont momentanément indisponibles.</Empty> : (
              <p className="flex flex-wrap items-center justify-between gap-x-3 text-sm text-muted">Aucune actualité pour le moment.<Link href="/admin/actus" className="text-link">Publier <Icon name="arrow" className="h-4 w-4" /></Link></p>
            )}
          </section>
          )}

          <section aria-labelledby="club-life-title" className="min-w-0">
            <div className="section-heading">
              <h2 id="club-life-title">La vie du club</h2>
              <Link href="/club" className="text-link">Tout voir <Icon name="arrow" className="h-3.5 w-3.5" /></Link>
            </div>
            {(event || volunteerCall || announcement) && (
            <div className="space-y-3">
              {event && (
                <Link href={`/evenements/${event.id}`} className="card flex items-start gap-3">
                  <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-club/10 text-club dark:text-accent"><Icon name="calendar" /></span>
                  <div><p className="eyebrow text-muted">À ne pas manquer</p><h3 className="mt-2 font-bold">{event.title}</h3><p className="mt-1 text-sm text-muted">{fmtDateTime(event.starts_at)}{event.place ? ` · ${event.place}` : ""}</p><span className="text-link mt-2">Découvrir <Icon name="arrow" className="h-4 w-4" /></span></div>
                </Link>
              )}
              {volunteerCall && (
                <Link href={`/benevoles#creneau-${volunteerCall.id}`} className="card block space-y-2 border-l-[3px] border-l-accent">
                  <p className="eyebrow text-muted">L&apos;esprit d&apos;équipe</p>
                  <h3 className="font-bold">Il manque {volunteerCall.remaining} personne{volunteerCall.remaining > 1 ? "s" : ""} pour {volunteerCall.title.toLocaleLowerCase("fr-FR")}</h3>
                  <p className="text-sm text-muted">{fmtDateTime(volunteerCall.startsAt)} · Chaque coup de main compte.</p>
                  <span className="text-link">Voir le créneau <Icon name="arrow" className="h-4 w-4" /></span>
                </Link>
              )}
              {announcement && <Link href="/messages" className="card block space-y-2"><p className="eyebrow text-muted">Le mot du club</p><h3 className="font-bold">{announcement.title}</h3><p className="line-clamp-2 text-sm text-muted">{announcement.body}</p></Link>}
            </div>
            )}
            <div className="club-tiles">
              <Link href="/stade" className="club-tile"><span aria-hidden="true" className="club-tile-icon"><Icon name="stadium" /></span><small>Rendez-vous</small><strong>au stade</strong></Link>
              {viewer && <Link href="/benevoles" className="club-tile"><span aria-hidden="true" className="club-tile-icon"><Icon name="volunteer" /></span><small>Donner</small><strong>un coup de main</strong></Link>}
              <Link href="/pronostics" className="club-tile"><span aria-hidden="true" className="club-tile-icon"><Icon name="scoreboard" /></span><small>Le jeu des</small><strong>pronostics</strong></Link>
              <Link href="/partenaires" className="club-tile"><span aria-hidden="true" className="club-tile-icon"><Icon name="club" /></span><small>Ceux qui</small><strong>nous soutiennent</strong></Link>
            </div>
          </section>
        </div>
        {/* Membre connecté sur iPhone : l'installation est déjà expliquée en tête (PushPrompt) */}
        <InstallHint skipIos={!!viewer} />
        <LegalLinks />
      </div>
    </main>
  );
}

/** Un côté du rendez-vous : logo sur une ligne commune aux deux équipes, nom en dessous. */
function Side({ name, ours }: { name: string; ours: boolean }) {
  return (
    <div className="flex min-w-0 flex-col items-center gap-1.5 text-center">
      <TeamBadge name={name} ours={ours} size={56} />
      <span className={`line-clamp-2 text-xs leading-tight ${ours ? "font-bold" : "font-medium text-white/85"}`}>{name}</span>
    </div>
  );
}

async function AppointmentCard({ appointment: a }: { appointment: Appointment }) {
  const club = await getClub();
  const tbc = a.timeTbc && !a.meeting;
  const sides = [
    { name: a.isHome === false ? a.opponent ?? "" : club.name, ours: a.isHome !== false },
    { name: a.isHome === false ? club.name : a.opponent ?? "", ours: a.isHome === false },
  ];
  // L'affiche se transforme en bandeau de la page du match à l'ouverture
  const matchId = a.href.startsWith("/matchs/") ? a.href.split("/")[2] : null;
  return (
    <MorphMatch id={matchId ?? ""} on={!!matchId}>
    <div className="match-poster">
      <Link href={a.href} className="relative block px-4 pt-4 pb-5">
        <p className="flex items-center justify-between gap-2 text-white/80" style={{ fontSize: 12 }}>
          <span className="font-semibold first-letter:uppercase">{fmtDay(a.startsAt)}</span>
          <span className="truncate">{[a.team, a.competition || (a.isHome === false ? "À l’extérieur" : "À domicile")].filter(Boolean).join(" · ")}</span>
        </p>
        <div className="mt-4 grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-start gap-2">
          <Side {...sides[0]} />
          {/* Heure centrée sur la ligne des logos (56 px) */}
          <div className="px-1 pt-[7px] text-center">
            <p className="font-sport leading-none font-bold tabular-nums" style={{ fontSize: tbc ? 22 : 42 }}>{tbc ? "À conf." : fmtTime(a.startsAt)}</p>
            <p className="mt-1.5 text-xs font-medium text-white/75">{a.meeting ? "Rendez-vous" : "Coup d’envoi"}</p>
          </div>
          <Side {...sides[1]} />
        </div>
      </Link>
      <div className="relative flex items-center justify-between gap-3 bg-black/20 px-4 py-3 text-xs text-white/85">
        <span className="flex min-w-0 items-center gap-1.5"><Icon name="location" className="h-3.5 w-3.5 shrink-0" /><span className="truncate">{a.place || "Lieu à confirmer"}</span></span>
        {a.destination && <a href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(a.destination)}`} target="_blank" rel="noreferrer" className="shrink-0 font-semibold text-white underline-offset-4 hover:underline">Itinéraire ↗</a>}
      </div>
    </div>
    </MorphMatch>
  );
}

/** Rappel discret de mon prochain match, sous le rendez-vous de l'équipe à la une. */
function MyNextMatch({ appointment: a }: { appointment: Appointment }) {
  const when = a.meeting
    ? `Rendez-vous ${fmtTime(a.startsAt)}`
    : a.timeTbc ? "Horaire à confirmer" : fmtTime(a.startsAt);
  return (
    <Link href={a.href} className="card mt-3 flex items-center gap-3 border-l-[3px] border-l-accent transition-colors hover:border-club/40">
      <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-club/10 text-club dark:text-accent">
        <Icon name="calendar" className="h-5 w-5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="eyebrow block text-muted">Mon prochain match · {a.team}{a.players.length ? ` · ${a.players.join(" et ")}` : ""}</span>
        <span className="mt-1 block truncate font-bold">{a.title}</span>
        <span className="mt-0.5 block text-sm text-muted first-letter:uppercase">{fmtDayShort(a.startsAt)} · {when}</span>
      </span>
      <Icon name="arrow" className="h-4 w-4 shrink-0" />
    </Link>
  );
}
