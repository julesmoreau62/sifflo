import { requireActive } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Header, Empty } from "@/components/ui";
import { fmtDateTime } from "@/lib/dates";
import { deleteMessage } from "@/actions/club";
import { ConfirmButton } from "@/components/ConfirmButton";
import { MarkRead } from "@/components/MarkRead";
import Link from "next/link";
import { isAdult } from "@/lib/player-card";
import type { MyChat } from "@/lib/team-chat";

export const metadata = { title: "Messages" };

const AUD = { all: "À tous", parents: "Aux parents", players: "Aux joueurs" } as const;

export default async function Page() {
  const v = await requireActive();
  const supabase = await createClient();
  // La base ne renvoie que les messages qui me concernent (équipe + rôle)
  const { data: msgs } = await supabase
    .from("messages")
    .select("id, team_id, audience, title, body, author_id, created_at, teams(short_name)")
    .order("created_at", { ascending: false })
    .limit(50);

  // Accusés de lecture : la base ne renvoie des compteurs que pour les messages que je gère
  const ids = (msgs ?? []).map((m) => m.id);
  const [{ data: counts }, { data: reads }, { count: openPolls }, { data: threads }, { data: threadReads }, { count: childCount }, { data: me }, { data: chatRows }] = await Promise.all([
    ids.length ? supabase.rpc("message_read_counts", { p_ids: ids }) : Promise.resolve({ data: [] }),
    ids.length
      ? supabase.from("message_reads").select("message_id").eq("user_id", v.profile.id).in("message_id", ids)
      : Promise.resolve({ data: [] }),
    supabase.from("polls").select("id", { count: "exact", head: true }).or(`closes_at.is.null,closes_at.gt."${new Date().toISOString()}"`),
    supabase.from("staff_threads").select("id, last_message_at").order("last_message_at", { ascending: false }).limit(100),
    supabase.from("staff_thread_reads").select("thread_id, read_at").eq("user_id", v.profile.id),
    // Échanges avec l'encadrement : parents, joueurs majeurs et encadrement seulement (pas un mineur seul)
    supabase.from("guardians").select("player_id", { count: "exact", head: true }).eq("user_id", v.profile.id),
    supabase.from("players").select("birth_date").eq("user_id", v.profile.id).limit(1).maybeSingle(),
    // Chats d'équipe : la base ne renvoie que ceux des équipes seniors dont je suis membre (majeur ou encadrement)
    supabase.rpc("my_team_chats"),
  ]);
  const chats = (chatRows ?? []) as MyChat[];
  const minorOnly = !v.staffTeamIds.length && !childCount && !!me && !isAdult(me.birth_date);
  const threadRead = new Map((threadReads ?? []).map((r) => [r.thread_id, r.read_at as string]));
  const unreadThreads = (threads ?? []).filter((t) => !threadRead.has(t.id) || threadRead.get(t.id)! < t.last_message_at).length;
  const countOf = new Map(((counts ?? []) as { message_id: string; recipients: number; readers: number }[]).map((c) => [c.message_id, c]));
  const alreadyRead = new Set((reads ?? []).map((r) => r.message_id));

  const authorIds = [...new Set((msgs ?? []).map((m) => m.author_id).filter(Boolean))] as string[];
  const { data: names } = authorIds.length
    ? await supabase.rpc("display_names", { p_ids: authorIds })
    : { data: [] };
  const nameOf = (id: string | null) =>
    (names as { id: string; display_name: string }[] | null)?.find((n) => n.id === id)?.display_name ?? "";

  return (
    <main>
      <Header title="Messages" subtitle="Annonces du club et messages de tes équipes" />
      <div className="space-y-3 p-4">
        <MarkRead ids={ids.filter((id) => !alreadyRead.has(id))} />
        {(v.memberTeamIds.length > 0 || v.staffTeamIds.length > 0) && !minorOnly && (
          <Link href="/echanges" className="card flex items-center justify-between py-3">
            <span className="font-semibold">Échanges avec l&apos;encadrement</span>
            <span className="text-sm text-muted">{unreadThreads ? `${unreadThreads} nouveau${unreadThreads > 1 ? "x" : ""} →` : "Écrire →"}</span>
          </Link>
        )}
        {chats.map((c) => (
          <Link key={c.team_id} href={`/equipes/${c.team_id}/chat`} className="card flex items-center justify-between py-3">
            <span className="font-semibold">💬 Chat {c.team_name}</span>
            <span className="text-sm text-muted">{c.unread ? `${c.unread} nouveau${c.unread > 1 ? "x" : ""} →` : "Ouvrir →"}</span>
          </Link>
        ))}
        <Link href="/sondages" className="card flex items-center justify-between py-3">
          <span className="font-semibold">Sondages</span>
          <span className="text-sm text-muted">{openPolls ? `${openPolls} en cours →` : "Voir →"}</span>
        </Link>
        {!msgs?.length && <Empty>Aucun message pour l&apos;instant.</Empty>}
        {msgs?.map((m) => {
          const team = (m.teams as unknown as { short_name: string } | null)?.short_name;
          const canDelete = m.author_id === v.profile.id || v.profile.is_admin;
          const c = countOf.get(m.id);
          return (
            <article key={m.id} data-unread-id={!alreadyRead.has(m.id) && m.author_id !== v.profile.id ? m.id : undefined} className={`card space-y-1 ${!m.team_id ? "border-accent" : ""}`}>
              {!alreadyRead.has(m.id) && m.author_id !== v.profile.id && <span className="chip bg-accent text-club">Nouveau</span>}
              <div className="flex items-center justify-between text-xs text-muted">
                <span>
                  {m.team_id ? (
                    <span className="chip mr-1 pill-on">{team}</span>
                  ) : (
                    <span className="chip mr-1 bg-accent text-club">Tout le club</span>
                  )}
                  {m.team_id && AUD[m.audience as keyof typeof AUD]}
                </span>
                <span>{fmtDateTime(m.created_at)}</span>
              </div>
              <h2 className="font-semibold">{m.title}</h2>
              <p className="whitespace-pre-line text-sm">{m.body}</p>
              <div className="flex items-center justify-between pt-1 text-xs text-muted">
                <span>
                  {nameOf(m.author_id)}
                  {c && (
                    <Link href={`/messages/${m.id}`} className="ml-2 font-semibold underline">
                      Lu par {Number(c.readers)}/{Number(c.recipients)}
                    </Link>
                  )}
                </span>
                {canDelete && (
                  <form action={deleteMessage}>
                    <input type="hidden" name="id" value={m.id} />
                    <ConfirmButton className="text-red-600" message="Supprimer ce message ?">
                      Supprimer
                    </ConfirmButton>
                  </form>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </main>
  );
}
