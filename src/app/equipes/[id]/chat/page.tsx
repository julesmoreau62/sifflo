import Link from "next/link";
import { notFound } from "next/navigation";
import { requireActive } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Header, Empty } from "@/components/ui";
import { ActionForm } from "@/components/ActionForm";
import { ConfirmButton } from "@/components/ConfirmButton";
import { SubmitButton } from "@/components/SubmitButton";
import { fmtDateTime } from "@/lib/dates";
import { CHAT_MAX, type ChatMessage } from "@/lib/team-chat";
import { deleteTeamChat, muteTeamChat, postTeamChat, reportTeamChat } from "@/actions/team-chat";
import { ChatLive } from "./ChatLive";

export const metadata = { title: "Chat de l'équipe" };

const PAGE = 100;

export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ avant?: string }> }) {
  const v = await requireActive();
  const { id } = await params;
  const { avant } = await searchParams;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const before = avant && !Number.isNaN(Date.parse(avant)) ? new Date(avant).toISOString() : null;
  const supabase = await createClient();
  // La base ne renvoie le chat qu'à l'encadrement et aux joueurs majeurs d'une équipe senior.
  const [{ data: rows, error }, { data: team }, { data: state }] = await Promise.all([
    supabase.rpc("team_chat_feed", { p_team: id, p_before: before, p_limit: PAGE }),
    supabase.from("teams").select("name, short_name").eq("id", id).maybeSingle(),
    supabase.from("team_chat_state").select("muted").eq("team_id", id).eq("user_id", v.profile.id).maybeSingle(),
  ]);
  if (!team) notFound();

  if (error) {
    return (
      <main>
        <Header title="Chat de l'équipe" subtitle={team.name} back={`/equipes/${id}`} />
        <div className="p-4">
          <Empty>Le chat est réservé à l&apos;encadrement et aux joueurs majeurs des équipes seniors et vétérans.</Empty>
        </div>
      </main>
    );
  }

  const msgs = [...((rows ?? []) as ChatMessage[])].reverse();
  const coach = v.staffTeamIds.includes(id);
  const muted = !!state?.muted;
  const older = (rows ?? []).length === PAGE ? msgs[0]?.created_at : null;
  const latest = msgs.at(-1)?.created_at ?? null;

  return (
    <main>
      <ChatLive teamId={id} last={latest} follow={!before} />
      <Header title="Chat de l'équipe" subtitle={team.name} back={`/equipes/${id}`} />
      <div className="space-y-3 p-4">
        <p className="text-xs text-muted">
          Visible de l&apos;encadrement et des joueurs majeurs de l&apos;équipe seulement. Messages effacés au bout de 12 mois.{" "}
          <Link href="/regles-du-chat" className="underline underline-offset-4">
            Règles du chat
          </Link>
        </p>

        {older && (
          <Link href={`/equipes/${id}/chat?avant=${encodeURIComponent(older)}`} className="btn-ghost w-full">
            Voir les messages plus anciens
          </Link>
        )}
        {before && (
          <Link href={`/equipes/${id}/chat`} className="btn-ghost w-full">
            Revenir aux derniers messages
          </Link>
        )}
        {!msgs.length && <Empty>Aucun message pour l&apos;instant. Lance la discussion !</Empty>}

        {msgs.map((m) => (
          <article key={m.id} className={`card space-y-1 ${m.is_mine ? "ml-8" : "mr-8"}`}>
            <div className="flex items-center justify-between gap-2 text-xs text-muted">
              <span className="font-semibold">{m.is_mine ? "Toi" : m.author_name}</span>
              <span>{fmtDateTime(m.created_at)}</span>
            </div>
            {m.is_deleted ? (
              <p className="text-sm italic text-muted">{m.hidden_by_other ? "Message masqué par la modération" : "Message supprimé par son auteur"}</p>
            ) : (
              <>
                <p className="whitespace-pre-line break-words text-sm">{m.body}</p>
                <MessageActions m={m} teamId={id} coach={coach} />
              </>
            )}
          </article>
        ))}
        <div id="chat-fin" />

        {!before && (
          <ActionForm action={postTeamChat} className="card space-y-2">
            <input type="hidden" name="team_id" value={id} />
            <textarea className="input min-h-20" name="body" maxLength={CHAT_MAX} placeholder="Ton message à l'équipe" required />
            <SubmitButton className="btn-primary w-full">Envoyer</SubmitButton>
          </ActionForm>
        )}

        <ActionForm action={muteTeamChat}>
          <input type="hidden" name="team_id" value={id} />
          <input type="hidden" name="muted" value={muted ? "0" : "1"} />
          <SubmitButton className="btn-ghost w-full text-sm">
            {muted ? "🔕 Notifications coupées · les réactiver" : "🔔 Couper les notifications de ce chat"}
          </SubmitButton>
        </ActionForm>
      </div>
    </main>
  );
}

/** Supprimer son message, masquer (encadrement) ou signaler (les autres). */
function MessageActions({ m, teamId, coach }: { m: ChatMessage; teamId: string; coach: boolean }) {
  if (m.is_mine) {
    return (
      <ActionForm action={deleteTeamChat} className="flex justify-end">
        <input type="hidden" name="team_id" value={teamId} />
        <input type="hidden" name="message_id" value={m.id} />
        <ConfirmButton message="Supprimer ce message ?" className="text-xs text-muted underline underline-offset-4">
          Supprimer
        </ConfirmButton>
      </ActionForm>
    );
  }
  return (
    <div className="flex justify-end gap-4 text-xs text-muted">
      {coach && (
        <details>
          <summary className="cursor-pointer underline underline-offset-4">Masquer</summary>
          <ActionForm action={deleteTeamChat} className="mt-2 space-y-2">
            <input type="hidden" name="team_id" value={teamId} />
            <input type="hidden" name="message_id" value={m.id} />
            <input className="input text-sm" name="reason" maxLength={200} placeholder="Motif (facultatif, visible au journal)" />
            <SubmitButton className="btn-ghost w-full text-sm">Masquer ce message</SubmitButton>
          </ActionForm>
        </details>
      )}
      <details>
        <summary className="cursor-pointer underline underline-offset-4">Signaler</summary>
        <ActionForm action={reportTeamChat} className="mt-2 space-y-2" done={{ title: "Signalement envoyé", detail: "Les dirigeants du club vont l'examiner." }}>
          <input type="hidden" name="team_id" value={teamId} />
          <input type="hidden" name="message_id" value={m.id} />
          <input className="input text-sm" name="reason" maxLength={300} placeholder="Pourquoi ? (facultatif)" />
          <SubmitButton className="btn-ghost w-full text-sm">Signaler aux dirigeants</SubmitButton>
        </ActionForm>
      </details>
    </div>
  );
}
