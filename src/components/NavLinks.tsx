"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon, type IconName } from "./Icon";
import { adminMenu, accessLabel, type Access } from "@/lib/admin-menu";

type NavItem = { href: string; label: string; icon: IconName };

export function NavLinks({ familyLabel = null, level = null, unread = 0, isStaff, badges, access, memberName, authenticated, clubName, caption, initials, crest }: { familyLabel?: string | null; level?: { icon: string; pct: number; label: string } | null; unread?: number; isStaff: boolean; badges: Record<string, number>; access: Access; memberName: string; authenticated: boolean; clubName: string; caption: string; initials: string; crest: React.ReactNode }) {
  const path = usePathname();
  const { scrolled, hidden } = useScrollHeader();
  const items: NavItem[] = [
    { href: "/", label: "Accueil", icon: "home" },
    { href: "/matchs", label: "Matchs", icon: "calendar" },
    { href: "/equipes", label: "Équipes", icon: "teams" },
    { href: "/pronostics", label: "Pronos", icon: "scoreboard" },
    ...(familyLabel ? [{ href: "/famille", label: familyLabel, icon: "family" } as NavItem] : []),
    authenticated ? { href: "/messages", label: "Messages", icon: "message" } : { href: "/actus", label: "Actualités", icon: "news" },
    ...(isStaff ? [{ href: "/admin", label: "Gérer", icon: "tactics" } as NavItem] : []),
  ];
  const isActive = (href: string) => {
    // Les pages de la vie du club s'ouvrent depuis l'accueil : c'est lui qui reste allumé
    const homePaths = ["/club", "/evenements", "/benevoles", "/partenaires", "/stade", ...(authenticated ? ["/actus"] : [])];
    // L'espace famille regroupe la progression, les absences, le droit à l'image et les échanges
    const familyPaths = ["/famille", "/progression", "/absences", "/droit-image", "/echanges"];
    if (href === "/famille") return familyPaths.some((p) => path.startsWith(p));
    return href === "/" ? path === "/" || homePaths.some((p) => path.startsWith(p)) : path.startsWith(href);
  };

  // Téléphone : Accueil, Pronos et Messages (Actualités sans compte) toujours en vue, le reste dans « Plus »
  const primaryHrefs = ["/", "/pronostics", authenticated ? "/messages" : "/actus"];
  const primary = primaryHrefs.map((h) => items.find((it) => it.href === h)!).filter(Boolean);
  const more: NavItem[] = [
    ...items.filter((it) => !primaryHrefs.includes(it.href)),
    ...(authenticated ? [{ href: "/actus", label: "Actualités", icon: "news" } as NavItem, { href: "/profil", label: "Mon espace", icon: "user" } as NavItem] : [{ href: "/connexion", label: "Connexion", icon: "user" } as NavItem]),
  ];
  const moreActive = primary.some((it) => isActive(it.href)) ? undefined : more.find((it) => isActive(it.href) || (it.href === "/actus" && path.startsWith("/actus")));
  const primaryIndex = primary.findIndex((it) => isActive(it.href));
  const tabIndex = primaryIndex >= 0 ? primaryIndex : primary.length;
  // Pastille du « Plus » : ce qui attend dans Gérer
  const moreBadge = isStaff ? Object.values(badges).reduce((n, b) => n + (b || 0), 0) : 0;
  const [moreOpen, setMoreOpen] = useState(false);
  // Nouvelle page ou touche Échap : le panneau se ferme
  const [seenPath, setSeenPath] = useState(path);
  if (seenPath !== path) { setSeenPath(path); if (moreOpen) setMoreOpen(false); }
  useEffect(() => {
    if (!moreOpen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setMoreOpen(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [moreOpen]);

  // Grand écran : l'encadrement et les dirigeants ont une barre latérale avec les rubriques de « Gérer » (voir .desk-sidebar)
  const sidebar = isStaff ? (
    <aside className="desk-sidebar" aria-label="Navigation de l'encadrement">
      <Link href="/" className="brand" aria-label={`${clubName} · Accueil`}>
        {crest}
        <span><span className="brand-name">{clubName}</span><span className="brand-caption">{accessLabel(access)}</span></span>
      </Link>
      {level && (
        <Link href="/niveau" className="level-bar level-bar-side" aria-label={level.label} title={level.label}>
          <span aria-hidden="true" className="level-bar-icon">{level.icon}</span>
          <span aria-hidden="true" className="level-bar-track"><span style={{ width: `${level.pct}%` }} /></span>
        </Link>
      )}
      <nav aria-label="Navigation principale (bureau)">
        <p className="desk-sidebar-title">Le club</p>
        <ul>
          {items.filter((it) => it.href !== "/admin").map((it) => (
            <li key={it.href}>
              <Link href={it.href} aria-current={isActive(it.href) ? "page" : undefined}>
                <Icon name={it.icon} filled={isActive(it.href)} className="h-[18px] w-[18px]" />
                <span>{it.label}</span>
                {it.href === "/messages" && unread > 0 && <span className="desk-sidebar-badge" aria-label={`${unread} non lu${unread > 1 ? "s" : ""}`}>{unread > 9 ? "9+" : unread}</span>}
              </Link>
            </li>
          ))}
        </ul>
        <p className="desk-sidebar-title">{access.admin ? "Espace dirigeant" : "Gérer"}</p>
        <ul>
          <li>
            <Link href="/admin" aria-current={path === "/admin" ? "page" : undefined}>
              <Icon name="home" className="h-[18px] w-[18px]" />
              <span>Vue d&apos;ensemble</span>
            </Link>
          </li>
        </ul>
        {adminMenu(access).map((g) => (
          <div key={g.title}>
            <p className="desk-sidebar-title">{g.title}</p>
            <ul>
              {g.entries.map((e) => (
                <li key={e.href}>
                  <Link href={e.href} aria-current={path.startsWith(e.href) ? "page" : undefined}>
                    <Icon name={e.icon} className="h-[18px] w-[18px]" />
                    <span>{e.title}</span>
                    {!!badges[e.href] && <span className="desk-sidebar-badge" aria-label={`${badges[e.href]} en attente`}>{badges[e.href]}</span>}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>
      <Link href="/profil" className="desk-sidebar-account" aria-current={path.startsWith("/profil") ? "page" : undefined}>
        <span className="account-avatar">{initials || <Icon name="user" className="h-[18px] w-[18px]" />}</span>
        <span className="min-w-0">
          <span className="block truncate text-sm font-semibold">{memberName || "Mon espace"}</span>
          <span className="block truncate text-xs text-muted">Mon espace</span>
        </span>
      </Link>
    </aside>
  ) : null;

  return (
    <>
      {sidebar}
      <header className="masthead" data-scrolled={scrolled || undefined} data-hidden={hidden || undefined}>
        <div className="masthead-inner">
          <Link href="/" className="brand" aria-label={`${clubName} · Accueil`}>
            <span aria-hidden="true" className="brand-crest">{crest}</span>
            <span><span className="brand-name">{clubName}</span><span className="brand-caption">{caption}</span></span>
          </Link>
          {level && (
            <Link href="/niveau" className="level-bar" aria-label={level.label} title={level.label} aria-current={path.startsWith("/niveau") ? "page" : undefined}>
              <span aria-hidden="true" className="level-bar-icon">{level.icon}</span>
              <span aria-hidden="true" className="level-bar-track"><span style={{ width: `${level.pct}%` }} /></span>
            </Link>
          )}
          {authenticated ? (
            <Link href="/profil" className="account-avatar" aria-current={path.startsWith("/profil") ? "page" : undefined} aria-label="Mon espace">
              {initials || <Icon name="user" className="h-[18px] w-[18px]" />}
            </Link>
          ) : (
            <Link href="/connexion" className="account-link" aria-label="Connexion">
              <Icon name="user" className="h-[18px] w-[18px]" />
              <span>Connexion</span>
            </Link>
          )}
        </div>
      </header>
      <nav aria-label="Navigation principale" className="mobile-nav">
        {/* Trois onglets toujours en vue, le reste derrière « Plus ». La pastille glisse d'un onglet à l'autre (globals.css) */}
        <ul style={{ "--tabs": primary.length + 1, "--tab": tabIndex } as React.CSSProperties} data-none={(primaryIndex < 0 && !moreActive) || undefined}>
          {primary.map((it) => {
            const on = isActive(it.href);
            return (
              <li key={it.href}>
                <Link href={it.href} aria-current={on ? "page" : undefined} className="relative">
                  <Icon name={it.icon} filled={on} className="h-[22px] w-[22px]" />
                  <span>{it.label}</span>
                  {it.href === "/messages" && unread > 0 && (
                    <span className="nav-badge" aria-label={`${unread} non lu${unread > 1 ? "s" : ""}`}>{unread > 9 ? "9+" : unread}</span>
                  )}
                </Link>
              </li>
            );
          })}
          <li>
            <button
              type="button"
              className="nav-more relative"
              aria-expanded={moreOpen}
              aria-controls="menu-plus"
              aria-current={moreActive ? "page" : undefined}
              onClick={() => setMoreOpen((o) => !o)}
            >
              <Icon name="ball" filled={!!moreActive} className="h-[22px] w-[22px]" />
              <span>{moreOpen ? "Fermer" : moreActive ? moreActive.label : "Plus"}</span>
              {moreBadge > 0 && <span className="nav-badge" aria-label={`${moreBadge} en attente`}>{moreBadge > 9 ? "9+" : moreBadge}</span>}
            </button>
          </li>
        </ul>
      </nav>
      {moreOpen && (
        <div className="more-sheet" onClick={() => setMoreOpen(false)}>
          <div id="menu-plus" role="dialog" aria-modal="true" aria-label="Plus de rubriques" className="more-sheet-panel" onClick={(e) => e.stopPropagation()}>
            <span aria-hidden="true" className="more-sheet-grip" />
            <ul className="more-sheet-grid">
              {more.map((it) => (
                <li key={it.href}>
                  <Link href={it.href} aria-current={isActive(it.href) ? "page" : undefined} onClick={() => setMoreOpen(false)} className="more-sheet-item">
                    <span aria-hidden="true" className="more-sheet-icon"><Icon name={it.icon} /></span>
                    <span>{it.label}</span>
                    {it.href === "/admin" && moreBadge > 0 && <span className="nav-badge">{moreBadge > 9 ? "9+" : moreBadge}</span>}
                  </Link>
                </li>
              ))}
            </ul>
            <button type="button" className="btn-ghost mt-3 w-full" onClick={() => setMoreOpen(false)} autoFocus>Fermer</button>
          </div>
        </div>
      )}
    </>
  );
}

/**
 * En-tête collant : fond flouté dès qu'on a défilé, caché quand on descend la page,
 * de retour dès qu'on remonte (ou en haut de page).
 */
function useScrollHeader() {
  const [state, setState] = useState({ scrolled: false, hidden: false });
  useEffect(() => {
    let last = window.scrollY;
    let frame = 0;
    const update = () => {
      frame = 0;
      const y = Math.max(0, window.scrollY);
      const delta = y - last;
      // Petits mouvements ignorés : l'en-tête ne clignote pas au moindre geste
      if (Math.abs(delta) < 6 && y > 0) return;
      const next = { scrolled: y > 8, hidden: delta > 0 && y > 72 };
      last = y;
      setState((s) => (s.scrolled === next.scrolled && s.hidden === next.hidden ? s : next));
    };
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(update); };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => { window.removeEventListener("scroll", onScroll); if (frame) cancelAnimationFrame(frame); };
  }, []);
  // Nouvelle page : l'en-tête réapparaît
  const path = usePathname();
  const [seenPath, setSeenPath] = useState(path);
  if (seenPath !== path) {
    setSeenPath(path);
    if (state.hidden) setState({ ...state, hidden: false });
  }
  return state;
}
