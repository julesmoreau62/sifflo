import Link from "next/link";
import { requireActive } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Header, Empty } from "@/components/ui";
import { fmtDateTime, nowMs } from "@/lib/dates";
import { getClub } from "@/lib/club";

export const metadata = { title: "Sondages" };

type Row = {
  id: string;
  question: string;
  team_id: string | null;
  closes_at: string | null;
  created_at: string;
  teams: { short_name: string } | null;
  poll_answers: { user_id: string }[];
};

export default async function Page() {
  const club = await getClub();
  const v = await requireActive();
  const supabase = await createClient();
  // La base ne renvoie que les sondages qui me concernent (équipe + public visé)
  const { data } = await supabase
    .from("polls")
    .select("id, question, team_id, closes_at, created_at, teams(short_name), poll_answers(user_id)")
    .order("created_at", { ascending: false })
    .limit(50);
  const now = nowMs();
  const polls = (data ?? []) as unknown as Row[];
  const isOpen = (p: Row) => !p.closes_at || Date.parse(p.closes_at) > now;
  const answered = (p: Row) => p.poll_answers.some((a) => a.user_id === v.profile.id);
  const canCreate = v.profile.is_admin || v.staffTeamIds.length > 0;

  const card = (p: Row) => (
    <Link key={p.id} href={`/sondages/${p.id}`} className="card block space-y-1">
      <div className="flex items-center justify-between text-xs text-muted">
        <span className={`chip ${p.team_id ? "pill-on" : "bg-accent text-club"}`}>{p.teams?.short_name ?? "Tout le club"}</span>
        <span>
          {isOpen(p) ? (p.closes_at ? `Jusqu'au ${fmtDateTime(p.closes_at)}` : "Ouvert") : "Clos"}
        </span>
      </div>
      <p className="font-semibold">{p.question}</p>
      <p className={`text-xs ${answered(p) ? "text-emerald-700 dark:text-emerald-400" : isOpen(p) ? "font-semibold text-amber-700 dark:text-amber-400" : "text-muted"}`}>
        {answered(p) ? "✓ Tu as répondu" : isOpen(p) ? "En attente de ta réponse" : "Pas de réponse"}
      </p>
    </Link>
  );

  const open = polls.filter(isOpen);
  const closed = polls.filter((p) => !isOpen(p));

  return (
    <main>
      <Header title="Sondages" subtitle={`${club.name} et tes équipes`} back="/messages" />
      <div className="space-y-4 p-4">
        {canCreate && (
          <Link href="/sondages/nouveau" className="btn-primary w-full">
            Nouveau sondage
          </Link>
        )}
        {!polls.length && <Empty>Aucun sondage pour l&apos;instant.</Empty>}
        {open.length > 0 && (
          <section className="space-y-2">
            <h2 className="h2">En cours</h2>
            {open.map(card)}
          </section>
        )}
        {closed.length > 0 && (
          <section className="space-y-2">
            <h2 className="h2">Clos</h2>
            {closed.map(card)}
          </section>
        )}
      </div>
    </main>
  );
}
