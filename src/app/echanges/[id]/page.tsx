import { notFound } from "next/navigation";
import { requireActive } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Header } from "@/components/ui";
import { ActionForm } from "@/components/ActionForm";
import { fmtDateTime } from "@/lib/dates";
import { replyThread } from "@/actions/threads";
import { ThreadRead } from "./ThreadRead";

export const metadata = { title: "Échange" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const v = await requireActive();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const supabase = await createClient();
  // La base ne renvoie l'échange qu'à la famille du joueur et à l'encadrement de son équipe.
  const [{ data: t }, { data: msgs }] = await Promise.all([
    supabase.from("staff_threads").select("id, subject, team_id, last_message_at, teams(short_name), players(first_name, last_name)").eq("id", id).maybeSingle(),
    supabase.from("staff_thread_messages").select("id, author_id, body, created_at").eq("thread_id", id).order("created_at"),
  ]);
  if (!t) notFound();
  const authorIds = [...new Set((msgs ?? []).map((m) => m.author_id).filter(Boolean))] as string[];
  const [{ data: names }, { data: coaches }] = await Promise.all([
    authorIds.length ? supabase.rpc("display_names", { p_ids: authorIds }) : Promise.resolve({ data: [] }),
    supabase.from("team_staff").select("user_id").eq("team_id", t.team_id),
  ]);
  const coachIds = new Set((coaches ?? []).map((c) => c.user_id));
  const nameOf = (uid: string | null) =>
    uid === v.profile.id ? "Toi" : ((names ?? []) as { id: string; display_name: string }[]).find((n) => n.id === uid)?.display_name ?? "Ancien membre";
  const team = (t.teams as unknown as { short_name: string } | null)?.short_name ?? "";
  const player = t.players as unknown as { first_name: string; last_name: string } | null;

  return (
    <main>
      <ThreadRead id={t.id} last={t.last_message_at} />
      <Header title={t.subject} subtitle={`${team} · à propos de ${player?.first_name ?? "un joueur"}`} back="/echanges" />
      <div className="space-y-3 p-4">
        {(msgs ?? []).map((m) => {
          const mine = m.author_id === v.profile.id;
          return (
            <article key={m.id} className={`card space-y-1 ${mine ? "ml-8" : "mr-8"}`}>
              <div className="flex items-center justify-between text-xs text-muted">
                <span className="font-semibold">
                  {nameOf(m.author_id)}
                  {m.author_id && coachIds.has(m.author_id) && !mine ? " · éducateur" : ""}
                </span>
                <span>{fmtDateTime(m.created_at)}</span>
              </div>
              <p className="whitespace-pre-line text-sm">{m.body}</p>
            </article>
          );
        })}
        <ActionForm action={replyThread} className="card space-y-2">
          <input type="hidden" name="thread_id" value={t.id} />
          <textarea className="input min-h-24" name="body" maxLength={2000} placeholder="Ta réponse" required />
          <button className="btn-primary w-full">Répondre</button>
        </ActionForm>
      </div>
    </main>
  );
}
