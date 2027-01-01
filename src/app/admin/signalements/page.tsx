import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Header, Empty } from "@/components/ui";
import { ActionForm } from "@/components/ActionForm";
import { SubmitButton } from "@/components/SubmitButton";
import { fmtDateTime } from "@/lib/dates";
import { resolveTeamChatReport } from "@/actions/team-chat";

export const metadata = { title: "Signalements" };

type Reported = {
  message_id: string;
  team_id: string;
  team_name: string;
  author_name: string;
  body: string;
  created_at: string;
  is_deleted: boolean;
  reports: number;
  reasons: string[];
  first_reported_at: string;
};

export default async function Page() {
  await requireAdmin();
  const supabase = await createClient();
  // Seule lecture possible d'un message de chat hors de l'équipe : les messages signalés, pour les dirigeants.
  const { data } = await supabase.rpc("team_chat_reported");
  const rows = (data ?? []) as Reported[];

  return (
    <main>
      <Header title="Signalements" subtitle="Messages des chats d'équipe signalés par leurs membres" back="/admin" />
      <div className="space-y-3 p-4">
        <p className="text-sm text-muted">
          Vous ne voyez que le message signalé, pas le reste de la discussion. Masquez-le s&apos;il ne respecte pas les{" "}
          <Link href="/regles-du-chat" className="underline underline-offset-4">
            règles du chat
          </Link>
          . Chaque décision est inscrite au journal.
        </p>
        {!rows.length && <Empty>Aucun signalement en attente.</Empty>}
        {rows.map((r) => (
          <article key={r.message_id} className="card space-y-2">
            <div className="flex items-center justify-between gap-2 text-xs text-muted">
              <span className="font-semibold">
                {r.team_name} · {r.author_name}
              </span>
              <span>{fmtDateTime(r.created_at)}</span>
            </div>
            <p className="whitespace-pre-line break-words text-sm">{r.body}</p>
            {r.is_deleted && <p className="text-xs italic text-muted">Déjà retiré par son auteur ou par l&apos;encadrement.</p>}
            <p className="text-xs text-muted">
              Signalé {r.reports > 1 ? `${r.reports} fois` : "une fois"}, depuis le {fmtDateTime(r.first_reported_at)}
              {r.reasons.length ? ` · motifs : ${r.reasons.join(" ; ")}` : ""}
            </p>
            <div className="grid grid-cols-2 gap-2">
              <ActionForm action={resolveTeamChatReport}>
                <input type="hidden" name="message_id" value={r.message_id} />
                <input type="hidden" name="hide" value="0" />
                <SubmitButton className="btn-ghost w-full text-sm">Rien à redire</SubmitButton>
              </ActionForm>
              <ActionForm action={resolveTeamChatReport}>
                <input type="hidden" name="message_id" value={r.message_id} />
                <input type="hidden" name="hide" value="1" />
                <SubmitButton className="btn-primary w-full text-sm">{r.is_deleted ? "Classer" : "Masquer le message"}</SubmitButton>
              </ActionForm>
            </div>
          </article>
        ))}
      </div>
    </main>
  );
}
