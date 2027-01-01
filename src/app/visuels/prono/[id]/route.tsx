import { createClient } from "@/lib/supabase/server";
import { Frame, Tag, clip, palette, story } from "@/lib/story";
import { getClub } from "@/lib/club";
import { getViewer } from "@/lib/auth";
import { fmtDay } from "@/lib/dates";
import { predictionPoints, EXACT_POINTS, RESULT_POINTS } from "@/lib/predictions";

// Story « Mon prono » : le score final, mon pronostic et mes points, à partager après le match.
// Propre au compte connecté (chacun ne lit que son pronostic) : jamais mise en cache (voir story()).
export async function GET(_: Request, ctx: { params: Promise<{ id: string }> }) {
  const [club, v, { id }] = await Promise.all([getClub(), getViewer(), ctx.params]);
  if (!v) return new Response("Connecte-toi pour partager ton pronostic", { status: 401 });
  const supabase = await createClient();
  const [{ data: m }, { data: p }] = await Promise.all([
    supabase.from("matches").select("opponent, is_home, kickoff, status, score_for, score_against, teams(name)").eq("id", id).maybeSingle(),
    supabase.from("predictions").select("score_for, score_against").eq("match_id", id).eq("user_id", v.profile.id).maybeSingle(),
  ]);
  if (!m || !p || m.status !== "played" || m.score_for == null || m.score_against == null) {
    return new Response("Pronostic pas encore joué", { status: 404 });
  }

  const points = predictionPoints(p.score_for, p.score_against, m.score_for, m.score_against);
  const verdict = points === EXACT_POINTS ? `SCORE EXACT · +${EXACT_POINTS} PTS` : points === RESULT_POINTS ? `BON RÉSULTAT · +${RESULT_POINTS} PT` : "RATÉ CETTE FOIS";
  const { A, soft } = palette(club);
  const home = m.is_home ? club.name : m.opponent;
  const away = m.is_home ? m.opponent : club.name;
  const real = m.is_home ? [m.score_for, m.score_against] : [m.score_against, m.score_for];
  const mine = m.is_home ? [p.score_for, p.score_against] : [p.score_against, p.score_for];
  const team = (m.teams as unknown as { name: string } | null)?.name ?? "";

  return story(
    club,
    <Frame club={club} kicker="MON PRONO">
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", flex: 1, width: "100%" }}>
        <div style={{ fontSize: 38, letterSpacing: 4, color: A }}>{clip(team.toUpperCase(), 44)}</div>
        <div style={{ display: "flex", marginTop: 30, fontSize: 56, fontWeight: 800, textAlign: "center" }}>
          {clip(`${home.toUpperCase()} – ${away.toUpperCase()}`, 36)}
        </div>

        <div style={{ marginTop: 50, fontSize: 32, letterSpacing: 8, color: soft }}>SCORE FINAL</div>
        <div style={{ display: "flex", fontSize: 240, fontWeight: 800, lineHeight: 1 }}>{`${real[0]} – ${real[1]}`}</div>

        <div style={{ marginTop: 40, fontSize: 32, letterSpacing: 8, color: soft }}>MON PRONO</div>
        <div style={{ display: "flex", fontSize: 150, fontWeight: 800, lineHeight: 1, color: A }}>{`${mine[0]} – ${mine[1]}`}</div>

        <div style={{ display: "flex", marginTop: 44 }}>
          <Tag club={club} outline={points === 0} size={50}>{verdict}</Tag>
        </div>

      </div>
      <div style={{ marginBottom: 44, fontSize: 36, letterSpacing: 4, color: "rgba(255,255,255,0.8)" }}>{fmtDay(m.kickoff).toUpperCase()}</div>
    </Frame>,
    `prono-${id.slice(0, 8)}.png`,
  );
}
