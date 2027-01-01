import { notFound } from "next/navigation";
import { requireStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Header } from "@/components/ui";
import { fmtDateTime } from "@/lib/dates";
import { remindUnread } from "@/actions/reads";
import { StateForm } from "@/components/StateForm";

export const metadata = { title: "Lectures du message" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireStaff();
  const supabase = await createClient();
  const [{ data: msg }, { data: status }] = await Promise.all([
    supabase.from("messages").select("id, title, created_at, reminded_at, team_id, teams(short_name)").eq("id", id).maybeSingle(),
    supabase.rpc("message_read_status", { p_message: id }),
  ]);
  const rows = (status ?? []) as { user_id: string; display_name: string; read_at: string | null }[];
  // La fonction ne renvoie rien à qui ne gère pas ce message
  if (!msg || !rows.length) notFound();
  const unread = rows.filter((r) => !r.read_at);
  const read = rows.filter((r) => r.read_at);
  const from = (msg.teams as unknown as { short_name: string } | null)?.short_name ?? "Tout le club";

  return (
    <main>
      <Header title="Qui a lu ?" subtitle={`${from} · ${msg.title}`} back="/messages" />
      <div className="space-y-4 p-4">
        <div className="card text-center">
          <div className="text-3xl font-bold tabular-nums">
            {read.length}
            <span className="text-base text-muted">/{rows.length}</span>
          </div>
          <div className="text-xs text-muted">personnes ont lu · envoyé le {fmtDateTime(msg.created_at)}</div>
        </div>

        {unread.length > 0 && (
          <StateForm action={remindUnread} className="space-y-2" confirmMessage={`Envoyer un rappel aux ${unread.length} personne(s) qui n'ont pas lu ?`}>
            <input type="hidden" name="message_id" value={id} />
            <button className="btn-accent w-full">Relancer les {unread.length} qui n&apos;ont pas lu</button>
            <p className="text-xs text-muted">
              Seules ces personnes reçoivent une notification. Une relance toutes les 12 h au plus
              {msg.reminded_at ? ` (dernière le ${fmtDateTime(msg.reminded_at)})` : ""}.
            </p>
          </StateForm>
        )}

        <section className="space-y-2">
          <h2 className="h2">Pas encore lu ({unread.length})</h2>
          <ul className="card divide-y divide-line py-1 text-sm">
            {unread.map((r) => <li key={r.user_id} className="py-2">{r.display_name}</li>)}
            {!unread.length && <li className="py-2 text-muted">Tout le monde a lu.</li>}
          </ul>
        </section>
        <section className="space-y-2">
          <h2 className="h2">Lu ({read.length})</h2>
          <ul className="card divide-y divide-line py-1 text-sm">
            {read.map((r) => (
              <li key={r.user_id} className="flex justify-between py-2">
                <span>{r.display_name}</span>
                <span className="text-muted">{fmtDateTime(r.read_at!)}</span>
              </li>
            ))}
            {!read.length && <li className="py-2 text-muted">Personne pour l&apos;instant.</li>}
          </ul>
        </section>
        <p className="text-xs text-muted">
          « Lu » = la personne a ouvert la page Messages depuis l&apos;envoi (une notification seule ne suffit pas).
        </p>
      </div>
    </main>
  );
}
