const paths = {
  alert: "M12 4 2 20h20zM12 10v5M12 17.5v.5",
  arrow: "M5 12h14m-6-6 6 6-6 6",
  bell: "M6 16v-5a6 6 0 1 1 12 0v5l2 2H4zM10 21h4",
  chart: "M3 20h18M6 20v-8M12 20V5M18 20v-5",
  image: "M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M15 9h.01",
  ticket: "M4 7h16v3a2 2 0 0 0 0 4v3H4v-3a2 2 0 0 0 0-4zM14 7v10",
  calendar: "M5.5 5h13A1.5 1.5 0 0 1 20 6.5v12a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 18.5v-12A1.5 1.5 0 0 1 5.5 5ZM4 9.5h16M8 3v4M16 3v4M7.5 13h2M7.5 16.5h2M15.2 12.2a2.8 2.8 0 1 1 0 5.6 2.8 2.8 0 0 1 0-5.6Z",
  check: "m5 12 4 4L19 6",
  download: "M12 4v11m-5-5 5 5 5-5M5 20h14",
  history: "M4 12a8 8 0 1 0 2.3-5.6M4 4v4h4M12 8v4l3 2",
  club: "m12 3 8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6z",
  home: "M4 12.5 12 6l8 6.5v7a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1zM10 20.5V17a2 2 0 0 1 4 0v3.5M12 6V1.8l4.2 1.6L12 5",
  location: "M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0Zm-4 0a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z",
  message: "M5 4h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-7l-4.5 3.5V17H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2ZM12.5 11.2a2.5 2.5 0 1 1-2.5-2.5h6.5v2.2h-4",
  news: "M4 5h12v13.5A1.5 1.5 0 0 0 17.5 20H6a2 2 0 0 1-2-2ZM16 9h3.5v9.5a1.5 1.5 0 0 1-3 0M7 8.5h6M7 12h2.5v3H7zM11.5 12.2H13M11.5 15H13",
  settings: "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4",
  stadium: "M3 9h18v11H3zM3 9l4-4h10l4 4M8 9v11M16 9v11M11 15h2v5M7 3v2M17 3v2",
  teams: "M8.6 3.5 4 5.6l1.9 4.1 2.1-.8v11.6h8V8.9l2.1.8L20 5.6l-4.6-2.1c-.6 1.4-1.9 2.3-3.4 2.3s-2.8-.9-3.4-2.3ZM10.5 12.5h3M12 12.5v4.5",
  plus: "M12 5v14M5 12h14",
  family: "M6.8 4 3 5.7l1.5 3.4 1.7-.7V19.5h6.6V8.4l1.7.7 1.5-3.4L12.2 4c-.5 1.1-1.5 1.9-2.7 1.9S7.3 5.1 6.8 4ZM16.6 10.2 14.2 11.3l.9 2 .9-.4v6.6h4.4v-6.6l.9.4.9-2-2.4-1.1c-.3.8-1 1.3-1.8 1.3s-1.5-.5-1.8-1.3Z",
  user: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4 21v-1.5c0-3 4-5 8-5s8 2 8 5V21",
  tools: "M14.5 3.5a4.5 4.5 0 0 0-4.2 6.1L3.5 16.4a2.1 2.1 0 0 0 3 3l6.8-6.8a4.5 4.5 0 0 0 6.1-4.2l-2.9 2.9-2.8-.7-.7-2.8z",
  wallet: "M3 7h15a3 3 0 0 1 3 3v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM3 7V6a2 2 0 0 1 2-2h11M16 14h2",
  volunteer: "M7 12V5a2 2 0 0 1 4 0v5-7a2 2 0 0 1 4 0v7-5a2 2 0 0 1 4 0v10c0 4-3 7-7 7-3 0-5-2-7-5l-2-4a2 2 0 0 1 3-2l3 3",
  scoreboard: "M4.5 4.5h15A1.5 1.5 0 0 1 21 6v8.5a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 14.5V6a1.5 1.5 0 0 1 1.5-1.5ZM12 16v3.5M8.5 20h7M6.5 7.8h3v5h-3zM14.5 7.8h3v5h-3zM12 9.2v.01M12 11.4v.01",
  ball: "M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18ZM12 8.6l3.2 2.3-1.2 3.8h-4l-1.2-3.8zM12 8.6V3.3M15.2 10.9l5.2-1.6M14 14.7l3.1 4.3M10 14.7l-3.1 4.3M8.8 10.9 3.6 9.3",
  tactics: "M6.5 4.5h11A1.5 1.5 0 0 1 19 6v13.5a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 5 19.5V6a1.5 1.5 0 0 1 1.5-1.5ZM9.5 3h5v3h-5zM8.3 9.3l2 2M10.3 9.3l-2 2M15.6 14.4a1.4 1.4 0 1 1 0 2.8 1.4 1.4 0 0 1 0-2.8ZM9.5 13.2c.4 2.2 1.9 3.3 4 2.9",
} as const;

export type IconName = keyof typeof paths;

/**
 * Versions pleines (onglet actif de la barre du bas) : `body` est rempli, `lines` tracé dans la même couleur,
 * `cuts` tracé dans la couleur du fond (variable --icon-cut, blanc par défaut) pour dessiner les détails en creux,
 * `accent*` dans la couleur secondaire du club (fanion, chiffres du score, pentagones du ballon, col du maillot).
 */
type Solid = { body: string; lines?: string; cuts?: string; cutFill?: string; accentFill?: string; accentLine?: string; accentDot?: string };

const solid: Partial<Record<IconName, Solid>> = {
  home: { body: "M4 12.5 12 6l8 6.5v7a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1z", cutFill: "M10 21v-4a2 2 0 0 1 4 0v4z", lines: "M12 6V1.8", accentFill: "M12 1.4l4.6 1.9L12 5.2z" },
  scoreboard: { body: "M4.5 4.5h15A1.5 1.5 0 0 1 21 6v8.5a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 14.5V6a1.5 1.5 0 0 1 1.5-1.5Z", lines: "M12 16v3.5M8.5 20h7", accentFill: "M6.3 7.6h3.4v5.4H6.3zM14.3 7.6h3.4v5.4h-3.4z", cuts: "M12 9.2v.01M12 11.4v.01" },
  message: { body: "M5 4h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-7l-4.5 3.5V17H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z", cuts: "M12.5 11.2a2.5 2.5 0 1 1-2.5-2.5h6.5v2.2h-4", accentDot: "M10 11.2v.01" },
  ball: { body: "M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18Z", cuts: "M12 8.6V3.3M15.2 10.9l5.2-1.6M14 14.7l3.1 4.3M10 14.7l-3.1 4.3M8.8 10.9 3.6 9.3", accentFill: "M12 8.6l3.2 2.3-1.2 3.8h-4l-1.2-3.8z" },
  calendar: { body: "M5.5 5h13A1.5 1.5 0 0 1 20 6.5v12a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 18.5v-12A1.5 1.5 0 0 1 5.5 5Z", lines: "M8 3v4M16 3v4", cuts: "M4 9.5h16M7.5 13h2M7.5 16.5h2", accentFill: "M15.2 12.2a2.8 2.8 0 1 1 0 5.6 2.8 2.8 0 0 1 0-5.6Z" },
  teams: { body: "M8.6 3.5 4 5.6l1.9 4.1 2.1-.8v11.6h8V8.9l2.1.8L20 5.6l-4.6-2.1c-.6 1.4-1.9 2.3-3.4 2.3s-2.8-.9-3.4-2.3Z", accentLine: "M8.6 3.5c.6 1.4 1.9 2.3 3.4 2.3s2.8-.9 3.4-2.3", cuts: "M10.5 12.5h3M12 12.5v4.5" },
  family: { body: "M6.8 4 3 5.7l1.5 3.4 1.7-.7V19.5h6.6V8.4l1.7.7 1.5-3.4L12.2 4c-.5 1.1-1.5 1.9-2.7 1.9S7.3 5.1 6.8 4ZM16.6 10.2 14.2 11.3l.9 2 .9-.4v6.6h4.4v-6.6l.9.4.9-2-2.4-1.1c-.3.8-1 1.3-1.8 1.3s-1.5-.5-1.8-1.3Z", accentLine: "M6.8 4c.5 1.1 1.5 1.9 2.7 1.9s2.2-.8 2.7-1.9M16.6 10.2c.3.8 1 1.3 1.8 1.3s1.5-.5 1.8-1.3" },
  news: { body: "M4 5h12v13.5A1.5 1.5 0 0 0 17.5 20H6a2 2 0 0 1-2-2Z", lines: "M16 9h3.5v9.5a1.5 1.5 0 0 1-3 0", cuts: "M7 8.5h6M11.5 12.2H13M11.5 15H13", accentFill: "M6.8 11.8h3v3.4h-3z" },
  tactics: { body: "M6.5 4.5h11A1.5 1.5 0 0 1 19 6v13.5a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 5 19.5V6a1.5 1.5 0 0 1 1.5-1.5Z", cuts: "M9.5 3.6h5M8.3 9.3l2 2M10.3 9.3l-2 2M9.5 13.2c.4 2.2 1.9 3.3 4 2.9", accentLine: "M15.6 14.4a1.4 1.4 0 1 1 0 2.8 1.4 1.4 0 0 1 0-2.8Z" },
  user: { body: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4 21v-1.5c0-3 4-5 8-5s8 2 8 5V21z", accentLine: "M9.5 17.5h5" },
  settings: { body: "M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10Z", lines: "M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4", cuts: "M12 10.6a1.4 1.4 0 1 0 0 2.8 1.4 1.4 0 0 0 0-2.8Z" },
};

export function Icon({ name, className = "h-5 w-5", filled = false }: { name: IconName; className?: string; filled?: boolean }) {
  const full = filled ? solid[name] : undefined;
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth={filled ? 1.8 : 1.7} strokeLinejoin="round" strokeLinecap="round">
      {full ? (
        <>
          <path d={full.body} fill="currentColor" strokeWidth={1.2} />
          {full.lines && <path d={full.lines} strokeWidth={2} />}
          {full.cutFill && <path d={full.cutFill} fill="var(--icon-cut, #fff)" stroke="none" />}
          {full.cuts && <path d={full.cuts} stroke="var(--icon-cut, #fff)" strokeWidth={1.8} />}
          {full.accentFill && <path d={full.accentFill} fill="var(--club-accent)" stroke="var(--icon-cut, #fff)" strokeWidth={1.2} />}
          {full.accentLine && <path d={full.accentLine} stroke="var(--club-accent)" strokeWidth={2} />}
          {full.accentDot && <path d={full.accentDot} stroke="var(--club-accent)" strokeWidth={3} />}
        </>
      ) : (
        <path d={paths[name]} />
      )}
    </svg>
  );
}
