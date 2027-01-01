import Link from "next/link";
import { ViewTransition } from "react";
import { getClub } from "@/lib/club";
import { fmtDayShort, fmtTime } from "@/lib/dates";
import { isPlateau } from "@/lib/matches";
import { adminMenu } from "@/lib/admin-menu";
import { teamInitials, StatusChip, type MatchRow } from "./ui-base";
import { cachedImage } from "@/lib/images";

export * from "./ui-base";

/** Teinte stable tirée du nom : chaque adversaire garde sa couleur partout. */
function teamHue(name: string) {
  let h = 0;
  for (const c of name.toLocaleLowerCase("fr-FR")) h = (h * 31 + c.charCodeAt(0)) % 360;
  return h;
}

/** Écusson du club, ou pastille d'initiales colorée pour l'adversaire (pas de logo officiel). */
export function TeamBadge({ name, ours, size = 40 }: { name: string; ours: boolean; size?: number }) {
  if (ours) return <Crest size={size} />;
  return (
    <span
      aria-hidden="true"
      className="inline-flex shrink-0 items-center justify-center rounded-full font-sport font-bold text-white"
      style={{ width: size, height: size, fontSize: Math.max(9, Math.round(size * 0.4)), background: `hsl(${teamHue(name)} 32% 34%)` }}
    >
      {teamInitials(name)}
    </span>
  );
}

/** Fil d'Ariane de l'espace « Gérer » (grand écran) : Gérer › rubrique parente, d'après la page de retour. */
function adminCrumbs(back?: string) {
  if (!back?.startsWith("/admin")) return null;
  const entries = adminMenu({ admin: true, educator: true, treasurer: true, secretary: true }).flatMap((g) => g.entries);
  // La rubrique dont l'adresse préfixe la page de retour (ex. /admin/dossiers/tarifs → Dossiers)
  const parent = entries.find((e) => back === e.href || back.startsWith(`${e.href}/`));
  return [{ href: "/admin", label: "Gérer" }, ...(parent ? [{ href: parent.href, label: parent.title }] : [])];
}

export async function Header({ title, subtitle, back, actions }: { title: string; subtitle?: string; back?: string; actions?: React.ReactNode }) {
  const club = await getClub();
  const crumbs = adminCrumbs(back);
  return (
    <header className={crumbs ? "page-header has-crumbs" : "page-header"}>
      {back && (
        <Link href={back} className="back-link -ml-1 mb-1 inline-flex min-h-8 items-center px-1 text-xs text-muted hover:text-ink sm:mb-3">
          ← Retour
        </Link>
      )}
      {crumbs && (
        <nav aria-label="Fil d'Ariane" className="crumbs">
          {crumbs.map((c) => (
            <span key={c.href}><Link href={c.href}>{c.label}</Link><span aria-hidden="true">/</span></span>
          ))}
          <span aria-current="page">{title}</span>
        </nav>
      )}
      {/* Le bandeau du haut porte déjà le nom du club : la saison ne s'affiche qu'en grand écran */}
      <p className="eyebrow hidden text-muted sm:block">{club.shortName} <span className="mx-2 text-line">/</span> Saison {club.season}</p>
      <div className="page-header-row">
        <div className="min-w-0">
          <h1>{title}</h1>
          {subtitle && <p className="mt-1.5 text-sm text-muted sm:mt-3">{subtitle}</p>}
        </div>
        {actions && <div className="page-header-actions">{actions}</div>}
      </div>
    </header>
  );
}

export async function Crest({ size = 40 }: { size?: number }) {
  const club = await getClub();
  if (club.crest) {
    // eslint-disable-next-line @next/next/no-img-element -- petit PNG statique
    return <img src={cachedImage(club.crest)} decoding="async" alt={club.name} width={size} height={size} className="shrink-0 object-contain drop-shadow" style={{ width: size, height: size }} />;
  }
  return (
    <span
      className="inline-flex shrink-0 items-center justify-center rounded-full border-2 border-accent bg-club font-bold text-accent"
      style={{ width: size, height: size, fontSize: size * 0.32 }}
    >
      {club.shortName}
    </span>
  );
}

type Outcome = "win" | "draw" | "loss";

/** Couleurs du talon selon le résultat : vert pour une victoire, rouge pour une défaite. */
const outcomeStyle: Record<Outcome, { stub: string; score: string; caption: string; label: string }> = {
  win: { stub: "bg-emerald-50 dark:bg-emerald-950/40", score: "text-emerald-700 dark:text-emerald-400", caption: "text-emerald-700 dark:text-emerald-400", label: "Victoire" },
  draw: { stub: "", score: "", caption: "", label: "Nul" },
  loss: { stub: "bg-red-50 dark:bg-red-950/40", score: "text-red-700 dark:text-red-400", caption: "text-red-700 dark:text-red-400", label: "Défaite" },
};

/** Talon du billet : date, puis l'heure (ou le score) et ce qu'elle indique. */
function TicketStub({ m, big, caption, outcome }: { m: MatchRow; big: React.ReactNode; caption: React.ReactNode; outcome?: Outcome }) {
  const tone = outcome ? outcomeStyle[outcome] : null;
  return (
    <div className={`ticket-stub ${tone?.stub ?? ""}`}>
      <span className="ticket-label">{fmtDayShort(m.kickoff)}</span>
      <span className={`ticket-time ${tone?.score ?? ""}`}>{big}</span>
      {m.status === "postponed" || m.status === "cancelled" || m.status === "live"
        ? <StatusChip status={m.status} />
        : <span className={`ticket-label ${tone?.caption ?? ""}`}>{tone?.label ?? caption}</span>}
    </div>
  );
}

/** Lieu du match, imprimé en bas du billet. */
function TicketPlace({ place }: { place: string }) {
  return (
    <p className="mt-3 truncate text-xs text-ink/75">
      <span className="ticket-label mr-1.5">Lieu</span>{place}
    </p>
  );
}

/** Ligne personnelle sous un match du calendrier (convocation de mes joueurs). */
export type CardNote = { text: string; tone: "todo" | "ok" | "off" | "muted" };

function NoteLine({ note }: { note?: CardNote }) {
  if (!note) return null;
  const tone = {
    todo: "bg-accent text-club",
    ok: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300",
    off: "bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300",
    muted: "bg-line/60 text-muted",
  }[note.tone];
  return <p className={`chip mt-2 max-w-full truncate ${tone}`}>{note.text}</p>;
}

async function PlateauCard({ m, note, morph = false }: { m: MatchRow; note?: CardNote; morph?: boolean }) {
  const club = await getClub();
  return (
    <MorphMatch id={m.id} on={morph}>
    <Link href={`/matchs/${m.id}`} className="ticket">
      <div className="ticket-main">
        <p className="truncate text-[11px] font-bold tracking-wide text-ink uppercase">
          {m.teams?.short_name ?? ""} · Plateau{m.competition ? ` · ${m.competition}` : ""}
        </p>
        <div className="mt-2.5 space-y-2 text-sm font-semibold">
          <div className="flex min-w-0 items-center gap-2.5">
            <Crest size={22} />
            <span className="truncate text-club dark:text-accent">{m.is_home ? `Plateau à ${club.shortName}` : "Plateau à l'extérieur"}</span>
          </div>
          <div className="truncate font-normal text-muted">{m.opponent ? `Avec ${m.opponent}` : "Football d'animation, sans score"}</div>
        </div>
        <TicketPlace place={m.is_home ? club.stadium.name : m.venue || "À l'extérieur"} />
        <NoteLine note={note} />
      </div>
      <TicketStub
        m={m}
        big={m.time_tbc ? <span className="text-xl text-muted">À conf.</span> : fmtTime(m.kickoff)}
        caption={m.ends_at && !m.time_tbc ? `Jusqu'à ${fmtTime(m.ends_at)}` : "Début"}
      />
    </Link>
    </MorphMatch>
  );
}

/**
 * `morph` : la fiche se transforme en affiche du match à l'ouverture (transition de vue partagée).
 * Un seul élément par nom dans la page : ne l'activer que dans les listes où chaque match n'apparaît qu'une fois.
 */
export async function MatchCard({ m, note, morph = false }: { m: MatchRow; note?: CardNote; morph?: boolean }) {
  const club = await getClub();
  if (isPlateau(m)) return <PlateauCard m={m} note={note} morph={morph} />;
  const home = m.is_home ? club.name : m.opponent;
  const away = m.is_home ? m.opponent : club.name;
  const played = (m.status === "played" || m.status === "live") && m.score_for != null && m.score_against != null;
  const sh = m.is_home ? m.score_for : m.score_against;
  const sa = m.is_home ? m.score_against : m.score_for;
  // Résultat seulement pour un match terminé (pas pendant le direct)
  const diff = (m.score_for ?? 0) - (m.score_against ?? 0);
  const outcome: Outcome | undefined =
    m.status === "played" && played ? (diff > 0 ? "win" : diff < 0 ? "loss" : "draw") : undefined;
  return (
    <MorphMatch id={m.id} on={morph}>
    <Link href={`/matchs/${m.id}`} className="ticket">
      <div className="ticket-main">
        <p className="truncate text-[11px] font-bold tracking-wide text-ink uppercase">
          {m.teams?.short_name ?? ""}{m.competition ? ` · ${m.competition}` : ""}
        </p>
        <div className="mt-2.5 space-y-2 text-[15px] font-semibold">
          <div className="flex min-w-0 items-center gap-2.5"><TeamBadge name={home} ours={m.is_home} size={22} /><span className={`truncate ${m.is_home ? "text-club dark:text-accent" : ""}`}>{home}</span></div>
          <div className="flex min-w-0 items-center gap-2.5"><TeamBadge name={away} ours={!m.is_home} size={22} /><span className={`truncate ${!m.is_home ? "text-club dark:text-accent" : ""}`}>{away}</span></div>
        </div>
        <TicketPlace place={m.is_home ? club.stadium.name : m.venue || "À l'extérieur"} />
        <NoteLine note={note} />
      </div>
      <TicketStub
        m={m}
        big={played ? `${sh}–${sa}` : m.time_tbc ? <span className="text-xl text-muted">À conf.</span> : fmtTime(m.kickoff)}
        caption={played ? "Terminé" : "Coup d’envoi"}
        outcome={outcome}
      />
    </Link>
    </MorphMatch>
  );
}


/** Nom partagé entre une fiche de liste et l'affiche de la page du match (src/app/matchs/[id]). */
export function MorphMatch({ id, on = true, children }: { id: string; on?: boolean; children: React.ReactNode }) {
  if (!on) return <>{children}</>;
  return <ViewTransition name={`match-${id}`} share="morph" default="none">{children}</ViewTransition>;
}
