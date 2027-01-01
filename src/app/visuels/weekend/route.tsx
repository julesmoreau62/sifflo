import { createClient } from "@/lib/supabase/server";
import { Frame, clip, palette, story } from "@/lib/story";
import { fmtDay, fmtTime, isoToParisLocal, parisLocalToISO } from "@/lib/dates";
import { getClub } from "@/lib/club";

const PER_PAGE = 9;

/** Samedi du week-end à venir (ou en cours), au format AAAA-MM-JJ. */
function nextSaturday() {
  const today = isoToParisLocal(new Date().toISOString()).slice(0, 10);
  const d = new Date(`${today}T12:00:00Z`);
  const dow = d.getUTCDay(); // 0 dim … 6 sam
  d.setUTCDate(d.getUTCDate() + (dow === 0 ? -1 : 6 - dow));
  return d.toISOString().slice(0, 10);
}

// Story « Programme du week-end » : 9 matchs par image, ?page=2 pour la suite.
export async function GET(request: Request) {
  const club = await getClub();
  const url = new URL(request.url);
  const sat = url.searchParams.get("samedi") ?? nextSaturday();
  const page = Math.max(1, Number(url.searchParams.get("page") ?? 1));
  const mon = new Date(`${sat}T12:00:00Z`);
  mon.setUTCDate(mon.getUTCDate() + 2);

  const supabase = await createClient();
  const { data } = await supabase
    .from("matches")
    .select("id, kind, opponent, is_home, kickoff, time_tbc, status, teams(short_name, sort_order)")
    .gte("kickoff", parisLocalToISO(`${sat}T00:00`))
    .lt("kickoff", parisLocalToISO(`${mon.toISOString().slice(0, 10)}T00:00`))
    .order("kickoff");
  const all = (data ?? []) as unknown as {
    id: string;
    kind: string;
    opponent: string;
    is_home: boolean;
    kickoff: string;
    time_tbc: boolean;
    status: string;
    teams: { short_name: string } | null;
  }[];
  const pages = Math.max(1, Math.ceil(all.length / PER_PAGE));
  const list = all.slice((page - 1) * PER_PAGE, page * PER_PAGE);

  const { A, ink, soft } = palette(club);
  // Un intertitre par jour (samedi, dimanche) au-dessus de ses matchs
  const days = [...new Set(list.map((m) => isoToParisLocal(m.kickoff).slice(0, 10)))];

  return story(
    club,
    <Frame club={club} kicker={pages > 1 ? `LE WEEK-END · ${page}/${pages}` : "LE WEEK-END"}>
      <div style={{ display: "flex", flexDirection: "column", width: "100%", marginTop: 34 }}>
        {list.length === 0 && (
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", marginTop: 300 }}>
            <div style={{ fontSize: 76, fontWeight: 800, letterSpacing: 2 }}>PAS DE MATCH</div>
            <div style={{ marginTop: 10, fontSize: 40, letterSpacing: 4, color: soft }}>CE WEEK-END</div>
          </div>
        )}
        {days.map((day) => (
          <div key={day} style={{ display: "flex", flexDirection: "column", width: "100%" }}>
            <div style={{ display: "flex", alignItems: "center", marginTop: 18, marginBottom: 14 }}>
              <div style={{ fontSize: 34, fontWeight: 800, letterSpacing: 6, color: A }}>{fmtDay(`${day}T12:00:00Z`).toUpperCase()}</div>
              <div style={{ display: "flex", flex: 1, height: 3, marginLeft: 22, background: "rgba(255,255,255,0.18)" }} />
            </div>
            {list
              .filter((m) => isoToParisLocal(m.kickoff).slice(0, 10) === day)
              .map((m) => {
                const off = m.status === "cancelled" || m.status === "postponed";
                const plateau = m.kind === "plateau";
                const home = m.is_home;
                return (
                  <div
                    key={m.id}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      height: 102,
                      marginBottom: 12,
                      padding: "0 24px 0 0",
                      borderRadius: 22,
                      overflow: "hidden",
                      background: "rgba(255,255,255,0.08)",
                      opacity: off ? 0.6 : 1,
                    }}
                  >
                    {/* Liseré : couleur d'accent à domicile, discret à l'extérieur */}
                    <div style={{ display: "flex", width: 10, height: 102, background: home ? A : "rgba(255,255,255,0.22)" }} />
                    <div style={{ display: "flex", justifyContent: "center", width: 176, fontSize: off || m.time_tbc ? 38 : 56, fontWeight: 800, letterSpacing: 1, color: off ? "#ff9d9d" : "white" }}>
                      {m.status === "cancelled" ? "ANNULÉ" : m.status === "postponed" ? "REPORTÉ" : m.time_tbc ? "À CONF." : fmtTime(m.kickoff).replace(":", "H")}
                    </div>
                    <div style={{ display: "flex", justifyContent: "center", alignItems: "center", width: 148, height: 60, borderRadius: 14, fontSize: 36, fontWeight: 800, background: A, color: ink }}>
                      {clip(m.teams?.short_name ?? "", 7)}
                    </div>
                    <div style={{ display: "flex", flexDirection: "column", flex: 1, marginLeft: 26 }}>
                      <div style={{ fontSize: 44, fontWeight: 800, lineHeight: 1.05 }}>{clip(plateau ? `Plateau${m.opponent ? ` · ${m.opponent}` : ""}` : m.opponent, 24)}</div>
                      <div style={{ fontSize: 27, letterSpacing: 3, color: home ? A : soft }}>
                        {plateau ? (home ? "CHEZ NOUS" : "À L'EXTÉRIEUR") : home ? "DOMICILE" : "EXTÉRIEUR"}
                      </div>
                    </div>
                  </div>
                );
              })}
          </div>
        ))}
      </div>
    </Frame>,
    `week-end-${sat}-${page}.png`,
  );
}
