import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getViewer, canManageTeam } from "@/lib/auth";
import { Header } from "@/components/ui";
import { PlayerCardView } from "@/components/PlayerCardView";
import { ShareImage } from "@/components/ShareImage";
import { loadPlayerCard } from "@/lib/player-card-data";
import { playerPhotoUrl } from "@/lib/player-photo";
import { getClub } from "@/lib/club";
import { seasonStart } from "@/lib/sport-data";
import { cachedImage } from "@/lib/images";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const club = await getClub();
  const c = await loadPlayerCard((await params).id);
  return { title: c ? `${c.career.first_name} ${c.career.last_name} · ${club.shortName}` : "Joueur" };
}

/** Assiduité de la saison : rendue par la base au joueur majeur et à son encadrement seulement (sinon null). */
async function loadAttendance(playerId: string, since: string) {
  const supabase = await createClient();
  const { data } = await supabase.rpc("player_attendance", { p_player: playerId, p_since: since });
  const row = (data as { sessions: number; attended: number }[] | null)?.[0];
  return row && row.sessions > 0 ? row : null;
}

/** Le joueur lui-même ? (la carte ne contient pas son compte) */
async function isOwnCard(playerId: string, userId: string) {
  const supabase = await createClient();
  const { data } = await supabase.from("players").select("id").eq("id", playerId).eq("user_id", userId).maybeSingle();
  return !!data;
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [c, club, v] = await Promise.all([loadPlayerCard(id), getClub(), getViewer()]);
  if (!c) notFound();
  const card = c.season;
  const team = card.teams[0];
  const canEdit = card.teams.some((t) => canManageTeam(v, t.id));
  const [isMe, attendance] = v
    ? await Promise.all([isOwnCard(id, v.profile.id), loadAttendance(id, seasonStart(club.season))])
    : [false, null];

  return (
    <main>
      <Header title={`${card.first_name} ${card.last_name}`} subtitle={card.teams.map((t) => t.name).join(" · ")} back={team ? `/equipes/${team.id}` : "/equipes"} />
      <div className="space-y-6 p-4">
        <PlayerCardView card={card} career={c.career} photo={cachedImage(playerPhotoUrl(card.photo_path))} />

        {attendance && (
          <section className="card space-y-2">
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="h2">Assiduité aux entraînements</h2>
              <span className="text-lg font-bold tabular-nums">{Math.round((100 * attendance.attended) / attendance.sessions)} %</span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-line">
              <div className="h-full rounded-full bg-club" style={{ width: `${(100 * attendance.attended) / attendance.sessions}%` }} />
            </div>
            <p className="text-xs text-muted">
              Présent à {attendance.attended} entraînement{attendance.attended > 1 ? "s" : ""} sur {attendance.sessions} cette saison (séances où
              l&apos;appel a été fait). Visible seulement {isMe ? "de toi et de ton encadrement" : "du joueur et de son encadrement"}.
            </p>
          </section>
        )}

        <div className="space-y-2">
          <ShareImage
            url={`/visuels/joueur/${card.id}`}
            filename={`carte-${card.last_name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.png`}
            title={`${card.first_name} ${card.last_name} · ${club.shortName}`}
            label="Partager la carte en image"
          />
          {isMe && (
            <Link href="/profil" className="btn-ghost w-full">
              Compléter mon profil et ma photo
            </Link>
          )}
          {canEdit && team && !isMe && (
            <Link href={`/admin/equipes/${team.id}`} className="btn-ghost w-full">
              Photo, profil et visibilité de la carte (Gérer l&apos;équipe)
            </Link>
          )}
        </div>
      </div>
    </main>
  );
}
