import Link from "next/link";
import { PlayerAvatar } from "@/components/PlayerAvatar";
import { notFound } from "next/navigation";
import { getViewer, canManageTeam } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Header, MatchCard, Empty, type MatchRow } from "@/components/ui";
import { fmtDayShort, fmtTime, WEEKDAYS, nowMs } from "@/lib/dates";
import { toggleFollow, setTrainingCancelled, sendTeamMessage } from "@/actions/club";
import { TeamStats } from "@/components/TeamStats";
import { TeamLeaders } from "@/components/TeamLeaders";
import { CalendarSubscribe } from "@/components/CalendarSubscribe";
import { playerPhotoUrl } from "@/lib/player-photo";
import { cachedImage } from "@/lib/images";
import { SubmitButton } from "@/components/SubmitButton";
import { sharedRead, must } from "@/lib/public-cache";
import type { SupabaseClient } from "@supabase/supabase-js";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
import type { MyChat } from "@/lib/team-chat";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const v = await getViewer();
  const active = v?.profile.status === "active";
  const staff = canManageTeam(v, id);
  const member = staff || !!v?.memberTeamIds.includes(id);
  const supabase = await createClient();

  // Les séances sont générées trois semaines à l'avance par la tâche quotidienne (api/cron/benevoles)
  // et à chaque modification d'un créneau (actions/admin.ts) : rien à écrire ici.

  const nowIso = new Date(nowMs() - 2 * 3600 * 1000).toISOString();
  // Partie publique (équipe, matchs, créneaux, séances, cartes) : partagée 60 s entre les visiteurs
  // (src/lib/public-cache.ts) ; l'encadrement la relit avec sa session pour voir tout de suite ses changements.
  const readPublic = async (db: SupabaseClient) => {
    if (!UUID.test(id)) return { team: null, matches: [], slots: [], trainings: [], cards: [] };
    const [team, matches, slots, trainings, cards] = await Promise.all([
      db.from("teams").select("*").eq("id", id).maybeSingle(),
      db
        .from("matches")
        .select("id, team_id, kind, ends_at, opponent, is_home, kickoff, time_tbc, venue, competition, status, score_for, score_against, teams(short_name, name)")
        .eq("team_id", id)
        .gte("kickoff", nowIso)
        .order("kickoff")
        .limit(3),
      db.from("training_slots").select("*").eq("team_id", id).order("weekday"),
      db.from("trainings").select("*").eq("team_id", id).gte("starts_at", nowIso).order("starts_at").limit(6),
      db.rpc("team_public_players", { p_team: id }),
    ]);
    return { team: must(team, "Équipe"), matches: must(matches, "Matchs"), slots: must(slots, "Créneaux"), trainings: must(trainings, "Séances"), cards: must(cards, "Cartes") };
  };
  const [{ team, matches, slots, trainings, cards }, staffNames, roster] = await Promise.all([
    staff ? readPublic(supabase) : sharedRead(`equipes/${id}`, 60, supabase, readPublic),
    active ? supabase.rpc("team_staff_names", { p_team: id }) : Promise.resolve({ data: [] }),
    member ? supabase.rpc("team_roster", { p_team: id }) : Promise.resolve({ data: [] }),
  ]);
  const publicCards = (cards ?? []) as { player_id: string; first_name: string; last_name: string; shirt_number: number | null; player_position: string | null; photo_path: string | null }[];
  const cardIds = new Set(publicCards.map((c) => c.player_id));
  if (!team) notFound();
  const following = !!v?.followedTeamIds.includes(id);
  // Chat d'équipe : la base ne le propose qu'à l'encadrement et aux joueurs majeurs d'une équipe senior
  const chat = active && member ? (((await supabase.rpc("my_team_chats")).data ?? []) as MyChat[]).find((c) => c.team_id === id) : undefined;

  return (
    <main>
      <Header title={team.name} subtitle={team.category ?? undefined} back="/equipes" />
      <div className="space-y-6 p-4">
        {active && !member && (
          <form action={toggleFollow}>
            <input type="hidden" name="team_id" value={id} />
            <SubmitButton className={following ? "btn-ghost w-full" : "btn-accent w-full"}>
              {following ? "★ Équipe suivie · ne plus suivre" : "☆ Suivre cette équipe (notifications)"}
            </SubmitButton>
          </form>
        )}

        {!!staffNames.data?.length && (
          <p className="text-sm text-muted">
            Éducateurs : {(staffNames.data as { display_name: string }[]).map((s) => s.display_name).join(", ")}
          </p>
        )}

        {chat && (
          <Link href={`/equipes/${id}/chat`} className="card flex items-center justify-between py-3">
            <span className="font-semibold">💬 Chat de l&apos;équipe</span>
            <span className="text-sm text-muted">{chat.unread ? `${chat.unread} nouveau${chat.unread > 1 ? "x" : ""} →` : "Ouvrir →"}</span>
          </Link>
        )}

        <section className="space-y-2">
          <h2 className="h2">Prochains matchs</h2>
          {!matches?.length && <Empty>Aucun match programmé.</Empty>}
          {(matches as unknown as MatchRow[] | null)?.map((m) => <MatchCard key={m.id} m={m} morph />)}
          <Link href={`/matchs?equipe=${id}&vue=resultats`} className="block text-center text-sm text-muted underline">
            Voir les résultats
          </Link>
          <CalendarSubscribe path={`/calendrier/${id}.ics`} label="S'abonner (matchs + entraînements)" />
        </section>

        <TeamStats teamId={id} up={team.standings_up} down={team.standings_down} />
        <TeamLeaders teamId={id} />

        {publicCards.length > 0 && (
          <section className="space-y-2">
            <h2 className="h2">Les joueurs</h2>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
              {publicCards.map((c) => {
                const photo = cachedImage(playerPhotoUrl(c.photo_path));
                return (
                  <Link key={c.player_id} href={`/joueurs/${c.player_id}`} className="overflow-hidden rounded-xl bg-club text-white ring-1 ring-accent/60">
                    <div className="relative aspect-[4/5]">
                      {photo ? (
                        // eslint-disable-next-line @next/next/no-img-element -- vignette déjà réduite
                        <img src={photo} alt="" loading="lazy" className="h-full w-full object-cover" />
                      ) : (
                        <div className="flex h-full items-center justify-center">
                          <PlayerAvatar onDark initial={c.first_name} size={84} />
                        </div>
                      )}
                      {c.shirt_number != null && (
                        <span className="absolute left-1.5 top-1 text-lg font-black text-accent drop-shadow">{c.shirt_number}</span>
                      )}
                    </div>
                    <div className="px-2 py-1.5 text-xs leading-tight">
                      <div className="truncate">{c.first_name}</div>
                      <div className="truncate font-bold uppercase">{c.last_name}</div>
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>
        )}

        <section className="space-y-2">
          <h2 className="h2">Entraînements</h2>
          {!!slots?.length && (
            <p className="text-sm text-muted">
              {slots.map((s) => `${WEEKDAYS[s.weekday]} ${s.start_time.slice(0, 5)}–${s.end_time.slice(0, 5)}`).join(" · ")}
            </p>
          )}
          {!trainings?.length && (
            <Empty>
              {slots?.length ? "Aucune séance prévue dans les trois prochaines semaines." : "Aucun créneau d'entraînement renseigné."}
            </Empty>
          )}
          {trainings?.map((t) => (
            <div key={t.id} className={`card flex items-center justify-between gap-2 py-3 ${t.cancelled ? "opacity-70" : ""}`}>
              <Link href={`/entrainements/${t.id}`} className="min-w-0 flex-1">
                <div className={`font-semibold first-letter:uppercase ${t.cancelled ? "line-through" : ""}`}>
                  {fmtDayShort(t.starts_at)} · {fmtTime(t.starts_at)}–{fmtTime(t.ends_at)}
                </div>
                <div className="text-sm text-muted">
                  {t.cancelled ? <span className="font-semibold text-red-600">Annulé{t.cancel_reason ? ` · ${t.cancel_reason}` : ""}</span> : t.place}
                </div>
                {member && !t.cancelled && (
                  <div className="mt-1 text-xs font-semibold text-club underline underline-offset-4 dark:text-accent">
                    {staff ? "Présences et appel →" : "Qui vient ? Répondre →"}
                  </div>
                )}
              </Link>
              {staff &&
                (t.cancelled ? (
                  <form action={setTrainingCancelled}>
                    <input type="hidden" name="training_id" value={t.id} />
                    <input type="hidden" name="cancelled" value="0" />
                    <SubmitButton className="btn-ghost text-xs">Rétablir</SubmitButton>
                  </form>
                ) : (
                  <details className="relative">
                    <summary className="btn-ghost cursor-pointer list-none text-xs">Annuler</summary>
                    <form action={setTrainingCancelled} className="absolute right-0 z-10 mt-2 w-64 space-y-2 rounded-xl border border-line bg-card p-3 shadow-lg">
                      <input type="hidden" name="training_id" value={t.id} />
                      <input type="hidden" name="cancelled" value="1" />
                      <input className="input" name="reason" placeholder="Motif (terrain gelé…)" />
                      <SubmitButton className="btn-danger w-full">Annuler et prévenir</SubmitButton>
                    </form>
                  </details>
                ))}
            </div>
          ))}
        </section>

        {staff && (
          <section className="space-y-2">
            <h2 className="h2">Message à l&apos;équipe</h2>
            <form action={sendTeamMessage} className="card space-y-2">
              <input type="hidden" name="team_id" value={id} />
              <select name="audience" className="input">
                <option value="all">À tous (parents et joueurs)</option>
                <option value="parents">Aux parents</option>
                <option value="players">Aux joueurs</option>
              </select>
              <input className="input" name="title" placeholder="Titre" required />
              <textarea className="input" name="body" rows={3} placeholder="Message" required />
              <SubmitButton className="btn-primary w-full">Envoyer avec notification</SubmitButton>
              <p className="text-xs text-muted">Tu verras qui l&apos;a lu dans Messages, et pourras relancer les autres.</p>
            </form>
            <Link href="/sondages/nouveau" className="btn-ghost w-full">
              Créer un sondage
            </Link>
          </section>
        )}

        {member && (
          <section className="space-y-2">
            <h2 className="h2">Effectif</h2>
            {!roster.data?.length && <Empty>Effectif non renseigné.</Empty>}
            <ul className="card divide-y divide-line py-1">
              {(roster.data as { player_id: string; display_name: string; shirt_number: number | null; player_position: string | null }[] | null)?.map((p) => (
                <li key={p.player_id} className="flex justify-between py-2 text-sm">
                  <span>
                    <span className="mr-2 inline-block w-6 text-right font-bold text-muted">{p.shirt_number ?? ""}</span>
                    {cardIds.has(p.player_id) ? (
                      <Link href={`/joueurs/${p.player_id}`} className="underline underline-offset-4">
                        {p.display_name}
                      </Link>
                    ) : (
                      p.display_name
                    )}
                  </span>
                  <span className="text-muted">{p.player_position}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {staff && (
          <Link href={`/admin/equipes/${id}`} className="btn-ghost w-full">
            Gérer l&apos;effectif et les créneaux
          </Link>
        )}
      </div>
    </main>
  );
}
