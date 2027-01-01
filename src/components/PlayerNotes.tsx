import { createClient } from "@/lib/supabase/server";
import { addPlayerNote, deletePlayerNote } from "@/actions/player-notes";
import { ConfirmButton } from "@/components/ConfirmButton";
import { fmtDayShort } from "@/lib/dates";
import { SubmitButton } from "@/components/SubmitButton";

export type PlayerNote = { id: string; player_id: string; author_id: string | null; author: string; body: string; created_at: string };

/** Mots de l'éducateur pour des joueurs, du plus récent au plus ancien (la base ne rend que ceux que l'on peut lire). */
export async function loadPlayerNotes(playerIds: string[]) {
  const byPlayer = new Map<string, PlayerNote[]>();
  if (!playerIds.length) return byPlayer;
  const supabase = await createClient();
  const { data } = await supabase
    .from("player_notes")
    .select("id, player_id, author_id, body, created_at")
    .in("player_id", playerIds)
    .order("created_at", { ascending: false })
    .limit(200);
  const rows = data ?? [];
  const authorIds = [...new Set(rows.map((r) => r.author_id).filter((x): x is string => !!x))];
  const { data: names } = authorIds.length ? await supabase.rpc("display_names", { p_ids: authorIds }) : { data: [] };
  const name = new Map(((names ?? []) as { id: string; display_name: string }[]).map((n) => [n.id, n.display_name]));
  for (const r of rows) {
    const note = { ...r, author: (r.author_id && name.get(r.author_id)) || "L'encadrement" };
    byPlayer.set(r.player_id, [...(byPlayer.get(r.player_id) ?? []), note]);
  }
  return byPlayer;
}

/** Liste des mots ; avec `manage`, l'auteur (ou un dirigeant) peut supprimer les siens. */
export function PlayerNotesList({
  notes,
  manage,
}: {
  notes: PlayerNote[];
  manage?: { teamId: string; viewerId: string; isAdmin: boolean };
}) {
  if (!notes.length) return null;
  return (
    <ul className="space-y-2">
      {notes.map((n) => (
        <li key={n.id} className="rounded-xl bg-surface px-3 py-2 text-sm">
          <p className="whitespace-pre-line">{n.body}</p>
          <div className="mt-1 flex items-center justify-between gap-2 text-xs text-muted">
            <span>
              {n.author} · {fmtDayShort(n.created_at)}
            </span>
            {manage && (manage.isAdmin || n.author_id === manage.viewerId) && (
              <form action={deletePlayerNote}>
                <input type="hidden" name="note_id" value={n.id} />
                <input type="hidden" name="team_id" value={manage.teamId} />
                <ConfirmButton className="text-red-600" message="Supprimer ce mot ?">
                  Supprimer
                </ConfirmButton>
              </form>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Écrire un mot au joueur (encadrement). */
export function PlayerNoteForm({ playerId, teamId }: { playerId: string; teamId: string }) {
  return (
    <form action={addPlayerNote} className="space-y-2">
      <input type="hidden" name="player_id" value={playerId} />
      <input type="hidden" name="team_id" value={teamId} />
      <textarea
        className="input min-h-20"
        name="body"
        maxLength={1000}
        required
        placeholder="Un objectif, un encouragement… Lu seulement par le joueur, ses parents et l'encadrement."
        aria-label="Mot au joueur"
      />
      <SubmitButton className="btn-ghost w-full text-sm">Envoyer le mot</SubmitButton>
    </form>
  );
}
