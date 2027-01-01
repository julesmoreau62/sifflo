import { createClient } from "@/lib/supabase/server";
import { getClub } from "@/lib/club";
import { fixtureFullLabel } from "@/lib/matches";
import { icsDate, esc } from "@/lib/ics";


// Fichier .ics : ajout du match au calendrier du téléphone en un geste
export async function GET(_: Request, ctx: { params: Promise<{ id: string }> }) {
  const club = await getClub();
  const { id } = await ctx.params;
  const supabase = await createClient();
  const { data: m } = await supabase.from("matches").select("*, teams(name)").eq("id", id).maybeSingle();
  if (!m) return new Response("Introuvable", { status: 404 });

  const start = new Date(m.kickoff);
  const end = m.ends_at ? new Date(m.ends_at) : new Date(start.getTime() + 2 * 3600 * 1000);
  const title = `${m.teams?.name ?? club.name} : ${fixtureFullLabel(m, club)}`;
  const where = m.address || m.venue || (m.is_home ? club.stadium.address : "");

  const ics = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    `PRODID:-//${club.name}//FR`,
    "BEGIN:VEVENT",
    `UID:match-${m.id}@sifflo.app`,
    `DTSTAMP:${icsDate(new Date())}`,
    `DTSTART:${icsDate(start)}`,
    `DTEND:${icsDate(end)}`,
    `SUMMARY:${esc(title)}`,
    where ? `LOCATION:${esc(where)}` : "",
    m.status === "cancelled" ? "STATUS:CANCELLED" : "",
    "END:VEVENT",
    "END:VCALENDAR",
  ]
    .filter(Boolean)
    .join("\r\n");

  return new Response(ics, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `attachment; filename="match-${m.id.slice(0, 8)}.ics"`,
    },
  });
}
