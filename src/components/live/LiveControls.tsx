import { startLive, setPeriod, addEvent, deleteEvent, endLive, cancelLive, fixClock } from "@/actions/live";
import { ConfirmButton } from "@/components/ConfirmButton";
import { EVENT_ICON, EVENT_LABEL } from "@/lib/live";
import { LiveForm } from "./LiveForm";

type P = { player_id: string; display_name: string; shirt_number: number | null };
type E = { id: string; kind: string; side: string; minute: number | null; player_name: string | null; assist_name?: string | null };

/** Saisie au bord du terrain, pour l'encadrement. */
export function LiveControls({
  matchId,
  status,
  period,
  players,
  events,
  opponent,
}: {
  matchId: string;
  status: string;
  period: number;
  players: P[];
  events: E[];
  opponent: string;
}) {
  const hidden = <input type="hidden" name="match_id" value={matchId} />;

  if (status === "scheduled") {
    return (
      <section className="card space-y-2 border-red-400">
        <h2 className="h2">Au bord du terrain</h2>
        <LiveForm action={startLive}>
          {hidden}
          <button className="btn w-full bg-red-600 text-white">● Lancer le direct (coup d&apos;envoi)</button>
        </LiveForm>
        <p className="text-xs text-muted">Le chrono démarre et ceux qui suivent l&apos;équipe sont prévenus.</p>
      </section>
    );
  }
  if (status !== "live") return null;

  const options = players.map((p) => (
    <option key={p.player_id} value={p.player_id}>
      {p.shirt_number ? `${p.shirt_number} · ` : ""}
      {p.display_name}
    </option>
  ));
  const playerSelect = (
    <select name="player_id" className="input" defaultValue="">
      <option value="">Joueur (facultatif)</option>
      {options}
    </select>
  );

  return (
    <section className="card space-y-4 border-red-400">
      <h2 className="h2">Au bord du terrain</h2>

      <LiveForm action={addEvent} className="space-y-2 rounded-xl bg-surface p-3">
        {hidden}
        <input type="hidden" name="side" value="club" />
        <div className="text-sm font-semibold">But pour nous</div>
        <div className="grid grid-cols-2 gap-2">
          <select name="player_id" className="input" defaultValue="" aria-label="Buteur">
            <option value="">Buteur (facultatif)</option>
            {options}
          </select>
          <select name="assist_id" className="input" defaultValue="" aria-label="Passeur décisif">
            <option value="">Passeur (facultatif)</option>
            {options}
          </select>
        </div>
        <div className="grid grid-cols-3 gap-2">
          <button name="kind" value="goal" className="btn col-span-2 bg-emerald-600 text-white">
            ⚽ But
          </button>
          <button name="kind" value="penalty_goal" className="btn-ghost text-xs">
            Penalty
          </button>
        </div>
      </LiveForm>

      <div className="grid grid-cols-2 gap-2">
        <LiveForm action={addEvent}>
          {hidden}
          <input type="hidden" name="side" value="opp" />
          <button name="kind" value="goal" className="btn-ghost w-full">
            But {opponent}
          </button>
        </LiveForm>
        <LiveForm action={addEvent}>
          {hidden}
          {/* Contre son camp adverse : le but nous revient */}
          <input type="hidden" name="side" value="club" />
          <button name="kind" value="own_goal" className="btn-ghost w-full text-xs">
            CSC adverse (pour nous)
          </button>
        </LiveForm>
      </div>

      <LiveForm action={addEvent} className="space-y-2 rounded-xl bg-surface p-3">
        {hidden}
        <input type="hidden" name="side" value="club" />
        <div className="text-sm font-semibold">Carton</div>
        {playerSelect}
        <div className="grid grid-cols-2 gap-2">
          <button name="kind" value="yellow" className="btn bg-yellow-400 text-black">
            🟨 Jaune
          </button>
          <button name="kind" value="red" className="btn bg-red-600 text-white">
            🟥 Rouge
          </button>
        </div>
      </LiveForm>

      <div className="grid grid-cols-2 gap-2">
        {period === 1 && (
          <LiveForm action={setPeriod}>
            {hidden}
            <input type="hidden" name="to" value="halftime" />
            <button className="btn-ghost w-full">Mi-temps</button>
          </LiveForm>
        )}
        {period === 2 && (
          <LiveForm action={setPeriod}>
            {hidden}
            <input type="hidden" name="to" value="second" />
            <button className="btn-ghost w-full">Reprise</button>
          </LiveForm>
        )}
        <LiveForm action={endLive} formClassName={period === 1 || period === 2 ? "" : "col-span-2"}>
          {hidden}
          <ConfirmButton className="btn-primary w-full" message="Siffler la fin du match ? Le résultat sera publié.">
            Fin du match
          </ConfirmButton>
        </LiveForm>
      </div>

      {!!events.length && (
        <ul className="divide-y divide-line text-sm">
          {events.map((e) => (
            <li key={e.id} className="flex items-center justify-between gap-3 py-2">
              <span>
                <span className="mr-2 inline-block w-8 text-right text-muted">{e.minute != null ? `${e.minute}'` : ""}</span>
                {EVENT_ICON[e.kind]} {e.side === "opp" && e.kind !== "own_goal" ? opponent : EVENT_LABEL[e.kind]}
                {e.player_name ? ` · ${e.player_name}` : ""}
                {e.assist_name ? ` (passe de ${e.assist_name})` : ""}
              </span>
              <LiveForm action={deleteEvent}>
                {hidden}
                <input type="hidden" name="event_id" value={e.id} />
                <ConfirmButton className="btn-danger min-w-24 shrink-0 px-3" message="Supprimer cette action ?">
                  Annuler
                </ConfirmButton>
              </LiveForm>
            </li>
          ))}
        </ul>
      )}

      <details className="text-sm">
        <summary className="cursor-pointer text-muted">Boutons de secours</summary>
        <div className="mt-3 space-y-2">
          <LiveForm action={fixClock} className="flex gap-2">
            {hidden}
            <input className="input" type="number" name="minute" min={0} max={130} placeholder="Minute réelle" required />
            <button className="btn-ghost shrink-0">Recaler le chrono</button>
          </LiveForm>
          <LiveForm action={cancelLive}>
            {hidden}
            <ConfirmButton className="btn-danger w-full" message="Annuler le direct ? Les buts, cartons et changements saisis seront effacés.">
              Annuler le direct
            </ConfirmButton>
          </LiveForm>
        </div>
      </details>
    </section>
  );
}
