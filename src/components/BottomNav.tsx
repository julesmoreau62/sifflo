import { getViewer, hasGestion, isTreasurer, isSecretary } from "@/lib/auth";
import { NavLinks } from "./NavLinks";
import { Crest } from "./ui";
import { getClub } from "@/lib/club";
import { getGestionCounts, gestionBadges } from "@/lib/gestion";
import { getUnreadCount } from "@/lib/unread";
import { loadEngagement } from "@/lib/engagement-data";
import { getFamily, familyTabLabel } from "@/lib/family";
import { levelsFor } from "@/lib/engagement";
import { LevelWatcher } from "./Celebration";

export async function BottomNav() {
  const v = await getViewer();
  const active = v?.profile.status === "active";
  const isStaff = hasGestion(v);
  const access = { admin: !!active && v.profile.is_admin, educator: !!active && v.staffTeamIds.length > 0, treasurer: isTreasurer(v), secretary: isSecretary(v) };
  const club = await getClub();
  // Pastilles de la barre latérale (grand écran) : seulement pour qui a accès à « Gérer »
  const [badges, unread, engagement, family] = await Promise.all([
    isStaff ? getGestionCounts().then(gestionBadges) : Promise.resolve({}),
    getUnreadCount(v),
    // Niveau : une fine barre dans l'en-tête (rien si la base ne répond pas)
    active ? loadEngagement().catch(() => null) : Promise.resolve(null),
    // Parent ou joueur : l'onglet « Famille » / « Ma saison » remplace « Pronos » (toujours sur l'accueil)
    active ? getFamily().catch(() => []) : Promise.resolve([]),
  ]);
  const level = engagement
    ? {
        icon: engagement.level.icon,
        pct: engagement.pct,
        label: `Niveau ${engagement.level.name}, ${engagement.xp} XP${engagement.next ? `, encore ${engagement.toNext} avant ${engagement.next.name}` : ""}${engagement.streak > 0 ? `, série de ${engagement.streak} semaine${engagement.streak > 1 ? "s" : ""}` : ""}`,
      }
    : null;
  // Pastille du compte : les initiales du membre connecté
  const initials = active ? `${v.profile.first_name.trim().charAt(0)}${v.profile.last_name.trim().charAt(0)}`.toLocaleUpperCase("fr-FR") : "";
  // Passage de niveau fêté une fois (comparé au dernier niveau vu sur ce téléphone)
  const levelIndex = engagement ? levelsFor(engagement.scale).findIndex((l) => l.name === engagement.level.name) : -1;
  const watcher = engagement && active && levelIndex >= 0
    ? <LevelWatcher userId={v.profile.id} index={levelIndex} name={engagement.level.name} icon={engagement.level.icon} next={engagement.next?.name ?? null} />
    : null;
  return <>{watcher}<NavLinks familyLabel={familyTabLabel(family)} level={level} unread={unread} isStaff={isStaff} badges={badges} access={access} memberName={active ? `${v.profile.first_name} ${v.profile.last_name}`.trim() : ""} authenticated={!!active} clubName={club.name} caption={club.motto || `Saison ${club.season}`} initials={initials} crest={<Crest size={46} />} /></>;
}
