import { createClient } from "@/lib/supabase/server";
import { Crest, Frame, Tag, clip, palette, story } from "@/lib/story";
import { teamInitials } from "@/components/ui-base";
import { fmtDay } from "@/lib/dates";
import { getClub } from "@/lib/club";

// Story « Résultat final » : score, buteurs (noms abrégés), date.
export async function GET(_: Request, ctx: { params: Promise<{ id: string }> }) {
  const club = await getClub();
  const { id } = await ctx.params;
  const supabase = await createClient();
  const [{ data: m }, { data: tl }] = await Promise.all([
    supabase.from("matches").select("*, teams(name)").eq("id", id).maybeSingle(),
    supabase.rpc("match_timeline", { p_match: id }),
  ]);
  if (!m || m.score_for == null) return new Response("Résultat pas encore disponible", { status: 404 });

  const goals = ((tl ?? []) as { kind: string; side: string; minute: number | null; player_name: string | null }[]).filter(
    (e) => e.side === "club" && ["goal", "penalty_goal", "own_goal"].includes(e.kind),
  );

  // Un buteur par ligne, ses minutes regroupées : « J. Dupont 12', 54' »
  const byName = new Map<string, { count: number; minutes: string[] }>();
  for (const e of goals) {
    const name = e.player_name ?? (e.kind === "own_goal" ? "Contre son camp" : "But");
    const g = byName.get(name) ?? { count: 0, minutes: [] };
    byName.set(name, { count: g.count + 1, minutes: e.minute != null ? [...g.minutes, `${e.minute}'`] : g.minutes });
  }
  const scorers = [...byName].map(([name, g]) => clip(`${name}${g.minutes.length ? ` ${g.minutes.join(", ")}` : g.count > 1 ? ` ×${g.count}` : ""}`, 34));
  const MAX = 6;
  const lines = scorers.length > MAX ? [...scorers.slice(0, MAX - 1), `+ ${scorers.length - (MAX - 1)} autres buteurs`] : scorers;

  const { A, soft } = palette(club);
  const sides = [
    { name: m.is_home ? club.name : m.opponent, ours: m.is_home, score: m.is_home ? m.score_for : m.score_against },
    { name: m.is_home ? m.opponent : club.name, ours: !m.is_home, score: m.is_home ? m.score_against : m.score_for },
  ];
  const won = m.score_for > m.score_against;
  const verdict = won ? "VICTOIRE" : m.score_for < m.score_against ? "DÉFAITE" : "MATCH NUL";
  const context = [m.teams?.name, m.competition].filter(Boolean).join(" · ").toUpperCase();

  // Deux colonnes de largeur fixe (équipe au-dessus, score en dessous) : le tiret a sa propre place, rien ne se chevauche
  const NAME = 450;
  const COL = 340;
  const GAP = 130;
  return story(
    club,
    <Frame club={club} kicker="RÉSULTAT FINAL">
      {/* Le bloc du score se centre dans la hauteur libre : pas de grand vide quand il n'y a pas de buteurs */}
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", flex: 1, width: "100%" }}>
      <div style={{ fontSize: 38, letterSpacing: 4, color: A }}>{clip(context, 44)}</div>

      <div style={{ display: "flex", marginTop: 44, width: 920, justifyContent: "space-between", alignItems: "flex-start" }}>
        {sides.map((t, i) => (
          <div key={i} style={{ display: "flex", flexDirection: "column", alignItems: "center", width: NAME }}>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                width: 176,
                height: 176,
                borderRadius: 176,
                background: t.ours ? "white" : "rgba(255,255,255,0.1)",
                border: `4px solid ${t.ours ? A : "rgba(255,255,255,0.35)"}`,
                fontSize: 76,
                fontWeight: 800,
              }}
            >
              {t.ours ? <Crest club={club} size={128} /> : teamInitials(t.name)}
            </div>
            <div
              style={{
                display: "flex",
                justifyContent: "center",
                alignItems: "center",
                marginTop: 20,
                width: NAME,
                height: 104,
                textAlign: "center",
                fontSize: t.name.length > 18 ? 42 : 50,
                fontWeight: 800,
                lineHeight: 1.05,
                letterSpacing: 1,
                color: t.ours ? A : "white",
              }}
            >
              {clip(t.name.toUpperCase(), 32)}
            </div>
          </div>
        ))}
      </div>

      <div style={{ display: "flex", marginTop: 6, width: COL * 2 + GAP, alignItems: "center" }}>
        <div style={{ display: "flex", justifyContent: "center", width: COL, fontSize: 320, fontWeight: 800, lineHeight: 1 }}>{String(sides[0].score)}</div>
        <div style={{ display: "flex", justifyContent: "center", width: GAP }}>
          <div style={{ display: "flex", width: 64, height: 20, borderRadius: 20, background: A }} />
        </div>
        <div style={{ display: "flex", justifyContent: "center", width: COL, fontSize: 320, fontWeight: 800, lineHeight: 1 }}>{String(sides[1].score)}</div>
      </div>

      <div style={{ display: "flex", marginTop: 26 }}>
        <Tag club={club} outline={!won} size={46}>{verdict}</Tag>
      </div>

      {lines.length > 0 && (
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", marginTop: 46 }}>
          <div style={{ fontSize: 30, letterSpacing: 8, color: soft }}>{lines.length > 1 ? "BUTEURS" : "BUTEUR"}</div>
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", marginTop: 10, fontSize: 44, lineHeight: 1.28 }}>
            {lines.map((s, i) => (
              <div key={i}>{s}</div>
            ))}
          </div>
        </div>
      )}

      </div>

      <div style={{ marginBottom: 44, fontSize: 36, letterSpacing: 4, color: "rgba(255,255,255,0.8)" }}>{fmtDay(m.kickoff).toUpperCase()}</div>
    </Frame>,
    `resultat-${id.slice(0, 8)}.png`,
  );
}
