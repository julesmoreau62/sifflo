import { Frame, story } from "@/lib/story";
import { getClub } from "@/lib/club";
import { loadPlayerCard } from "@/lib/player-card-data";
import { cardBadges, cardStats, cardStreaks, highlightStreaks } from "@/lib/player-card";
import { playerPhotoUrl } from "@/lib/player-photo";
import { BADGE_ICONS, TIERS } from "@/lib/badge-icons";

/** Photo de la carte en data: URL (déjà réduite à 480 × 600 à l'envoi). */
async function photoData(path: string | null) {
  const url = playerPhotoUrl(path);
  if (!url) return null;
  const res = await fetch(url).catch(() => null);
  if (!res?.ok) return null;
  const type = res.headers.get("content-type") ?? "image/webp";
  return `data:${type};base64,${Buffer.from(await res.arrayBuffer()).toString("base64")}`;
}

// Story « Carte joueur » : photo, numéro, nom, stats de la saison et badges. Joueurs majeurs à carte publique seulement.
export async function GET(_: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const [club, c] = await Promise.all([getClub(), loadPlayerCard(id)]);
  if (!c) return new Response("Carte introuvable", { status: 404 });
  const card = c.season;
  const s = cardStats(card);
  const badges = [...cardBadges(c.career)].sort((a, b) => b.tier - a.tier).slice(0, 4); // les plus hauts niveaux d'abord
  const photo = await photoData(card.photo_path);
  const streak = highlightStreaks(cardStreaks(card).current)[0];
  const P = club.colors.primary;
  const A = club.colors.accent;

  // Gardien (au but sur plus de la moitié de ses matchs) : ses stats de gardien à la place des buts et passes.
  const keeper = s.keeperMatches > 0 && s.keeperMatches * 2 >= s.played;
  const stats: [string, string][] = [
    [String(s.played), "MATCHS"],
    ...(keeper
      ? ([
          [String(s.cleanSheets), "CLEAN SHEETS"],
          [String(s.conceded), "ENCAISSÉS"],
        ] as [string, string][])
      : ([
          [String(s.goals), "BUTS"],
          [String(s.assists), "PASSES DÉC."],
        ] as [string, string][])),
    [s.minutes ? `${s.minutes}'` : "–", "MINUTES"],
    [String(s.starts), "TITULAIRE"],
    [String(s.motm), "HOMME DU MATCH"],
  ];

  return story(
    club,
    <Frame club={club} kicker={`SAISON ${club.season}`}>
      <div
        style={{
          marginTop: 30,
          width: 336,
          height: 416,
          flexShrink: 0,
          display: "flex",
          position: "relative",
          borderRadius: 48,
          overflow: "hidden",
          border: `8px solid ${A}`,
          background: "rgba(255,255,255,0.08)",
        }}
      >
        {photo ? (
          // eslint-disable-next-line @next/next/no-img-element -- rendu Satori
          <img src={photo} width={320} height={400} style={{ objectFit: "cover" }} alt="" />
        ) : (
          <div style={{ display: "flex", width: "100%", height: "100%", alignItems: "center", justifyContent: "center", fontSize: 140, fontWeight: 900, color: A }}>
            {`${card.first_name[0] ?? ""}${card.last_name[0] ?? ""}`}
          </div>
        )}
        {(card.shirt_number != null || card.position) && (
          <div style={{ position: "absolute", left: 28, top: 20, display: "flex", flexDirection: "column", alignItems: "center" }}>
            {card.shirt_number != null && <div style={{ fontSize: 120, fontWeight: 900, color: A, lineHeight: 1 }}>{String(card.shirt_number)}</div>}
            {card.position && (
              <div style={{ marginTop: 8, padding: "4px 16px", fontSize: 32, fontWeight: 700, background: "rgba(0,0,0,0.5)", borderRadius: 12 }}>
                {card.position.toUpperCase()}
              </div>
            )}
          </div>
        )}
      </div>
      <div style={{ marginTop: 24, fontSize: 44, opacity: 0.9, flexShrink: 0 }}>{card.first_name}</div>
      <div style={{ fontSize: 80, fontWeight: 900, lineHeight: 1.1, textAlign: "center", flexShrink: 0 }}>{card.last_name.toUpperCase()}</div>
      <div style={{ marginTop: 8, fontSize: 36, color: A, fontWeight: 700, flexShrink: 0 }}>{card.teams.map((t) => t.name.toUpperCase()).join(" · ")}</div>
      {streak && (
        <div style={{ marginTop: 14, padding: "6px 26px", display: "flex", alignItems: "center", fontSize: 30, fontWeight: 800, background: "rgba(255,255,255,0.14)", border: `3px solid ${A}`, borderRadius: 999, flexShrink: 0 }}>
          <svg width="32" height="32" viewBox="0 0 24 24" fill={A} stroke={A} strokeWidth="2" strokeLinejoin="round" style={{ marginRight: 10 }}>
            <path d={BADGE_ICONS.bolt} />
          </svg>
          {streak.toUpperCase()}
        </div>
      )}
      <div style={{ marginTop: 30, display: "flex", flexWrap: "wrap", justifyContent: "center", width: 920, flexShrink: 0 }}>
        {stats.map(([value, label]) => (
          <div
            key={label}
            style={{
              width: 290,
              margin: 6,
              padding: "8px 0",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              background: "rgba(255,255,255,0.1)",
              borderRadius: 28,
            }}
          >
            <div style={{ fontSize: 56, fontWeight: 900 }}>{value}</div>
            <div style={{ fontSize: 24, letterSpacing: 2, opacity: 0.75 }}>{label}</div>
          </div>
        ))}
      </div>
      {badges.length > 0 && (
        <div style={{ marginTop: 28, display: "flex", justifyContent: "center", width: 960, flexShrink: 0 }}>
          {badges.map((b) => {
            const t = TIERS[b.tier];
            return (
              <div key={b.id} style={{ width: 210, margin: "0 6px", display: "flex", flexDirection: "column", alignItems: "center", flexShrink: 0 }}>
                <div
                  style={{
                    width: 104,
                    height: 104,
                    flexShrink: 0,
                    borderRadius: 104,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    position: "relative",
                    border: "6px solid rgba(255,255,255,0.75)",
                    background: `radial-gradient(circle at 30% 25%, ${t.light}, ${t.dark} 75%)`,
                  }}
                >
                  <svg width="52" height="52" viewBox="0 0 24 24" fill="none" stroke={t.ink} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d={BADGE_ICONS[b.icon]} />
                  </svg>
                  {b.count != null && b.count > 1 && (
                    <div style={{ position: "absolute", right: -14, bottom: -10, padding: "0 10px", fontSize: 26, fontWeight: 800, background: P, color: "white", borderRadius: 999, border: "3px solid white" }}>
                      {`×${b.count}`}
                    </div>
                  )}
                </div>
                <div style={{ marginTop: 10, fontSize: 24, fontWeight: 700, textAlign: "center" }}>{b.label.toUpperCase()}</div>
              </div>
            );
          })}
        </div>
      )}
      <div style={{ marginTop: "auto" }} />
    </Frame>,
    `carte-${id.slice(0, 8)}.png`,
  );
}
