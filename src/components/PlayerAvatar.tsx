/**
 * Joueur sans photo : un maillot aux couleurs du club avec son numéro (ou son initiale),
 * plutôt que deux initiales grises. Composant sans état, utilisable partout.
 */
export function PlayerAvatar({ number, initial, size = 48, className = "", onDark = false }: { number?: number | null; initial?: string; size?: number; className?: string; /** sur un fond aux couleurs du club : maillot clair */ onDark?: boolean }) {
  const label = number != null ? String(number) : (initial ?? "").slice(0, 1).toLocaleUpperCase("fr-FR");
  return (
    <span aria-hidden="true" className={`player-avatar ${onDark ? "player-avatar-dark" : ""} ${className}`} style={{ width: size, height: size }}>
      <svg viewBox="0 0 48 48" width={size} height={size}>
        {/* Maillot : corps, manches, col */}
        <path d="M17 6c1.5 2.5 4 4 7 4s5.5-1.5 7-4l9 4 5 9-7 3.5-2-3V43H11V19.5l-2 3L2 19l5-9z" fill={onDark ? "rgb(255 255 255 / 0.16)" : "var(--club-primary)"} />
        <path d="M17 6c1.5 2.5 4 4 7 4s5.5-1.5 7-4" fill="none" stroke="var(--club-accent)" strokeWidth="2.2" strokeLinecap="round" />
        <path d="M9 22.5 2 19M39 22.5l7-3.5" stroke="var(--club-accent)" strokeWidth="2" strokeLinecap="round" />
        <text x="24" y="33" textAnchor="middle" fontSize={label.length > 1 ? 15 : 17} fontWeight="800" fill="var(--club-accent)" style={{ fontFamily: "var(--font-display), Impact, sans-serif" }}>{label}</text>
      </svg>
    </span>
  );
}
