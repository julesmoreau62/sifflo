import Link from "next/link";
import { requireActive } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Header } from "@/components/ui";
import { PushToggle } from "@/components/PushToggle";
import { updateProfile } from "@/actions/club";
import { SignOutForms } from "@/components/SignOutForms";
import { PlayerCardSettings } from "@/components/PlayerCardSettings";
import { playerPhotoUrl } from "@/lib/player-photo";
import { isAdult } from "@/lib/player-card";
import { Icon } from "@/components/Icon";
import { PlayerAvatar } from "@/components/PlayerAvatar";
import { updateNotifications } from "@/actions/club";
import { CalendarSubscribe } from "@/components/CalendarSubscribe";
import { createCalendarFeed, renewCalendarFeed } from "@/actions/calendar";
import { cachedImage } from "@/lib/images";
import { SubmitButton } from "@/components/SubmitButton";

export const metadata = { title: "Profil" };

export default async function Page() {
  const v = await requireActive();
  const p = v.profile;
  const supabase = await createClient();
  const { data: g } = await supabase.from("guardians").select("player_id").eq("user_id", p.id);
  const childIds = (g ?? []).map((r) => r.player_id);
  // Uniquement mes enfants et moi (un dirigeant voit tous les joueurs via la RLS)
  const [{ data: kids }, { data: teams }, { data: feed }] = await Promise.all([
    supabase
      .from("players")
      .select("id, first_name, last_name, user_id, birth_date, shirt_number, image_consent, card_public, photo_path, strong_foot, joined_year, bio, team_players(teams(short_name))")
      .or(`user_id.eq.${p.id}${childIds.length ? `,id.in.(${childIds.join(",")})` : ""}`),
    supabase.from("teams").select("id, short_name, name").in("id", [...v.staffTeamIds, ...v.followedTeamIds]),
    supabase.from("calendar_feeds").select("token").eq("user_id", p.id).maybeSingle(),
  ]);

  const roles = [
    p.is_admin && "Dirigeant",
    v.staffTeamIds.length && "Éducateur",
    kids?.some((k) => k.user_id !== p.id) && "Parent",
    kids?.some((k) => k.user_id === p.id) && "Joueur",
  ].filter(Boolean);

  return (
    <main>
      <Header title={`${p.first_name} ${p.last_name}`} subtitle={roles.join(" · ") || "Supporter"} />
      <div className="space-y-5 p-4">
        <section className="card space-y-3">
          <h2 className="h2">Notifications</h2>
          <PushToggle />
          <form action={updateNotifications} className="space-y-3 border-t border-line pt-3">
            <p className="text-sm font-semibold">Ce que je reçois</p>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" name="notif_matches" defaultChecked={p.notif_matches} />
              Résultats et changements de match des équipes suivies
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" name="notif_news" defaultChecked={p.notif_news} />
              Actualités importantes du club
            </label>
            <p className="text-xs text-muted">Les convocations, messages d&apos;équipe et annonces du club sont toujours envoyés.</p>
            <SubmitButton className="btn-ghost w-full">Enregistrer mes choix</SubmitButton>
          </form>
        </section>

        {(!!kids?.length || v.staffTeamIds.length > 0) && (
          <section id="agenda" className="card scroll-mt-20 space-y-2">
            <h2 className="h2">Mon agenda</h2>
            <p className="text-sm text-muted">
              Tous les matchs et entraînements de {kids?.some((k) => k.user_id !== p.id) ? "tes enfants" : "tes équipes"} dans l&apos;agenda
              du téléphone, avec l&apos;heure du rendez-vous dès qu&apos;une convocation est publiée.
            </p>
            {feed ? (
              <>
                <CalendarSubscribe path={`/calendrier/famille/${feed.token}.ics`} label="S'abonner à mon agenda" />
                <p className="text-xs text-muted">Ce lien est personnel : ne le partage pas (l&apos;autre parent peut créer le sien).</p>
                <form action={renewCalendarFeed}>
                  <SubmitButton className="text-link text-xs">Changer de lien (l&apos;ancien ne marchera plus)</SubmitButton>
                </form>
              </>
            ) : (
              <form action={createCalendarFeed}>
                <SubmitButton className="btn-ghost w-full">Créer mon agenda</SubmitButton>
              </form>
            )}
          </section>
        )}

        {!!kids?.length && (
          <section className="card space-y-3">
            <h2 className="h2">{kids.some((k) => k.user_id !== p.id) ? "Ma famille" : "Mon espace joueur"}</h2>
            <ul className="space-y-2">
              {kids.map((k) => (
                <li key={k.id}>
                  <Link href={`/famille?enfant=${k.id}`} className="flex items-center gap-3 rounded-xl border border-line p-2.5 text-sm hover:border-club/40">
                    <PlayerAvatar number={k.shirt_number} initial={k.first_name} size={36} />
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold">{k.first_name} {k.last_name} {k.user_id === p.id && "(moi)"}</span>
                      <span className="block truncate text-xs text-muted">
                        {((k.team_players as unknown as { teams: { short_name: string } | null }[]) ?? []).map((t) => t.teams?.short_name).filter(Boolean).join(", ") || "Pas encore dans une équipe"}
                      </span>
                    </span>
                    <Icon name="arrow" className="h-4 w-4 shrink-0 text-muted" />
                  </Link>
                </li>
              ))}
            </ul>
            <p className="text-xs text-muted">Dossier, cotisation, absences et mots de l&apos;éducateur sont dans l&apos;onglet {kids.some((k) => k.user_id !== p.id) ? "Famille" : "Ma saison"}.</p>
            {kids
              .filter((k) => k.user_id === p.id && isAdult(k.birth_date))
              .map((k) => (
                <PlayerCardSettings
                  key={`card-${k.id}`}
                  playerId={k.id}
                  photoUrl={cachedImage(playerPhotoUrl(k.photo_path))}
                  cardPublic={k.card_public}
                  consent={k.image_consent}
                  profile={k}
                />
              ))}
          </section>
        )}

        {!!teams?.length && (
          <section className="card space-y-2">
            <h2 className="h2">Équipes suivies et encadrées</h2>
            <div className="flex flex-wrap gap-2">
              {teams.map((t) => (
                <Link key={t.id} href={`/equipes/${t.id}`} className="chip pill-on px-3 py-1.5 text-sm">
                  {t.short_name}
                </Link>
              ))}
            </div>
          </section>
        )}

        <form action={updateProfile} className="card space-y-3">
          <h2 className="h2">Mes informations</h2>
          <div className="grid grid-cols-2 gap-2">
            <input className="input" name="first_name" defaultValue={p.first_name} required autoComplete="given-name" />
            <input className="input" name="last_name" defaultValue={p.last_name} required autoComplete="family-name" />
          </div>
          <input className="input" name="phone" type="tel" defaultValue={p.phone ?? ""} placeholder="Téléphone" autoComplete="tel" />
          <SubmitButton className="btn-primary w-full">Enregistrer</SubmitButton>
        </form>

        <SignOutForms />
      </div>
    </main>
  );
}
