import "server-only";
import type { Viewer } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

/**
 * Pastille de l'onglet Messages : messages des 30 derniers jours que je n'ai pas lus
 * (hors les miens), échanges avec l'encadrement qui ont du nouveau et messages non lus des chats d'équipe. Lu avec ma session
 * (la base ne renvoie que ce qui me concerne). 0 si la base ne répond pas.
 */
export async function getUnreadCount(v: Viewer | null): Promise<number> {
  if (!v || v.profile.status !== "active") return 0;
  try {
    const supabase = await createClient();
    const since = new Date(Date.now() - 30 * 864e5).toISOString();
    const [{ data: msgs }, { data: threads }, { data: threadReads }, { data: chats }] = await Promise.all([
      supabase.from("messages").select("id").neq("author_id", v.profile.id).gte("created_at", since).limit(50),
      supabase.from("staff_threads").select("id, last_message_at").gte("last_message_at", since).limit(100),
      supabase.from("staff_thread_reads").select("thread_id, read_at").eq("user_id", v.profile.id),
      supabase.rpc("my_team_chats"),
    ]);
    const ids = (msgs ?? []).map((m) => m.id);
    const { data: reads } = ids.length
      ? await supabase.from("message_reads").select("message_id").eq("user_id", v.profile.id).in("message_id", ids)
      : { data: [] };
    const threadRead = new Map((threadReads ?? []).map((r) => [r.thread_id, r.read_at as string]));
    const unreadThreads = (threads ?? []).filter((t) => !threadRead.has(t.id) || threadRead.get(t.id)! < t.last_message_at).length;
    const unreadChats = ((chats ?? []) as { unread: number }[]).reduce((n, c) => n + c.unread, 0);
    return ids.length - (reads ?? []).length + unreadThreads + unreadChats;
  } catch {
    return 0;
  }
}
