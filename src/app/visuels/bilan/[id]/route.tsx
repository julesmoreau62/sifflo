import { Frame, story } from "@/lib/story";
import { getClub } from "@/lib/club";
import { createClient } from "@/lib/supabase/server";
import { cardBadges, cardStats, cardStreaks, isAdult } from "@/lib/player-card";
import { seasonStart } from "@/lib/sport-data";
import { loadPrivateCard } from "@/lib/progression-data";
import { BADGE_ICONS, TIERS } from "@/lib/badge-icons";

// Story « Ma saison » (1080 × 1920) : bilan privé du joueur, pour lui, ses parents et l'encadrement (private_player_card).
// L'image étant faite pour être partagée, un mineur n'y apparaît qu'en « Lucas M. », sans photo.
export async function GET(_: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  if (!/^[0-9a-f-]{36}$/.test(id)) return new Response("Bilan introuvable", { status: 404 });
  const [club, supabase] = await Promise.all([getClub(), createClient()]);
  const [c, { data: pl }] = await Promise.all([
    loadPrivateCard(supabase, id, seasonStart(club.season)),
    supabase.from("players").select("birth_date").eq("id", id).maybeSingle(),
  ]);
  if (!c) return new Response("Bilan introuvable", { status: 404 });
  const card = c.season;
  const s = cardStats(card);
  const best = cardStreaks(card).best;
  const badges = [...cardBadges(c.career)].sort((a, b) => b.tier - a.tier).slice(0, 4);
  const adult = isAdult(pl?.birth_date);
  const last = adult ? card.last_name.toUpperCase() : `${card.last_name.slice(0, 1).toUpperCase()}.`;
  const A = club.colors.accent;

  const keeper = s.keeperMatches > 0 && s.keeperMatches * 2 >= s.played;
  const stats: [string, string][] = [
    [String(s.played), "MATCHS"],
    ...(keeper
      ? ([[String(s.cleanSheets), "CLEAN SHEETS"], [String(s.conceded), "ENCAISSÉS"]] as [string, string][])
      : ([[String(s.goals), "BUTS"], [String(s.assists), "PASSES DÉC."]] as [string, string][])),
    [s.minutes ? `${s.minutes}'` : "–", "MINUTES"],
    [String(s.starts), "TITULAIRE"],
    [String(s.motm), "HOMME DU MATCH"],
  ];
  const facts = [
    best.scoring >= 2 && `${best.scoring} MATCHS DE SUITE AVEC UN BUT`,
    best.unbeaten >= 3 && `${best.unbeaten} MATCHS SANS DÉFAITE`,
    s.playRate != null && s.playRate >= 50 && `${s.playRate} % DU TEMPS DE JEU`,
    s.doubles + s.triples > 0 && `${s.doubles + s.triples} MATCH${s.doubles + s.triples > 1 ? "S" : ""} À 2 BUTS OU PLUS`,
  ].filter((x): x is string => !!x).slice(0, 2);

  return story(
    club,
    <Frame club={club} kicker={`MA SAISON ${club.season}`}>
      <div style={{ marginTop: 60, fontSize: 64, opacity: 0.9, flexShrink: 0 }}>{card.first_name}</div>
      <div style={{ fontSize: 120, fontWeight: 800, lineHeight: 1, textAlign: "center", flexShrink: 0 }}>{last}</div>
      <div style={{ marginTop: 14, fontSize: 38, color: A, fontWeight: 800, flexShrink: 0 }}>{card.teams.map((t) => t.name.toUpperCase()).join(" · ")}</div>
      <div style={{ marginTop: 50, display: "flex", flexWrap: "wrap", justifyContent: "center", width: 920, flexShrink: 0 }}>
        {stats.map(([value, label]) => (
          <div
            key={label}
            style={{ width: 290, margin: 6, padding: "14px 0", display: "flex", flexDirection: "column", alignItems: "center", background: "rgba(255,255,255,0.1)", borderRadius: 28 }}
          >
            <div style={{ fontSize: 76, fontWeight: 800 }}>{value}</div>
            <div style={{ fontSize: 26, letterSpacing: 2, opacity: 0.75 }}>{label}</div>
          </div>
        ))}
      </div>
      {facts.map((f) => (
        <div
          key={f}
          style={{ marginTop: 18, padding: "8px 30px", display: "flex", alignItems: "center", fontSize: 32, fontWeight: 800, background: "rgba(255,255,255,0.14)", border: `3px solid ${A}`, borderRadius: 999, flexShrink: 0 }}
        >
          {f}
        </div>
      ))}
      {badges.length > 0 && (
        <div style={{ marginTop: 40, display: "flex", justifyContent: "center", width: 960, flexShrink: 0 }}>
          {badges.map((b) => {
            const t = TIERS[b.tier];
            return (
              <div key={b.id} style={{ width: 210, margin: "0 6px", display: "flex", flexDirection: "column", alignItems: "center", flexShrink: 0 }}>
                <div
                  style={{
                    width: 112,
                    height: 112,
                    borderRadius: 112,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    border: "6px solid rgba(255,255,255,0.75)",
                    background: `radial-gradient(circle at 30% 25%, ${t.light}, ${t.dark} 75%)`,
                  }}
                >
                  <svg width="56" height="56" viewBox="0 0 24 24" fill="none" stroke={t.ink} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d={BADGE_ICONS[b.icon]} />
                  </svg>
                </div>
                <div style={{ marginTop: 10, fontSize: 24, fontWeight: 800, textAlign: "center" }}>{b.label.toUpperCase()}</div>
              </div>
            );
          })}
        </div>
      )}
      <div style={{ marginTop: "auto" }} />
    </Frame>,
    `bilan-${id.slice(0, 8)}.png`,
  );
}
