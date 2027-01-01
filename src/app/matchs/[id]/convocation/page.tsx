import { notFound, redirect } from "next/navigation";
import { requireStaff, canManageTeam } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Header, Empty } from "@/components/ui";
import { fmtDateOnly, fmtDateTime, isoToParisLocal } from "@/lib/dates";
import { saveConvocation } from "@/actions/matches";
import { fixtureLabel } from "@/lib/matches";
import { getClub } from "@/lib/club";
import { loadDiscipline } from "@/lib/sport-data";
import { ConvocationPlayers, type ConvocationRow } from "./ConvocationPlayers";

export const metadata = { title: "Convocation" };

function absenceLabel(a: { starts_on: string; ends_on: string; reason: string | null }) {
  const when = a.starts_on === a.ends_on ? `le ${fmtDateOnly(a.starts_on)}` : `du ${fmtDateOnly(a.starts_on)} au ${fmtDateOnly(a.ends_on)}`;
  return `Absent ${when}${a.reason ? ` · ${a.reason}` : ""}`;
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const club = await getClub();
  const { id } = await params;
  const v = await requireStaff();
  const supabase = await createClient();
  const { data: m } = await supabase.from("matches").select("*, teams(name)").eq("id", id).maybeSingle();
  if (!m) notFound();
  if (!canManageTeam(v, m.team_id)) redirect(`/matchs/${id}`);

  const [{ data: conv }, { data: roster }] = await Promise.all([
    supabase.from("convocations").select("*, convocation_players(player_id)").eq("match_id", id).maybeSingle(),
    supabase.rpc("team_roster", { p_team: m.team_id }),
  ]);
  // Absences déclarées couvrant le jour du match (heure de Paris)
  const matchDay = isoToParisLocal(m.kickoff).slice(0, 10);
  const ids = (roster ?? []).map((p: { player_id: string }) => p.player_id);
  const [{ data: abs }, { data: lic }] = ids.length
    ? await Promise.all([
        supabase
          .from("player_absences")
          .select("player_id, starts_on, ends_on, reason")
          .in("player_id", ids)
          .lte("starts_on", matchDay)
          .gte("ends_on", matchDay),
        supabase.from("player_licences").select("player_id").eq("season", club.season).eq("licence_ok", true).in("player_id", ids),
      ])
    : [{ data: [] }, { data: [] }];
  const absent = new Map((abs ?? []).map((a) => [a.player_id, a]));
  // Licence non validée pour la saison : l'éducateur est prévenu avant de convoquer
  const licensed = new Set((lic ?? []).map((l) => l.player_id));
  const unlicensed = ids.filter((pid: string) => !licensed.has(pid));
  // Cartons : suspension en attente (rouge, ou trois avertissements en trois mois)
  const discipline = await loadDiscipline(supabase, ids);
  const suspended = ids.filter((pid: string) => discipline.get(pid)?.suspended);

  const selected = new Set(
    ((conv?.convocation_players as { player_id: string }[] | undefined) ?? []).map((r) => r.player_id),
  );
  // Dernière convocation de l'équipe (match précédent) : bouton « Reprendre la dernière »
  const { data: before } = await supabase
    .from("matches")
    .select("id")
    .eq("team_id", m.team_id)
    .lt("kickoff", m.kickoff)
    .order("kickoff", { ascending: false })
    .limit(10);
  const beforeIds = (before ?? []).map((x) => x.id);
  const { data: prevConvs } = beforeIds.length
    ? await supabase.from("convocations").select("match_id, convocation_players(player_id)").in("match_id", beforeIds)
    : { data: [] };
  const lastPrev = beforeIds
    .map((mid) => (prevConvs ?? []).find((c) => c.match_id === mid))
    .find((c) => c && (c.convocation_players as { player_id: string }[]).length > 0);
  const previous = ((lastPrev?.convocation_players as { player_id: string }[] | undefined) ?? []).map((r) => r.player_id);

  type RosterRow = { player_id: string; display_name: string; shirt_number: number | null; player_position: string | null };
  const rows: ConvocationRow[] = ((roster ?? []) as RosterRow[]).map((p) => {
    const d = discipline.get(p.player_id);
    const notes: ConvocationRow["notes"] = [];
    if (d?.suspended) notes.push({ text: `Suspendu pour le prochain match : ${d.suspended}`, tone: "red" });
    else if ((d?.yellows ?? 0) >= 2) notes.push({ text: `${d!.yellows} avertissements en trois mois : au prochain, suspension`, tone: "amber" });
    if (!licensed.has(p.player_id)) notes.push({ text: "Licence non validée", tone: "amber" });
    const abs = absent.get(p.player_id);
    if (abs) notes.push({ text: absenceLabel(abs), tone: "red" });
    return { id: p.player_id, name: p.display_name, shirt: p.shirt_number, position: p.player_position, notes };
  });
  const defaultMeet = conv?.meet_at ?? new Date(new Date(m.kickoff).getTime() - 60 * 60 * 1000).toISOString();

  return (
    <main>
      <Header
        title="Convocation"
        subtitle={`${m.teams?.name} · ${fixtureLabel(m, club)} · ${fmtDateTime(m.kickoff)}`}
        back={`/matchs/${id}`}
      />
      <form action={saveConvocation} className="space-y-4 p-4">
        <input type="hidden" name="match_id" value={id} />
        <div className="card space-y-3">
          <div>
            <label className="label" htmlFor="meet_at">Rendez-vous</label>
            <input className="input" type="datetime-local" id="meet_at" name="meet_at" defaultValue={isoToParisLocal(defaultMeet)} required />
          </div>
          <div>
            <label className="label" htmlFor="meet_place">Lieu du rendez-vous</label>
            <input
              className="input"
              id="meet_place"
              name="meet_place"
              defaultValue={conv?.meet_place ?? (m.is_home ? "Vestiaires du stade" : "Parking du stade")}
            />
          </div>
          <div>
            <label className="label" htmlFor="message">Message (tenue, covoiturage…)</label>
            <textarea className="input" id="message" name="message" rows={3} defaultValue={conv?.message ?? ""} />
          </div>
        </div>

        {(absent.size > 0 || suspended.length > 0 || unlicensed.length > 0 || !roster?.length) && (
          <div className="space-y-2">
            {absent.size > 0 && (
              <p className="text-xs text-muted">
                {absent.size} joueur{absent.size > 1 ? "s" : ""} prévenu{absent.size > 1 ? "s" : ""} absent
                {absent.size > 1 ? "s" : ""} ce jour-là. S&apos;ils sont convoqués, leur réponse sera « absent » d&apos;office.
              </p>
            )}
            {suspended.length > 0 && (
              <p className="rounded-xl bg-red-50 px-3 py-2 text-xs text-red-800 dark:bg-red-950 dark:text-red-200">
                {suspended.length} joueur{suspended.length > 1 ? "s" : ""} suspendu{suspended.length > 1 ? "s" : ""} pour le prochain
                match d&apos;après les cartons saisis en direct. Indicatif : la sanction officielle est celle notifiée par le district.
              </p>
            )}
            {unlicensed.length > 0 && (
              <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:bg-amber-950 dark:text-amber-200">
                {unlicensed.length} joueur{unlicensed.length > 1 ? "s" : ""} sans licence validée pour la saison {club.season}.
                Sans licence, un joueur n&apos;est pas assuré et ne peut pas jouer. À vérifier dans
                Gérer › Équipes › Dossiers de licence.
              </p>
            )}
            {!roster?.length && <Empty>Aucun joueur dans l&apos;effectif. Ajoute-les dans Gérer › Équipes.</Empty>}
          </div>
        )}
        <ConvocationPlayers
          rows={rows}
          initial={conv ? [...selected] : []}
          previous={previous}
          published={!!conv?.published}
        />
      </form>
    </main>
  );
}
