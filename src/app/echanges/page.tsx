import Link from "next/link";
import { requireActive } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Header, Empty } from "@/components/ui";
import { fmtDateTime } from "@/lib/dates";
import { isAdult } from "@/lib/player-card";
import { NewThreadForm } from "./NewThreadForm";

export const metadata = { title: "Échanges avec l'encadrement" };

type Thread = {
  id: string;
  subject: string;
  team_id: string;
  player_id: string;
  last_message_at: string;
  teams: { short_name: string } | null;
  players: { first_name: string; last_name: string } | null;
};

export default async function Page({ searchParams }: { searchParams: Promise<{ pour?: string }> }) {
  const v = await requireActive();
  const { pour } = await searchParams;
  const supabase = await createClient();
  // La base ne renvoie que mes échanges : ceux de mes enfants (ou les miens si je suis majeur), et ceux des équipes que j'encadre.
  const [{ data: threadsData }, { data: reads }, { data: g }, { data: coached }] = await Promise.all([
    supabase
      .from("staff_threads")
      .select("id, subject, team_id, player_id, last_message_at, teams(short_name), players(first_name, last_name)")
      .order("last_message_at", { ascending: false })
      .limit(100),
    supabase.from("staff_thread_reads").select("thread_id, read_at").eq("user_id", v.profile.id),
    supabase.from("guardians").select("player_id").eq("user_id", v.profile.id),
    supabase.from("team_staff").select("team_id, teams(short_name)").eq("user_id", v.profile.id),
  ]);
  const threads = (threadsData ?? []) as unknown as Thread[];
  const readAt = new Map((reads ?? []).map((r) => [r.thread_id, r.read_at as string]));
  const isStaffOf = new Set((coached ?? []).map((c) => c.team_id));

  // Qui puis-je viser ? Mes enfants (et moi si je suis majeur) dans leurs équipes encadrées,
  // et, pour un éducateur, les joueurs des équipes qu'il encadre.
  const childIds = (g ?? []).map((r) => r.player_id);
  const { data: mine } = await supabase
    .from("players")
    .select("id, first_name, last_name, user_id, birth_date, team_players(team_id, teams(short_name))")
    .or(`user_id.eq.${v.profile.id}${childIds.length ? `,id.in.(${childIds.join(",")})` : ""}`);
  const targets: { value: string; label: string }[] = [];
  let minorSelf = false;
  for (const p of mine ?? []) {
    if (p.user_id === v.profile.id && !childIds.includes(p.id) && !isAdult(p.birth_date)) {
      minorSelf = true; // un mineur n'écrit pas seul
      continue;
    }
    for (const tp of (p.team_players as unknown as { team_id: string; teams: { short_name: string } | null }[]) ?? []) {
      if (isStaffOf.has(tp.team_id)) continue;
      targets.push({ value: `${tp.team_id}|${p.id}`, label: `${p.user_id === v.profile.id ? "Moi" : p.first_name} · ${tp.teams?.short_name ?? ""}` });
    }
  }
  for (const c of coached ?? []) {
    const { data: roster } = await supabase.rpc("team_roster", { p_team: c.team_id });
    const team = (c.teams as unknown as { short_name: string } | null)?.short_name ?? "";
    for (const r of (roster ?? []) as { player_id: string; display_name: string }[])
      targets.push({ value: `${c.team_id}|${r.player_id}`, label: `Famille de ${r.display_name} · ${team}` });
  }

  return (
    <main>
      <Header title="Échanges" subtitle="Avec l'encadrement de l'équipe" back="/messages" />
      <div className="space-y-3 p-4">
        <p className="text-xs text-muted">
          Ces échanges sont lus par les parents du joueur (ou le joueur lui-même s&apos;il est majeur) et par les éducateurs de son équipe,
          personne d&apos;autre. Un joueur mineur n&apos;y a pas accès : ce sont ses parents qui écrivent.
        </p>
        {!threads.length && <Empty>Aucun échange pour l&apos;instant.</Empty>}
        {threads.map((t) => {
          const unread = !readAt.has(t.id) || readAt.get(t.id)! < t.last_message_at;
          const who = isStaffOf.has(t.team_id) ? `Famille de ${t.players?.first_name ?? ""} ${t.players?.last_name ?? ""}` : t.players?.first_name;
          return (
            <Link key={t.id} href={`/echanges/${t.id}`} className="card block space-y-1">
              <div className="flex items-center justify-between text-xs text-muted">
                <span>
                  <span className="chip mr-1 pill-on">{t.teams?.short_name}</span>
                  {who}
                </span>
                <span>{fmtDateTime(t.last_message_at)}</span>
              </div>
              <div className="flex items-center gap-2">
                {unread && <span className="chip bg-accent text-club">Nouveau</span>}
                <span className="font-semibold">{t.subject}</span>
              </div>
            </Link>
          );
        })}
        {targets.length > 0 ? (
          <NewThreadForm targets={targets} defaultTarget={targets.find((t) => t.value.endsWith(`|${pour}`))?.value} />
        ) : (
          !threads.length && (
            <p className="text-sm text-muted">
              {minorSelf
                ? "Tu es mineur : pour écrire à ton éducateur ici, demande à tes parents. Les messages de l'équipe restent dans Messages."
                : "Aucun joueur rattaché à ton compte dans une équipe."}
            </p>
          )
        )}
      </div>
    </main>
  );
}
