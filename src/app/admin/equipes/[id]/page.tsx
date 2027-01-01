import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { requireStaff, canManageTeam } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Header, Empty } from "@/components/ui";
import { WEEKDAYS, fmtDayShort } from "@/lib/dates";
import { ConfirmButton } from "@/components/ConfirmButton";
import {
  updateTeam,
  deleteTeam,
  addPlayer,
  updatePlayer,
  removePlayerFromTeam,
  addSlot,
  deleteSlot,
} from "@/actions/admin";
import { saveStandings } from "@/actions/standings";
import { getClub } from "@/lib/club";
import { isComplete, type Licence } from "@/lib/licences";
import { loadPlayingTime } from "@/lib/sport-data";
import { RosterImport } from "./RosterImport";
import { PlayerCardSettings } from "@/components/PlayerCardSettings";
import { loadPlayerNotes, PlayerNoteForm, PlayerNotesList } from "@/components/PlayerNotes";
import { playerPhotoUrl } from "@/lib/player-photo";
import { isAdult } from "@/lib/player-card";
import { InviteLink } from "@/components/InviteLink";
import { TeamDuties } from "@/components/TeamDuties";
import { cachedImage } from "@/lib/images";
import { SubmitButton } from "@/components/SubmitButton";

function age(birth: string | null) {
  if (!birth) return null;
  const b = new Date(birth);
  const n = new Date();
  return n.getFullYear() - b.getFullYear() - (n < new Date(n.getFullYear(), b.getMonth(), b.getDate()) ? 1 : 0);
}

async function StandingsEditor({ teamId, up, down }: { teamId: string; up: number; down: number }) {
  const club = await getClub();
  const supabase = await createClient();
  const { data: rows } = await supabase.from("standings").select("*").eq("team_id", teamId).order("position");
  const text = (rows ?? [])
    .map((r) => [r.position, r.team_name, r.played, r.won, r.drawn, r.lost, r.goals_for, r.goals_against, r.points].join("\t"))
    .join("\n");
  return (
    <section id="classement" className="scroll-mt-24 space-y-2">
      <h2 className="h2">Classement</h2>
      <form action={saveStandings} className="card space-y-2">
        <input type="hidden" name="team_id" value={teamId} />
        <p className="text-xs text-muted">
          Colle le classement depuis le site du district : une ligne par équipe (rang, nom, J, G, N, P, BP, BC, Pts).
          Le club est surligné automatiquement.
        </p>
        <textarea
          className="input font-mono text-xs"
          name="table"
          rows={8}
          defaultValue={text}
          placeholder={"1\tAS Voisins\t8\t6\t1\t1\t20\t8\t19\n2\t" + club.name + "\t8\t5\t2\t1\t18\t9\t17"}
        />
        <div className="grid grid-cols-3 gap-2">
          <input type="hidden" name="club_name" value={club.name} />
          <label className="text-xs text-muted">
            Montée
            <input className="input" type="number" name="up" min={0} defaultValue={up} />
          </label>
          <label className="text-xs text-muted">
            Relégation
            <input className="input" type="number" name="down" min={0} defaultValue={down} />
          </label>
          <SubmitButton className="btn-ghost self-end">Enregistrer</SubmitButton>
        </div>
      </form>
    </section>
  );
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const club = await getClub();
  const { id } = await params;
  const v = await requireStaff();
  if (!canManageTeam(v, id)) redirect("/admin/equipes");
  const supabase = await createClient();

  const [{ data: team }, { data: tp }, { data: slots }, { data: attendance }, { data: lic }, { data: invite }] = await Promise.all([
    supabase.from("teams").select("*").eq("id", id).single(),
    supabase
      .from("team_players")
      .select("players(id, first_name, last_name, birth_date, shirt_number, position, image_consent, image_consent_at, user_id, card_public, photo_path, strong_foot, joined_year, bio)")
      .eq("team_id", id),
    supabase.from("training_slots").select("*").eq("team_id", id).order("weekday").order("start_time"),
    supabase.rpc("team_attendance", { p_team: id }),
    supabase.from("player_licences").select("player_id, licence_ok, fee_paid, health").eq("season", club.season),
    supabase.from("team_invites").select("code").eq("team_id", id).maybeSingle(),
  ]);
  if (!team) notFound();

  type Pl = {
    id: string;
    first_name: string;
    last_name: string;
    birth_date: string | null;
    shirt_number: number | null;
    position: string | null;
    image_consent: boolean;
    image_consent_at: string | null;
    card_public: boolean;
    photo_path: string | null;
    strong_foot: string | null;
    joined_year: number | null;
    bio: string | null;
  };
  const players = ((tp ?? []).map((r) => r.players) as unknown as Pl[])
    .filter(Boolean)
    .sort((a, b) => (a.shirt_number ?? 999) - (b.shirt_number ?? 999) || a.last_name.localeCompare(b.last_name));

  const [playTime, notes] = await Promise.all([loadPlayingTime(supabase, id, team.half_minutes), loadPlayerNotes(players.map((p) => p.id))]);
  const licences = new Map((lic ?? []).map((l) => [l.player_id, l as Licence]));
  const incomplete = players.filter((p) => !isComplete(licences.get(p.id))).length;

  return (
    <main>
      <Header title={team.name} subtitle="Gestion de l'équipe" back="/admin/equipes" />
      <div className="space-y-6 p-4">
        {/* Sommaire : la page est longue, l'effectif est tout en bas */}
        <nav aria-label="Sections de la page" className="-mx-4 flex gap-2 overflow-x-auto px-4">
          {[
            ["#effectif", `Effectif (${players.length})`],
            ["#inviter", "Inviter les familles"],
            ["#creneaux", "Créneaux"],
            ...(playTime.matches > 0 ? [["#temps-de-jeu", "Temps de jeu"]] : []),
            ["#classement", "Classement"],
          ].map(([href, label]) => (
            <a key={href} href={href} className="chip min-h-10 shrink-0 border border-line bg-card px-3 text-xs text-muted hover:border-club/40">
              {label}
            </a>
          ))}
        </nav>
        {v.profile.is_admin && (
          <form action={updateTeam} className="card space-y-2">
            <h2 className="h2">Équipe</h2>
            <input type="hidden" name="team_id" value={id} />
            <input className="input" name="name" defaultValue={team.name} required />
            <div className="grid grid-cols-3 gap-2">
              <input className="input" name="short_name" defaultValue={team.short_name} maxLength={6} />
              <input className="input" name="category" defaultValue={team.category ?? ""} placeholder="Catégorie" />
              <input className="input" name="sort_order" type="number" defaultValue={team.sort_order} />
            </div>
            <label className="flex items-center gap-2 text-sm text-muted">
              Durée d&apos;une mi-temps (min)
              <input className="input w-20" name="half_minutes" type="number" min={5} max={60} defaultValue={team.half_minutes} />
            </label>
            <SubmitButton className="btn-ghost">Enregistrer</SubmitButton>
          </form>
        )}

        {players.length > 0 && (
          <Link href={`/admin/equipes/${id}/licences`} className="card flex items-center justify-between py-3">
            <span>
              <span className="font-semibold">Dossiers de licence</span>
              <span className="block text-xs text-muted">Licence, cotisation, santé · saison {club.season}</span>
            </span>
            <span className={`chip ${incomplete ? "bg-amber-100 text-amber-800" : "bg-green-100 text-green-800"}`}>
              {incomplete ? `${incomplete} incomplet${incomplete > 1 ? "s" : ""}` : "tous complets"}
            </span>
          </Link>
        )}

        <Link href={`/admin/equipes/${id}/progression`} className="card flex items-center justify-between py-3">
          <span>
            <span className="font-semibold">Progression des joueurs</span>
            <span className="block text-xs text-muted">Ressenti après match, objectifs, compétences, postes préférés</span>
          </span>
          <span className="text-muted">›</span>
        </Link>

        <section id="inviter" className="card scroll-mt-24 space-y-2">
          <h2 className="h2">Inviter les familles</h2>
          <p className="text-xs text-muted">
            Envoie ce lien aux parents (groupe de l&apos;équipe, e-mail, affiche). Ils créent leur compte et nomment leur enfant ; le secrétariat
            valide et rattache en un geste. Le lien ne donne aucun accès tant que ce n&apos;est pas fait.
          </p>
          <InviteLink teamId={id} teamName={team.name} initialCode={invite?.code ?? null} />
        </section>

        <TeamDuties teamId={id} />

        <StandingsEditor teamId={id} up={team.standings_up} down={team.standings_down} />

        <section id="creneaux" className="scroll-mt-24 space-y-2">
          <h2 className="h2">Créneaux d&apos;entraînement</h2>
          <p className="text-xs text-muted">Les séances sont créées automatiquement trois semaines à l&apos;avance.</p>
          {slots?.map((s) => (
            <form key={s.id} action={deleteSlot} className="card flex items-center justify-between py-3">
              <input type="hidden" name="team_id" value={id} />
              <input type="hidden" name="slot_id" value={s.id} />
              <span className="text-sm">
                <b>{WEEKDAYS[s.weekday]}</b> {s.start_time.slice(0, 5)}–{s.end_time.slice(0, 5)}
                {s.place ? ` · ${s.place}` : ""}
              </span>
              <SubmitButton className="text-sm text-red-600">Supprimer</SubmitButton>
            </form>
          ))}
          <form action={addSlot} className="card grid grid-cols-2 gap-2">
            <input type="hidden" name="team_id" value={id} />
            <select name="weekday" className="input col-span-2" defaultValue="3">
              {WEEKDAYS.slice(1).map((d, i) => (
                <option key={d} value={i + 1}>
                  {d}
                </option>
              ))}
            </select>
            <input className="input" type="time" name="start_time" defaultValue="18:00" required />
            <input className="input" type="time" name="end_time" defaultValue="19:30" required />
            <input className="input col-span-2" name="place" placeholder="Terrain (ex. Synthétique)" />
            <SubmitButton className="btn-ghost col-span-2">Ajouter le créneau</SubmitButton>
          </form>
        </section>

        {(() => {
          const rows = (attendance ?? []) as { player_id: string; sessions: number; attended: number }[];
          const sessions = rows[0]?.sessions ?? 0;
          if (!sessions) return null;
          const named = rows
            .map((r) => ({ ...r, p: players.find((p) => p.id === r.player_id) }))
            .filter((r) => r.p)
            .sort((a, b) => b.attended - a.attended || a.p!.first_name.localeCompare(b.p!.first_name));
          return (
            <section id="assiduite" className="scroll-mt-24 space-y-2">
              <h2 className="h2">Assiduité aux entraînements</h2>
              <p className="text-xs text-muted">
                Sur {sessions} séance{sessions > 1 ? "s" : ""} dont l&apos;appel a été fait. Visible de l&apos;encadrement uniquement.
              </p>
              <ul className="card divide-y divide-line py-1 text-sm">
                {named.map((r) => {
                  const pct = Math.round((100 * r.attended) / sessions);
                  return (
                    <li key={r.player_id} className="flex items-center justify-between gap-3 py-2">
                      <span>
                        {r.p!.first_name} {r.p!.last_name}
                      </span>
                      <span className="flex items-center gap-2 tabular-nums">
                        <span className="h-1.5 w-20 overflow-hidden rounded-full bg-line">
                          <span className="block h-full bg-club dark:bg-accent" style={{ width: `${pct}%` }} />
                        </span>
                        <span className="w-16 text-right text-muted">
                          {r.attended}/{sessions}
                        </span>
                      </span>
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })()}

        {playTime.matches > 0 && (
          <section id="temps-de-jeu" className="scroll-mt-24 space-y-2">
            <h2 className="h2">Temps de jeu de la saison</h2>
            <p className="text-xs text-muted">
              Sur {playTime.matches} match{playTime.matches > 1 ? "s" : ""} joué{playTime.matches > 1 ? "s" : ""} avec une composition.
              Le pourcentage compare les minutes jouées aux minutes des matchs où le joueur était sur la feuille. Visible de
              l&apos;encadrement uniquement.
            </p>
            <ul className="card divide-y divide-line py-1 text-sm">
              {players
                .map((p) => ({ p, t: playTime.byPlayer.get(p.id) }))
                .sort((a, b) => (a.t?.minutes ?? 0) - (b.t?.minutes ?? 0) || a.p.first_name.localeCompare(b.p.first_name))
                .map(({ p, t }) => {
                  const pct = t?.squadMinutes ? Math.round((100 * t.minutes) / t.squadMinutes) : 0;
                  return (
                    <li key={p.id} className="flex items-center justify-between gap-3 py-2">
                      <span className="min-w-0">
                        {p.first_name} {p.last_name}
                        <span className="block text-xs text-muted">
                          {t ? `${t.matches} match${t.matches > 1 ? "s" : ""} · ${t.starts} titulaire` : "Jamais sur la feuille"}
                        </span>
                      </span>
                      <span className="flex items-center gap-2 tabular-nums">
                        <span className="h-1.5 w-20 overflow-hidden rounded-full bg-line">
                          <span className="block h-full bg-club dark:bg-accent" style={{ width: `${pct}%` }} />
                        </span>
                        <span className="w-20 text-right text-muted">
                          {t?.minutes ?? 0}&apos; · {pct}%
                        </span>
                      </span>
                    </li>
                  );
                })}
            </ul>
          </section>
        )}

        <section id="effectif" className="scroll-mt-24 space-y-2">
          <h2 className="h2">Effectif ({players.length})</h2>
          {!players.length && <Empty>Aucun joueur. Importe la liste ou ajoute-les un par un ci-dessous.</Empty>}
          {players.map((p) => {
            const a = age(p.birth_date);
            return (
              <details key={p.id} className="card py-3">
                <summary className="flex cursor-pointer list-none items-center justify-between">
                  <span>
                    <span className="mr-2 inline-block w-6 text-right font-bold text-muted">{p.shirt_number ?? ""}</span>
                    {p.first_name} {p.last_name}
                    {a != null && a < 18 && <span className="chip ml-2 bg-line text-muted">mineur</span>}
                    {!p.image_consent && (
                      <span className={`chip ml-1 ${p.image_consent_at ? "bg-red-100 text-red-700" : "bg-line text-muted"}`}>
                        {p.image_consent_at ? "photo refusée" : "photo : sans réponse"}
                      </span>
                    )}
                  </span>
                  <span className="text-sm text-muted">{p.position}</span>
                </summary>
                <form action={updatePlayer} className="mt-3 grid grid-cols-2 gap-2 border-t border-line pt-3">
                  <input type="hidden" name="team_id" value={id} />
                  <input type="hidden" name="player_id" value={p.id} />
                  <input className="input" name="first_name" defaultValue={p.first_name} required autoComplete="off" />
                  <input className="input" name="last_name" defaultValue={p.last_name} required autoComplete="off" />
                  <input className="input" type="date" name="birth_date" defaultValue={p.birth_date ?? ""} />
                  <input className="input" type="number" name="shirt_number" defaultValue={p.shirt_number ?? ""} placeholder="N°" />
                  <input className="input col-span-2" name="position" defaultValue={p.position ?? ""} placeholder="Poste" />
                  <label className="col-span-2 flex items-center gap-2 text-sm">
                    <input type="checkbox" name="image_consent" defaultChecked={p.image_consent} />
                    Droit à l&apos;image accordé (formulaire papier)
                  </label>
                  <p className="col-span-2 text-xs text-muted">
                    {p.image_consent_at
                      ? `${p.image_consent ? "Accordé" : "Refusé"} le ${fmtDayShort(p.image_consent_at)}.`
                      : "Pas encore de réponse : le parent peut répondre depuis son profil."}
                  </p>
                  <SubmitButton className="btn-ghost">Enregistrer</SubmitButton>
                </form>
                {isAdult(p.birth_date) && (
                  <div className="mt-3">
                    <PlayerCardSettings
                      playerId={p.id}
                      teamId={id}
                      photoUrl={cachedImage(playerPhotoUrl(p.photo_path))}
                      cardPublic={p.card_public}
                      consent={p.image_consent}
                      profile={p}
                    />
                  </div>
                )}
                <div className="mt-3 space-y-2 border-t border-line pt-3">
                  <div className="text-sm font-semibold">
                    Mots au joueur{(notes.get(p.id)?.length ?? 0) > 0 ? ` (${notes.get(p.id)!.length})` : ""}
                  </div>
                  <PlayerNotesList notes={notes.get(p.id) ?? []} manage={{ teamId: id, viewerId: v.profile.id, isAdmin: v.profile.is_admin }} />
                  <PlayerNoteForm playerId={p.id} teamId={id} />
                </div>
                <form action={removePlayerFromTeam} className="mt-2 text-right">
                  <input type="hidden" name="team_id" value={id} />
                  <input type="hidden" name="player_id" value={p.id} />
                  <SubmitButton className="text-sm text-red-600">Retirer de l&apos;équipe</SubmitButton>
                </form>
              </details>
            );
          })}

          <RosterImport teamId={id} />

          <form action={addPlayer} className="card grid grid-cols-2 gap-2">
            <h3 className="col-span-2 font-semibold">Ajouter un joueur</h3>
            <input type="hidden" name="team_id" value={id} />
            <input className="input" name="first_name" placeholder="Prénom" required autoComplete="off" />
            <input className="input" name="last_name" placeholder="Nom" required autoComplete="off" />
            <label className="col-span-2 text-xs text-muted">
              Date de naissance (sert à protéger les mineurs)
              <input className="input mt-1" type="date" name="birth_date" />
            </label>
            <input className="input" type="number" name="shirt_number" placeholder="N°" />
            <input className="input" name="position" placeholder="Poste" />
            <label className="col-span-2 flex items-center gap-2 text-sm">
              <input type="checkbox" name="image_consent" /> Droit à l&apos;image accordé
            </label>
            <SubmitButton className="btn-primary col-span-2">Ajouter</SubmitButton>
          </form>
        </section>

        {v.profile.is_admin && (
          <form action={deleteTeam}>
            <input type="hidden" name="team_id" value={id} />
            <ConfirmButton className="btn-danger w-full" message="Supprimer définitivement l'équipe, ses matchs et ses convocations ?">
              Supprimer l&apos;équipe et ses matchs
            </ConfirmButton>
          </form>
        )}
      </div>
    </main>
  );
}
