import { notFound, redirect } from "next/navigation";
import { requireStaff, canManageTeam, isTreasurer } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Header, Empty } from "@/components/ui";
import { fmtDayShort } from "@/lib/dates";
import { isComplete, type Licence } from "@/lib/licences";
import { getClub } from "@/lib/club";
import { LicenceTable, RemindForm } from "./LicenceForms";
import { LicenceClaims } from "@/components/LicenceClaims";

export const metadata = { title: "Dossiers de licence" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const club = await getClub();
  const { id } = await params;
  const v = await requireStaff();
  if (!canManageTeam(v, id)) redirect("/admin/equipes");
  const supabase = await createClient();

  const [{ data: team }, { data: tp }] = await Promise.all([
    supabase.from("teams").select("name").eq("id", id).maybeSingle(),
    supabase.from("team_players").select("players(id, first_name, last_name)").eq("team_id", id),
  ]);
  if (!team) notFound();

  const players = ((tp ?? []).map((r) => r.players) as unknown as { id: string; first_name: string; last_name: string }[])
    .filter(Boolean)
    .sort((a, b) => a.last_name.localeCompare(b.last_name) || a.first_name.localeCompare(b.first_name));
  const { data: lic } = players.length
    ? await supabase
        .from("player_licences")
        .select("player_id, licence_ok, fee_paid, health, note, reminded_at")
        .eq("season", club.season)
        .in("player_id", players.map((p) => p.id))
    : { data: [] };
  const byPlayer = new Map((lic ?? []).map((l) => [l.player_id, l as Licence & { note: string | null; reminded_at: string | null }]));

  const rows = players.map((p) => ({ id: p.id, name: `${p.first_name} ${p.last_name}`, licence: byPlayer.get(p.id) }));
  const incomplete = rows.filter((r) => !isComplete(r.licence)).length;
  const count = (f: (l: Licence | undefined) => boolean) => rows.filter((r) => f(r.licence)).length;
  const lastReminder = (lic ?? []).map((l) => l.reminded_at).filter(Boolean).sort().at(-1);

  return (
    <main>
      <Header title="Dossiers de licence" subtitle={`${team.name} · saison ${club.season}`} back={`/admin/equipes/${id}`} />
      <div className="space-y-5 p-4">
        <p className="text-xs text-muted">
          Visible de l&apos;encadrement uniquement. Les familles voient seulement ce qui reste à faire pour leur enfant (sans ta note) et
          peuvent signaler une pièce faite.
        </p>
        <LicenceClaims season={club.season} players={rows.map((r) => ({ id: r.id, name: r.name }))} teamId={id} />
        {!players.length ? (
          <Empty>Aucun joueur dans l&apos;effectif.</Empty>
        ) : (
          <>
            <div className="grid grid-cols-3 gap-2 text-center">
              {(
                [
                  ["Licences", count((l) => !!l?.licence_ok)],
                  ["Cotisations", count((l) => !!l?.fee_paid)],
                  ["Santé", count((l) => !!l && l.health !== "missing")],
                ] as const
              ).map(([label, n]) => (
                <div key={label} className="card py-3">
                  <div className="text-2xl font-bold tabular-nums">
                    {n}
                    <span className="text-sm text-muted">/{players.length}</span>
                  </div>
                  <div className="text-xs text-muted">{label}</div>
                </div>
              ))}
            </div>
            <RemindForm teamId={id} count={incomplete} />
            {lastReminder && <p className="text-xs text-muted">Dernière relance le {fmtDayShort(lastReminder)}.</p>}
            <LicenceTable teamId={id} rows={rows} canEditFee={isTreasurer(v) || club.feesByStaff} />
          </>
        )}
      </div>
    </main>
  );
}
