import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getClub } from "@/lib/club";
import { Header } from "@/components/ui";
import { isComplete } from "@/lib/licences";
import { fmtEuros, type DossierRow } from "@/lib/bureau";
import { nowMs } from "@/lib/dates";

export const metadata = { title: "Chiffres de la saison" };

export default async function Page() {
  const club = await getClub();
  await requireAdmin();
  const supabase = await createClient();
  const seasonStart = `${club.season.slice(0, 4)}-07-01T00:00:00Z`;

  const [{ data: members }, { data: teams }, { data: tp }, { data: dossiers }, { data: players }, { data: guardians }, { data: slots }, { data: matches }] =
    await Promise.all([
      supabase.from("club_members").select("status, is_admin, roles"),
      supabase.from("teams").select("id, short_name, name, category").order("sort_order"),
      supabase.from("team_players").select("team_id, player_id"),
      supabase.rpc("licence_overview", { p_season: club.season }),
      supabase.from("players").select("id, user_id"),
      supabase.from("guardians").select("player_id"),
      supabase.from("volunteer_slots").select("needed, volunteer_signups(user_id)").gte("starts_at", seasonStart).lt("starts_at", new Date(nowMs()).toISOString()),
      supabase.from("matches").select("status, score_for, score_against").gte("kickoff", seasonStart).eq("status", "played"),
    ]);

  const m = members ?? [];
  const active = m.filter((x) => x.status === "active");
  const rows = (dossiers ?? []) as DossierRow[];
  const linked = new Set([...(players ?? []).filter((p) => p.user_id).map((p) => p.id), ...(guardians ?? []).map((g) => g.player_id)]);
  const rostered = new Set((tp ?? []).map((r) => r.player_id));
  const paid = rows.filter((r) => r.fee_paid);
  const collected = paid.reduce((s, r) => s + Number(r.fee_amount ?? 0), 0);
  type Slot = { needed: number; volunteer_signups: { user_id: string }[] };
  const sl = (slots ?? []) as unknown as Slot[];
  const volunteers = new Set(sl.flatMap((s) => s.volunteer_signups.map((x) => x.user_id)));
  const filled = sl.reduce((s, x) => s + Math.min(x.needed, x.volunteer_signups.length), 0);
  const needed = sl.reduce((s, x) => s + x.needed, 0);
  const played = matches ?? [];
  const wins = played.filter((x) => (x.score_for ?? 0) > (x.score_against ?? 0)).length;
  const pct = (a: number, b: number) => (b ? `${Math.round((100 * a) / b)} %` : "—");

  const blocks: { title: string; tiles: { label: string; value: string }[] }[] = [
    {
      title: "Comptes",
      tiles: [
        { label: "Comptes validés", value: String(active.length) },
        { label: "En attente", value: String(m.filter((x) => x.status === "pending").length) },
        { label: "Dirigeants", value: String(active.filter((x) => x.is_admin).length) },
        { label: "Bureau (trésorier, secrétaire)", value: String(active.filter((x) => (x.roles ?? []).length).length) },
      ],
    },
    {
      title: "Licenciés",
      tiles: [
        { label: "Joueurs dans les effectifs", value: String(rostered.size) },
        { label: "Dossiers complets", value: `${rows.filter((r) => isComplete(r)).length} · ${pct(rows.filter((r) => isComplete(r)).length, rows.length)}` },
        { label: "Joueurs suivis dans l'appli", value: `${[...rostered].filter((id) => linked.has(id)).length} · ${pct([...rostered].filter((id) => linked.has(id)).length, rostered.size)}` },
        { label: "Équipes", value: String((teams ?? []).length) },
      ],
    },
    {
      title: "Argent",
      tiles: [
        { label: "Cotisations payées", value: `${paid.length}/${rows.length}` },
        { label: "Encaissé (montants saisis)", value: fmtEuros(collected) },
        { label: "Cotisation moyenne", value: paid.filter((r) => r.fee_amount != null).length ? fmtEuros(collected / paid.filter((r) => r.fee_amount != null).length) : "—" },
        { label: "Reste à encaisser", value: `${rows.length - paid.length} joueur${rows.length - paid.length > 1 ? "s" : ""}` },
      ],
    },
    {
      title: "Vie du club",
      tiles: [
        { label: "Matchs joués", value: String(played.length) },
        { label: "Victoires", value: `${wins} · ${pct(wins, played.length)}` },
        { label: "Bénévoles différents", value: String(volunteers.size) },
        { label: "Créneaux pourvus", value: needed ? `${filled}/${needed}` : "—" },
      ],
    },
  ];

  const perTeam = (teams ?? []).map((t) => {
    const ids = new Set((tp ?? []).filter((r) => r.team_id === t.id).map((r) => r.player_id));
    const d = rows.filter((r) => ids.has(r.player_id));
    return { ...t, players: ids.size, complete: d.filter((r) => isComplete(r)).length, paid: d.filter((r) => r.fee_paid).length, linked: [...ids].filter((id) => linked.has(id)).length };
  });

  return (
    <main className="admin-wide">
      <Header title="Chiffres de la saison" subtitle={`Saison ${club.season} · depuis le 1er juillet`} back="/admin" />
      <div className="space-y-6 p-4 sm:px-7">
        {blocks.map((b) => (
          <section key={b.title} className="space-y-2">
            <h2 className="h2">{b.title}</h2>
            <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
              {b.tiles.map((t) => (
                <div key={t.label} className="kpi">
                  <div className="kpi-value">{t.value}</div>
                  <div className="kpi-label">{t.label}</div>
                </div>
              ))}
            </div>
          </section>
        ))}
        <section className="space-y-2">
          <h2 className="h2">Par équipe</h2>
          <div className="card overflow-x-auto !p-0">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Équipe</th>
                  <th className="text-right">Joueurs</th>
                  <th className="text-right">Dossiers complets</th>
                  <th className="text-right">Cotisations</th>
                  <th className="text-right">Suivis dans l&apos;appli</th>
                </tr>
              </thead>
              <tbody className="tabular-nums">
                {perTeam.map((t) => (
                  <tr key={t.id}>
                    <td><span className="font-semibold">{t.short_name}</span> <span className="text-muted">{t.name}</span></td>
                    <td className="text-right">{t.players}</td>
                    <td className="text-right">{t.complete}/{t.players}</td>
                    <td className="text-right">{t.paid}/{t.players}</td>
                    <td className="text-right">{t.linked}/{t.players}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-muted">« Suivi dans l&apos;appli » : le joueur ou un parent a un compte rattaché.</p>
        </section>
      </div>
    </main>
  );
}
